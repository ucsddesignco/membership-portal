// Browser tests for check-in. Run `pnpm dev` first, then `pnpm test:e2e`.
// WARNING: resets the LOCAL database and leaves test events and users in it.
import { chromium } from 'playwright';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const R = fileURLToPath(new URL('..', import.meta.url));
const SHOTS = R + 'e2e/screenshots';
const env = Object.fromEntries(fs.readFileSync(R + '.env.local', 'utf8').split('\n').filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).replace(/"/g, '')]));
const SB = env.NEXT_PUBLIC_SUPABASE_URL, APP = 'http://localhost:3000';
if (!['127.0.0.1', 'localhost'].includes(new URL(SB).hostname)) throw new Error('not local');
const anon = env.NEXT_PUBLIC_SUPABASE_ANON_KEY, secret = env.SUPABASE_SECRET_KEY;
let fails = 0, n = 0;
const ok = (c, name, got) => { n++; if (!c) { fails++; console.log('FAIL', name, got === undefined ? '' : JSON.stringify(got)); } };
const rest = async (path, { key = secret, token, method = 'GET', body } = {}) => {
  const r = await fetch(SB + path, { method, headers: { apikey: key, Authorization: `Bearer ${token || key}`, 'Content-Type': 'application/json', Prefer: 'return=representation' }, body: body && JSON.stringify(body) });
  return { status: r.status, data: await r.json().catch(() => null) };
};
const api = async (token, body) => {
  const r = await fetch(APP + '/api/checkin', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body });
  return { status: r.status, data: await r.json().catch(() => null) };
};
const tokenFor = async email => (await rest('/auth/v1/token?grant_type=password', { key: anon, method: 'POST', body: { email, password: 'password123' } })).data.access_token;

