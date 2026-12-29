// Browser tests for the admin page. Run `pnpm dev` first, then `pnpm test:e2e` or `node e2e/admin.mjs`.
// WARNING: resets the LOCAL database and leaves test events in it.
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
const api = async (path, token, method = 'GET') => {
  const r = await fetch(APP + path, { method, headers: token ? { Authorization: 'Bearer ' + token } : {} });
  return { status: r.status, data: await r.json().catch(() => null) };
};
const tokenFor = async email => (await rest('/auth/v1/token?grant_type=password', { key: anon, method: 'POST', body: { email, password: 'password123' } })).data.access_token;

execSync('supabase db reset --local', { cwd: R, stdio: 'ignore', input: '' });
execSync('pnpm db:seed:streak', { cwd: R, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 4000));
await rest('/rest/v1/profiles?email=eq.a@test.dev', { method: 'PATCH', body: { is_admin: true } });
const admin = await tokenFor('a@test.dev'), member = await tokenFor('b@test.dev');
const events = Object.fromEntries((await rest('/rest/v1/events?select=id,slug')).data.map(e => [e.slug, e.id]));

for (const [path, method] of [['/api/admin', 'GET'], ['/api/admin/events/' + events['streak-test'], 'DELETE']]) {
  for (const [who, token, want] of [['signed out', null, 401], ['bad token', 'junk', 401], ['member', member, 403]]) {
    const r = await api(path, token, method);
    ok(r.status === want && Object.keys(r.data).join() === 'error', `${method} ${who}`, r);
  }
}
ok((await rest('/rest/v1/events?slug=eq.streak-test')).data.length === 1, 'refused delete kept the event');
ok((await api('/api/admin/events/abc', admin, 'DELETE')).status === 404, 'delete non-uuid');
const blocked = await rest('/rest/v1/events', { key: anon, token: member, method: 'POST', body: { slug: 'nope', name: 'Nope', points: 1 } });
ok(blocked.status >= 400, 'member cannot add events', blocked.status);

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 860 } })).newPage();
const errors = [];
page.on('pageerror', e => errors.push(e.message));
page.on('dialog', d => d.accept());
const signIn = async email => {
  await page.goto(APP + '/attendance/login');
  await page.getByPlaceholder('email').fill(email);
  await page.getByPlaceholder('password').fill('password123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL('**/dashboard');
  await page.getByText('points total').waitFor();
};
const tab = name => page.getByRole('button', { name, exact: true }).click();
const row = name => page.getByTestId('event').filter({ hasText: name });
const fill = async values => { for (const [label, v] of Object.entries(values)) await page.getByLabel(label).fill(v); };

await page.goto(APP + '/attendance/admin');
await page.waitForURL('**/attendance/login');
ok(true, 'signed out redirects');

// Members can edit their own profile email, so admins must see the sign-in email
await rest('/rest/v1/profiles?id=eq.00000000-0000-0000-0000-0000000000c3', { key: anon, token: await tokenFor('c@test.dev'), method: 'PATCH', body: { email: 'fake@ucsd.edu' } });

await signIn('b@test.dev');
await page.goto(APP + '/attendance/admin');
await page.getByText('Admins only.').waitFor();
ok(!(await page.locator('body').innerText()).includes('@test.dev'), 'member sees no data');
await tab('log out');
await page.waitForURL('**/login');

await signIn('a@test.dev');
await page.goto(APP + '/attendance/admin');
await page.getByText('total members').waitFor();
await page.screenshot({ path: SHOTS + '/admin-overview.png' });
await tab('members');
await page.getByTestId('member').first().waitFor();
const members = await page.getByTestId('member').allInnerTexts();
ok(members.length === 3, 'three members', members);
ok(/a@test\.dev\s+Admin\s+11\s+1580/.test(members[0]), 'member A totals', members[0]);
await page.getByLabel('search members').fill('c@test');
ok(await page.getByTestId('member').count() === 1, 'search finds the sign-in email');
await page.getByLabel('search members').fill('');
await page.screenshot({ path: SHOTS + '/admin-members.png' });

await tab('events');
ok(await page.getByTestId('event').count() === 14, 'fourteen events');
ok((await row('Streak Past 1').innerText()).includes('2 checked in'), 'attendee count');
await tab('+ new event');
await fill({ 'event name': 'Admin Made', 'link name': 'admin-made', starts: '2027-01-10T18:00', ends: '2027-01-10T18:10', points: '50', category: 'Social', description: 'Made in a test' });
await tab('save');
await page.getByText('at least 30 minutes').waitFor();
ok(true, 'short event refused');
await fill({ ends: '2027-01-10T20:00' });
await tab('save');
await row('Admin Made').waitFor();
await page.reload(); await tab('events');
await row('Admin Made').waitFor();
ok((await row('Admin Made').innerText()).includes('50 points'), 'added event persists');
const made = (await rest('/rest/v1/events?slug=eq.admin-made')).data[0];
ok(made.event_date === '2027-01-10' && made.category === 'Social' && made.description === 'Made in a test' && made.thumbnail_url === null, 'event details saved', made);

await row('Admin Made').getByRole('button', { name: 'edit' }).click();
ok(await page.getByLabel('link name').isDisabled(), 'link name fixed on edit');
ok(await page.getByLabel('starts').inputValue() === '2027-01-10T18:00', 'time round-trips');
await fill({ 'event name': 'Admin Edited', points: '75' });
await tab('save');
await row('Admin Edited').waitFor();
await page.reload(); await tab('events');
await row('Admin Edited').waitFor();
ok((await row('Admin Edited').innerText()).includes('75 points'), 'edit persists');
ok((await rest('/rest/v1/events?slug=eq.admin-made')).data[0].description === 'Made in a test', 'edit keeps the description');
await page.screenshot({ path: SHOTS + '/admin-events.png' });

await tab('+ new event');
await fill({ 'event name': 'Dup', 'link name': 'admin-made', starts: '2027-01-10T18:00', ends: '2027-01-10T20:00' });
await tab('save');
await page.getByText('already uses that link name').waitFor();
ok(true, 'duplicate link name refused');
await tab('cancel');

await row('Streak Past 1').getByRole('button', { name: 'delete' }).click();
await page.getByText('has check-ins').waitFor();
ok(await row('Streak Past 1').count() === 1, 'event with check-ins kept');
await page.screenshot({ path: SHOTS + '/admin-delete-refused.png' });
await row('Admin Edited').getByRole('button', { name: 'delete' }).click();
await row('Admin Edited').waitFor({ state: 'detached' });
await page.reload(); await tab('events');
await row('Streak Past 1').waitFor();
ok(await row('Admin Edited').count() === 0, 'empty event deleted');
ok(!errors.length, 'page errors', errors);

await browser.close();
console.log(`${n - fails}/${n} checks passed, ${fails} failed`);
process.exitCode = fails ? 1 : 0;
