// Browser tests for the admin page. Run `pnpm dev` first, then `pnpm test:e2e` or `node e2e/admin.mjs`.
// WARNING: resets the LOCAL database and leaves test events in it.
import { chromium } from 'playwright';
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const R = fileURLToPath(new URL('..', import.meta.url));
const SHOTS = R + 'e2e/screenshots';
const env = Object.fromEntries(fs.readFileSync(R + '.env.local', 'utf8').split('\n').filter(l => l.includes('=')).map(l => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).replace(/"/g, '')]));
const SB = env.NEXT_PUBLIC_SUPABASE_URL, APP = process.env.APP ?? 'http://localhost:3000';
if (!['127.0.0.1', 'localhost'].includes(new URL(SB).hostname)) throw new Error('not local');
const anon = env.NEXT_PUBLIC_SUPABASE_ANON_KEY, secret = env.SUPABASE_SECRET_KEY;
let fails = 0, n = 0;
// A year that stays in the future, so dated fixtures don't expire
const Y = new Date().getFullYear() + 2;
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
// So the current quarter has something to chart, even in its first days
await rest('/rest/v1/checkins', { method: 'POST', body: { user_id: '00000000-0000-0000-0000-0000000000b2', event_id: events['streak-test'], points_awarded: 100 } });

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
const signIn = async email => {
  await page.goto(APP + '/login');
  await page.getByPlaceholder('email').fill(email);
  await page.getByPlaceholder('password').fill('password123');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.waitForURL('**/dashboard');
  await page.getByText('points total').waitFor();
};
const tab = name => page.getByRole('button', { name, exact: true }).click();
const row = name => page.getByTestId('event').filter({ hasText: name });
const fill = async values => { for (const [label, v] of Object.entries(values)) await page.getByLabel(label).fill(v); };

await page.goto(APP + '/admin');
await page.waitForURL('**/login');
ok(true, 'signed out redirects');

// Members can edit their own profile email, so admins must see the sign-in email
await rest('/rest/v1/profiles?id=eq.00000000-0000-0000-0000-0000000000c3', { key: anon, token: await tokenFor('c@test.dev'), method: 'PATCH', body: { email: 'fake@ucsd.edu' } });

await signIn('b@test.dev');
await page.goto(APP + '/admin');
await page.waitForURL('**/dashboard');
ok(true, 'member is sent to the dashboard');
await page.evaluate(() => localStorage.clear());

await signIn('a@test.dev');
await page.goto(APP + '/admin');
await page.getByTestId('panel').waitFor();
await page.screenshot({ path: SHOTS + '/admin-overview.png' });
await tab('members');
await page.getByTestId('member').first().waitFor();
const members = await page.getByTestId('member').allInnerTexts();
ok(members.length === 3, 'three members', members);
ok(/a@test\.dev\s+Admin\s+11\s+1580/.test(members[0]), 'member A totals', members[0]);
await page.getByLabel('search members').fill('c@test');
ok(await page.getByTestId('member').count() === 1, 'search finds the sign-in email');
await page.getByLabel('search members').fill('');
const shown = () => page.getByTestId('member').count();
const filter = (label) => page.locator(`[data-filter="${label}"]`);
// A value, { index } or { label }; '' clears the filter
const pick = async (label, value) => {
  const box = filter(label);
  if (value === '') return box.getByRole('button', { name: `clear ${label}` }).click();
  await box.locator('button[aria-expanded]').click();
  const choices = box.locator('button[data-value]');
  await (value.index !== undefined ? choices.nth(value.index) : value.label ? choices.filter({ hasText: value.label }) : box.locator(`button[data-value="${value}"]`)).click();
};
for (const [label, value] of [['attendance', 'never'], ['attendance', 'once'], ['attendance', 'repeat'], ['activity', 'recent'], ['activity', 'inactive'], ['role', 'admin'], ['role', 'member']]) {
  await pick(label, value);
  const rows = await page.getByTestId('member').allInnerTexts();
  const status = await page.getByRole('status').innerText();
  ok(status === `${rows.length} of 3 members`, `filter ${label}=${value}`, status);
  if (label === 'role') ok(rows.every((r) => r.includes(value === 'admin' ? 'Admin' : 'Member')), 'rows match the role', rows);
  await pick(label, '');
}
await pick('event', { index: 0 });
ok(await shown() > 0, 'event filter lists who attended');
await page.getByRole('button', { name: 'clear filters' }).click();
ok(await shown() === 3, 'clearing shows everyone');
await pick('quarter joined', { index: 0 });
ok(await shown() > 0, 'quarter joined filter');
await pick('quarter joined', '');
const sortedBy = () => page.locator('button[aria-pressed="true"][aria-label^="sort by"]').getAttribute('aria-label');
const column = async (i) => (await page.getByTestId('member').allInnerTexts()).map((r) => r.split(/[\n\t]+/)[i]);
ok(await sortedBy() === 'sort by points', 'points is the starting sort');
await page.getByRole('button', { name: 'sort by name' }).click();
const names = await column(0);
ok(names.join() === [...names].sort((a, b) => a.localeCompare(b)).join(), 'sorts by name', names);
ok(await sortedBy() === 'sort by name', 'name is marked as sorted');
const direction = (title) => page.getByRole('button', { name: `sort by ${title}` }).getAttribute('data-direction');
ok(await direction('name') === 'up' && await direction('points') === 'both', 'arrows show which column is sorted');
await page.getByRole('button', { name: 'sort by name' }).click();
ok((await column(0)).join() === [...names].reverse().join() && await direction('name') === 'down', 'a second click reverses');
for (const [title, i] of [['events', 3], ['points', 4]]) {
  await page.getByRole('button', { name: `sort by ${title}` }).click();
  let values = (await column(i)).map(Number);
  ok(values.join() === [...values].sort((a, b) => b - a).join() && await direction(title) === 'down', `sorts by ${title}`, values);
  await page.getByRole('button', { name: `sort by ${title}` }).click();
  values = (await column(i)).map(Number);
  ok(values.join() === [...values].sort((a, b) => a - b).join() && await direction(title) === 'up', `reverses ${title}`, values);
}
await page.getByRole('button', { name: 'sort by name' }).click();
await page.getByRole('button', { name: 'sort by points' }).click();
// A filter shows its name until something is picked
ok(await filter('role').getByTestId('chosen').innerText() === 'role', 'filters show their names');
await pick('role', 'admin');
ok(await filter('role').getByTestId('chosen').innerText() === 'admins', 'button shows the choice');
await pick('role', '');
await filter('role').locator('button[aria-expanded]').click();
await page.keyboard.press('Escape');
ok(await filter('role').locator('button[aria-expanded]').getAttribute('aria-expanded') === 'false', 'escape closes the menu');
await page.screenshot({ path: SHOTS + '/admin-members.png' });

await tab('overview');
// The four tiles switch one fixed-size panel
const panel = page.getByTestId('panel');
const sizes = new Set();
for (const scale of ['quarter', 'year', 'all']) {
  await page.getByRole('group', { name: 'time span' }).getByRole('button', { name: scale }).click();
  for (const tile of ['total members', 'active in last 30 days', 'total events', 'retention rate']) {
    await page.locator('button[aria-pressed]').filter({ hasText: tile }).click();
    const { width, height } = await panel.boundingBox();
    sizes.add(`${Math.round(width)}x${Math.round(height)}`);
    if (tile !== 'total events') ok(await page.getByTestId('chart').count() === 1, `${scale} ${tile} draws a chart`);
    if (scale === 'quarter') await page.screenshot({ path: `${SHOTS}/admin-overview-${tile.replaceAll(' ', '-')}.png` });
  }
}
ok(sizes.size === 1, 'panel never resizes', [...sizes]);
await page.getByRole('group', { name: 'time span' }).getByRole('button', { name: 'quarter' }).click();
// Feedback reaches admins without saying who sent it
const full = await api('/api/admin', admin);
ok(full.data.feedback.length > 0 && full.data.feedback.every(f => !('userId' in f) && !('user_id' in f)), 'feedback has no sender');
ok((await api(`/api/admin/events/${events['streak-past-1']}`, admin, 'DELETE')).status === 409, 'server keeps events with check-ins');

await tab('events');
await page.getByTestId('event').first().waitFor();
ok(await page.getByTestId('event').count() === 14, 'fourteen events');
ok((await row('Streak Past 1').innerText()).includes('2 checked in'), 'attendee count');
ok(await page.getByRole('button', { name: 'delete', exact: true }).count() === 0, 'no delete on the list');
await tab('new event');
await fill({ 'event name': 'Admin Made', 'link name': 'admin-made', starts: `${Y}-01-10T18:00`, ends: `${Y}-01-10T18:10`, points: '50', description: 'Made in a test' });
const category = page.getByLabel('category');
ok((await category.locator('option').allInnerTexts()).join() === 'choose a category,GBM,Social,Workshop', 'category is a fixed list');
await category.selectOption('Social');
await page.getByText('public', { exact: true }).click();
await tab('save');
await page.getByText('at least 30 minutes').waitFor();
ok(true, 'short event refused');
await fill({ ends: `${Y}-01-10T20:00` });
await tab('save');
await tab('yes, make public');
await row('Admin Made').waitFor();
await page.reload();
await row('Admin Made').waitFor();
ok((await row('Admin Made').innerText()).includes('50 points'), 'added event persists');
const made = (await rest('/rest/v1/events?slug=eq.admin-made')).data[0];
ok(made.event_date === `${Y}-01-10` && made.category === 'Social' && made.description === 'Made in a test' && made.thumbnail_url === null, 'event details saved', made);

// An event in a later quarter can be stepped to
await tab('overview');
const period = await page.getByTestId('period').innerText();
await page.getByRole('button', { name: 'next period' }).click();
ok(period !== `Winter ${Y}` && await page.getByTestId('period').innerText() === `Winter ${Y}`, 'stepper changes the period', period);
await tab('events');
await row('Admin Made').getByRole('button', { name: 'edit', exact: true }).click();
ok(await page.getByLabel('link name').isDisabled(), 'link name fixed on edit');
ok(await page.getByLabel('starts').inputValue() === `${Y}-01-10T18:00`, 'time round-trips');
await fill({ 'event name': 'Admin Edited', points: '75' });
await tab('save');
await page.getByRole('heading', { name: 'Admin Edited' }).waitFor();
await page.reload();
await page.getByRole('heading', { name: 'Admin Edited' }).waitFor();
ok((await page.locator('main').innerText()).includes('75 points'), 'edit persists and the event page reloads');
ok((await rest('/rest/v1/events?slug=eq.admin-made')).data[0].description === 'Made in a test', 'edit keeps the description');
await page.goBack();
await page.getByLabel('event name').waitFor();
ok(true, 'Back returns to the edit screen');

// A fresh load: Next.js can still be restoring the Back entry, which would undo a click made right now
await page.goto(APP + '/admin?tab=events');
await tab('new event');
// Filling one time fills the other, and the link name is tidied as it's typed
const value = (label) => page.getByLabel(label).inputValue();
await fill({ starts: `${Y}-01-10T18:00` });
ok(await value('ends') === `${Y}-01-10T19:30`, 'end filled from start');
await fill({ starts: `${Y}-01-11T12:00` });
ok(await value('ends') === `${Y}-01-11T13:30`, 'filled end follows a corrected start');
await fill({ ends: `${Y}-01-11T17:00` });
await fill({ starts: `${Y}-01-11T13:00` });
ok(await value('ends') === `${Y}-01-11T17:00`, 'an entered end is kept');
await page.getByRole('button', { name: 'cancel', exact: true }).click();
await tab('new event');
await fill({ ends: `${Y}-01-10T20:00` });
ok(await value('starts') === `${Y}-01-10T18:30`, 'start filled from end');
const link = page.getByLabel('link name');
await link.pressSequentially('Fall  GBM ');
ok(await value('link name') === 'fall-gbm-', 'typed link name is tidied', await value('link name'));
await link.press('Home');
await link.press('ArrowRight');
await link.pressSequentially('X Y');
ok(await value('link name') === 'fx-yall-gbm-', 'cursor stays put mid-text', await value('link name'));
await link.blur();
ok(await value('link name') === 'fx-yall-gbm', 'end hyphen dropped on leaving');
await page.getByRole('button', { name: 'cancel', exact: true }).click();
await tab('new event');
await fill({ 'event name': 'Dup', 'link name': 'admin-made', starts: `${Y}-01-10T18:00`, ends: `${Y}-01-10T20:00` });
await tab('save');
await page.getByText('already uses that link name').waitFor();
ok(true, 'duplicate link name refused');
await tab('cancel');

// Event page: attendees and feedback tabs
await row('Intro to Design').getByRole('button').first().click();
await page.getByTestId('attendee').first().waitFor();
ok(await page.getByTestId('attendee').count() === Number(await page.getByTestId('count').innerText()), 'count matches attendees');
await page.screenshot({ path: SHOTS + '/admin-event.png' });
await page.getByRole('tab', { name: 'feedback' }).click();
await page.getByTestId('responses').waitFor();
ok((await page.getByTestId('responses').innerText()).includes('Clear intro'), 'liked answers shown');
await page.getByRole('button', { name: /could be better/ }).click();
ok((await page.getByTestId('responses').innerText()).includes('ran a little long'), 'other question shown');
await page.screenshot({ path: SHOTS + '/admin-event-feedback.png' });

// Deleting: only from the edit screen, after a confirmation
const dialog = page.getByRole('dialog');
await tab('edit');
await tab('delete event');
ok((await dialog.innerText()).includes('can’t be deleted') && await dialog.getByRole('button', { name: 'yes, delete' }).count() === 0, 'attended event cannot be deleted');
await page.screenshot({ path: SHOTS + '/admin-delete-refused.png' });
await dialog.getByRole('button', { name: 'close' }).click();
await tab('events');
await row('Admin Edited').getByRole('button', { name: 'edit', exact: true }).click();
await tab('delete event');
await page.screenshot({ path: SHOTS + '/admin-delete-confirm.png' });
await dialog.getByRole('button', { name: 'cancel' }).click();
ok((await rest('/rest/v1/events?slug=eq.admin-made')).data.length === 1, 'cancel keeps the event');
await tab('delete event');
await dialog.getByRole('button', { name: 'yes, delete' }).click();
await row('Streak Past 1').waitFor();
await page.reload();
await row('Streak Past 1').waitFor();
ok(await row('Admin Edited').count() === 0, 'empty event deleted');

// A live event's count refreshes by itself
const [live] = (await rest('/rest/v1/events', { method: 'POST', body: { slug: 'live-now', name: 'Live Now', points: 10, active_start: new Date(Date.now() - 600000).toISOString(), active_end: new Date(Date.now() + 3600000).toISOString() } })).data;
await page.goto(`${APP}/admin?tab=events&event=${live.id}`);
await page.getByText('● live').waitFor();
ok(await page.getByTestId('count').innerText() === '0', 'live event starts empty');
await rest('/rest/v1/checkins', { method: 'POST', body: { user_id: '00000000-0000-0000-0000-0000000000b2', event_id: live.id, points_awarded: 10 } });
await page.getByTestId('attendee').first().waitFor({ timeout: 25000 });
ok(await page.getByTestId('count').innerText() === '1', 'live count refreshes');
await page.screenshot({ path: SHOTS + '/admin-event-live.png' });

await page.setViewportSize({ width: 390, height: 844 });
for (const query of ['', '?tab=events', `?tab=events&event=${live.id}`, `?tab=events&event=${live.id}&edit=1`]) {
  await page.goto(APP + '/admin' + query);
  await page.locator('main h1').waitFor();
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok(wide <= 0, 'fits a phone ' + query, wide);
  if (!query) await page.screenshot({ path: SHOTS + '/admin-phone.png', fullPage: true });
}

// The menu link is for admins only
const menuLinks = async () => {
  await page.goto(APP + '/dashboard');
  await page.getByText('points total').waitFor();
  await page.getByRole('button', { name: 'Menu' }).click();
  return page.getByRole('navigation', { name: 'Main' }).getByRole('link').allInnerTexts();
};
ok((await menuLinks()).includes('Admin'), 'admin sees the menu link');
await page.context().clearCookies();
await page.evaluate(() => localStorage.clear());
await signIn('b@test.dev');
ok(!(await menuLinks()).includes('Admin'), 'member has no menu link');
// Private events are hidden from members until an admin publishes them
await page.setViewportSize({ width: 1280, height: 860 });
await page.evaluate(() => localStorage.clear());
await signIn('a@test.dev');
await page.goto(APP + '/admin?tab=events');
await tab('new event');
await fill({ 'event name': 'Secret Draft', 'link name': 'secret-draft' });
await tab('save');
await row('Secret Draft').waitFor();
ok((await row('Secret Draft').innerText()).toLowerCase().includes('private'), 'new event is private');
const draft = (await rest('/rest/v1/events?slug=eq.secret-draft')).data[0];
const asMember = await rest('/rest/v1/events?slug=eq.secret-draft', { key: anon, token: await tokenFor('b@test.dev') });
ok(asMember.data.length === 0, 'member cannot read a private event', asMember.data);
ok((await (await fetch(APP + '/e/secret-draft')).text()).includes('Event not found'), 'no check-in page for a private event');
const tried = await fetch(APP + '/api/checkin', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + await tokenFor('b@test.dev') }, body: JSON.stringify({ eventId: draft.id }) });
ok(tried.status === 404, 'private event refuses check-in', tried.status);