(async () => {
  execSync('supabase db reset --local', { cwd: R, stdio: 'ignore', input: '' });
  execSync('pnpm db:seed:streak', { cwd: R, stdio: 'ignore' });
  await new Promise(r => setTimeout(r, 4000));
  const H = 36e5, iso = h => new Date(Date.now() + h * H).toISOString();
  await rest('/rest/v1/events', { method: 'POST', body: { slug: 'future', name: 'Future', points: 50, active_start: iso(24), active_end: iso(26) } });
  await rest('/auth/v1/admin/users', { method: 'POST', body: { email: 'x@example.com', password: 'password123', email_confirm: true } });
  const events = Object.fromEntries((await rest('/rest/v1/events?select=id,slug')).data.map(e => [e.slug, e.id]));
  const browser = await chromium.launch();
  const session = async (email, slug) => {
    const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
    page.errors = [];
    page.on('console', m => m.type() === 'error' && page.errors.push(m.text().slice(0, 160) + ' ' + (m.location().url || '').slice(0, 100)));
    page.on('pageerror', e => page.errors.push(e.message.slice(0, 160)));
    await page.goto(`${APP}/attendance/e/${slug}`);
    if (email) {
      await page.getByPlaceholder('email').fill(email);
      await page.getByPlaceholder('password').fill('password123');
      await page.getByRole('button', { name: 'Sign in', exact: true }).click();
      await page.getByRole('button', { name: 'Check in' }).waitFor();
    }
    return page;
  };
  const step = async (name, fn) => { try { await fn(); } catch (e) { ok(false, name, e.message.split('\n')[0]); } };
  const text = p => p.locator('body').innerText();

  await step('signed out', async () => {
    const p = await session(null, 'streak-test');
    await p.getByRole('button', { name: 'Sign in with UCSD Account' }).waitFor();
    ok(await p.getByPlaceholder('email').isVisible(), 'local form');
    ok(!p.errors.length, 'signed-out console', p.errors);
    await p.goto(APP + '/attendance/dashboard');
    await p.waitForURL('**/attendance/login');
  });
  await step('api input', async () => {
    const t = await tokenFor('c@test.dev');
    const body = JSON.stringify({ eventId: events['streak-test'] });
    for (const [name, tok, b, want] of [['no token', null, body, 401], ['bad token', 'junk', body, 401], ['no body', t, '', 400], ['null body', t, 'null', 400], ['numeric id', t, '{"eventId":5}', 400], ['non-uuid id', t, '{"eventId":"abc"}', 404], ['unknown id', t, '{"eventId":"00000000-0000-0000-0000-000000000000"}', 404]]) {
      const r = await api(tok, b);
      ok(r.status === want, 'api ' + name, { want, got: r.status, data: r.data });
    }
  });
  await step('outsider', async () => {
    const p = await session('x@example.com', 'streak-test');
    await p.getByRole('button', { name: 'Check in' }).click();
    await p.getByText('requires a @ucsd.edu').waitFor();
  });
  for (const [slug, msg] of [['future', 'has not started'], ['streak-past-1', 'has ended']]) await step(slug, async () => {
    const p = await session('c@test.dev', slug);
    await p.getByRole('button', { name: 'Check in' }).click();
    await p.getByText(msg).waitFor({ timeout: 8000 });
  });
  for (const [u, pts, total, count, mult] of [['a', 200, 1780, 12, 'x2 '], ['b', 140, 1440, 12, 'x1.4 '], ['c', 100, 100, 1, null]]) await step('checkin ' + u, async () => {
    const p = await session(u + '@test.dev', 'streak-test');
    await p.getByRole('button', { name: 'Check in' }).click();
    const done = p.getByRole('button', { name: 'Go to Dashboard' });
    const verify = async label => {
      await p.locator('button:enabled', { hasText: 'Go to Dashboard' }).waitFor({ timeout: 15000 });
      const s = await text(p);
      ok(new RegExp(`\\b${pts}\\s+points`).test(s), `${u} ${label} points`, s.slice(0, 200));
      ok(mult ? s.includes(mult + 'STREAK') : !s.includes('MULTIPLIER'), `${u} ${label} multiplier`, s.slice(0, 200));
    };
    await verify('first');
    await p.screenshot({ path: `${SHOTS}/checkin-${u}.png` });
    await p.reload(); await verify('reload');
    await done.click(); await p.waitForURL('**/dashboard');
    await p.getByText('points total').waitFor(); await p.waitForTimeout(1600);
    const s = await text(p);
    ok(new RegExp(`\\b${total}\\s+points total`).test(s) && new RegExp(`\\b${count}\\s+events total`).test(s), u + ' dashboard', s.slice(0, 200));
    await p.screenshot({ path: `${SHOTS}/dashboard-${u}.png` });
    ok(!p.errors.length, u + ' console', p.errors);
  });
  await step('repeat and direct writes', async () => {
    const t = await tokenFor('c@test.dev'), me = '00000000-0000-0000-0000-0000000000c3';
    const r = await api(t, JSON.stringify({ eventId: events['streak-test'] }));
    ok(r.status === 409 && /already/.test(r.data.error), 'repeat', r);
    const w = (path, method, body) => rest(path, { key: anon, token: t, method, body });
    ok((await w('/rest/v1/checkins', 'POST', { user_id: me, event_id: events.future, points_awarded: 999 })).status >= 400, 'direct insert');
    ok((await w('/rest/v1/profiles?id=eq.' + me, 'PATCH', { is_admin: true })).status >= 400, 'set is_admin');
    ok((await w('/rest/v1/profiles?id=eq.' + me, 'PATCH', { gbms_attended: 99 })).status >= 400, 'set attendance');
    await w('/rest/v1/checkins?user_id=eq.' + me, 'DELETE');
    ok((await rest('/rest/v1/checkins?user_id=eq.' + me)).data.length === 1, 'direct delete');
    const rows = (await rest('/rest/v1/checkins?event_id=in.(' + [events.future, events['streak-test']] + ')&select=user_id')).data;
    ok(rows.length === 3, 'only three new check-ins', rows.length);
  });
  await step('double submit', async () => {
    const t = await tokenFor('c@test.dev');
    await rest('/rest/v1/events', { method: 'POST', body: { slug: 'race', name: 'Race', points: 10 } });
    const id = (await rest('/rest/v1/events?slug=eq.race')).data[0].id;
    const s = (await Promise.all([1, 2].map(() => api(t, JSON.stringify({ eventId: id }))))).map(r => r.status).sort();
    ok(s.join() === '200,409', 'double submit', s);
  });
  await browser.close();
  console.log(`${n - fails}/${n} checks passed, ${fails} failed`);
  process.exitCode = fails ? 1 : 0;
})();