// Saving one field leaves someone else's change to another alone
await row('Secret Draft').getByRole('button', { name: 'edit', exact: true }).click();
await page.getByLabel('event name').waitFor();
await rest(`/rest/v1/events?id=eq.${draft.id}`, { method: 'PATCH', body: { category: 'GBM' } });
await fill({ description: 'Copy from content' });
await tab('save');
await page.getByRole('heading', { name: 'Secret Draft' }).waitFor();
const merged = (await rest('/rest/v1/events?slug=eq.secret-draft')).data[0];
ok(merged.category === 'GBM' && merged.description === 'Copy from content', 'edits merge', merged);

// An admin can read drafts, but the members' list must not show them
await rest('/rest/v1/events', { method: 'POST', body: { slug: 'dated-draft', name: 'Dated Draft', points: 10, is_public: false, active_start: `${Y}-03-01T02:00:00Z`, active_end: `${Y}-03-01T04:00:00Z` } });
const listing = await page.context().newPage();
await listing.goto(APP + '/events');
await listing.getByText('Streak Past 1').first().waitFor();
ok(!(await listing.locator('body').innerText()).includes('Dated Draft'), 'admin sees no drafts on the members Events page');
await listing.close();

await tab('edit');
await page.getByText('public', { exact: true }).click();
await tab('save');
await page.getByText('Enter a start and end time.').waitFor();
ok(true, 'publishing needs times');
await fill({ starts: `${Y}-02-10T18:00`, ends: `${Y}-02-10T20:00` });
await tab('save');
await page.getByRole('heading', { name: 'Make Secret Draft public?' }).waitFor();
await page.locator('dialog[open]').getByRole('button', { name: 'cancel' }).click();
ok((await rest('/rest/v1/events?slug=eq.secret-draft')).data[0].is_public === false, 'cancel keeps it private');
await tab('save');
await tab('yes, make public');
await page.getByRole('heading', { name: 'Secret Draft' }).waitFor();
ok((await rest('/rest/v1/events?slug=eq.secret-draft', { key: anon, token: await tokenFor('b@test.dev') })).data.length === 1, 'member sees it once public');

// Drafts are listed on the overview, marked, without being counted
await rest('/rest/v1/events', { method: 'POST', body: { slug: 'idea-night', name: 'Idea Night', points: 10, is_public: false } });
await page.goto(APP + '/admin');
const tile = page.getByRole('button', { name: /total events/ });
await tile.click();
const counted = await tile.innerText();
const draftRow = page.getByTestId('panel').getByRole('button', { name: /Idea Night/ });
ok((await draftRow.innerText()).includes('draft · no date yet'), 'undated draft is listed');
ok((await draftRow.locator('span[aria-hidden]').getAttribute('class')).includes('#E799B3'), 'draft has a pink dot');
await rest('/rest/v1/events?slug=eq.idea-night', { method: 'DELETE' });
await page.reload();
await tile.click();
await page.getByTestId('panel').getByRole('listitem').first().waitFor();
ok(await tile.innerText() === counted, 'drafts are not counted', counted);

// The list and the event page show the category and copy the check-in link
await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
await page.goto(APP + '/admin?tab=events');
await row('Secret Draft').getByRole('button', { name: 'copy check-in link' }).click();
await row('Secret Draft').getByText('link copied').waitFor();
ok(await page.evaluate(() => navigator.clipboard.readText()) === `${APP}/e/secret-draft` && !page.url().includes('event='), 'list copies the link without opening the event');
ok((await row('Secret Draft').innerText()).includes('GBM ·'), 'list shows the category');
await page.evaluate(() => navigator.clipboard.writeText(''));
await row('Secret Draft').getByRole('button', { name: /Secret Draft/ }).first().click();
// Wait for the event page, as the list has its own copy buttons
await page.getByTestId('count').waitFor();
const copy = page.getByRole('button', { name: 'copy check-in link' });
await copy.click();
await page.getByText('link copied').waitFor();
ok(await page.evaluate(() => navigator.clipboard.readText()) === `${APP}/e/secret-draft`, 'check-in link copied');
ok((await page.locator('main').innerText()).includes('GBM ·'), 'category shown');
await rest('/rest/v1/events', { method: 'POST', body: { slug: 'no-type', name: 'No Type', points: 10, is_public: false, category: null } });
await page.goto(APP + '/admin?tab=events');
await row('No Type').getByRole('button', { name: /No Type/ }).first().click();
await page.getByTestId('count').waitFor();
ok((await page.locator('main').innerText()).includes('no event type'), 'missing category says so');

// Signing out elsewhere turns log out into sign in
const other = await page.context().newPage();
await other.goto(APP + '/admin');
await other.getByRole('button', { name: 'log out' }).click();
await page.getByRole('button', { name: 'sign in' }).waitFor();
ok(!(await page.locator('body').innerText()).includes('Secret Draft'), 'no admin data once signed out');
await page.getByRole('button', { name: 'sign in' }).click();
await page.waitForURL('**/login');
ok(true, 'sign in goes to the login page');

// Changes made elsewhere reach an open page without a reload
await page.evaluate(() => localStorage.clear());
await signIn('a@test.dev');
await page.goto(APP + '/admin?tab=members');
await page.getByTestId('member').first().waitFor();
const comeBack = () => page.evaluate(() => window.dispatchEvent(new Event('focus')));
const options = async (label) => (await filter(label).locator('button[data-value]').allTextContents()).join('|');
const until = async (check) => {
  for (let i = 0; i < 50; i++) { if (await check()) return true; await page.waitForTimeout(100); }
  return false;
};
await page.evaluate(() => { window.notReloaded = true; });
ok(!(await options('quarter joined')).includes(`Spring ${Y}`) && !(await options('event')).includes('Spring Fair'), 'new quarter and event not there yet');
await rest('/rest/v1/events', { method: 'POST', body: { slug: 'spring-fair', name: 'Spring Fair', points: 10, active_start: `${Y}-04-05T01:00:00Z`, active_end: `${Y}-04-05T03:00:00Z` } });
const fair = (await rest('/rest/v1/events?slug=eq.spring-fair')).data[0];
const who = (await rest('/rest/v1/profiles?select=id&is_admin=eq.false&limit=1')).data[0];
await rest('/rest/v1/checkins', { method: 'POST', body: { user_id: who.id, event_id: fair.id, points_awarded: 10 } });
await rest(`/rest/v1/profiles?id=eq.${who.id}`, { method: 'PATCH', body: { created_at: `${Y}-04-02T20:00:00Z` } });
await comeBack();
ok(await until(async () => (await options('quarter joined')).includes(`Spring ${Y}`)), 'new quarter appears', await options('quarter joined'));
ok((await options('event')).includes('Spring Fair'), 'new event appears', await options('event'));
await pick('event', { label: 'Spring Fair' });
ok(await shown() === 1, 'new event filters');
await tab('overview');
await page.getByRole('group', { name: 'time span' }).getByRole('button', { name: 'quarter' }).click();
const periodName = () => page.getByTestId('period').innerText();
const next = page.getByRole('button', { name: 'next period' });
while (await next.isEnabled()) await next.click();
ok(await periodName() === `Spring ${Y}`, 'new quarter in the overview', await periodName());
await rest('/rest/v1/events', { method: 'POST', body: { slug: 'fall-next', name: 'Fall Next', points: 10, active_start: `${Y}-10-05T01:00:00Z`, active_end: `${Y}-10-05T03:00:00Z` } });
await comeBack();
ok(await until(() => next.isEnabled()) && await periodName() === `Spring ${Y}`, 'chosen quarter stays when a newer one appears');
ok(await page.evaluate(() => window.notReloaded), 'all without a page reload');

ok(!errors.length, 'page errors', errors);

await browser.close();
console.log(`${n - fails}/${n} checks passed, ${fails} failed`);
process.exitCode = fails ? 1 : 0;
