'use client';

import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import {
  parseEventForm,
  toLocalInput,
  type AdminData,
  type EventForm,
} from '@/lib/admin';
import { EVENT_CATEGORIES } from '@/lib/events';
import { supabase } from '@/lib/supabaseClient';

const TABS = ['overview', 'members', 'events'] as const;

const emptyForm: EventForm = {
  name: '',
  slug: '',
  points: '100',
  start: '',
  end: '',
  countsTowardStreak: false,
  description: '',
  category: '',
  thumbnailUrl: '',
};

// Returns null when signed out
async function adminFetch(path: string, method = 'GET') {
  const {
    data: { session },
    error,
  } = await supabase.auth.getSession();
  // Other errors mean signed out
  if (isAuthRetryableFetchError(error)) throw new Error('Could not reach the server.');
  if (!session) return null;
  const response = await fetch(path, {
    method,
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new Error(body?.error ?? 'Something went wrong. Please try again.');
  return body;
}

const messageOf = (error: unknown) =>
  error instanceof Error ? error.message : 'Could not reach the server.';

const date = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' }) : 'no time set';

export default function AdminPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]>('overview');
  const [search, setSearch] = useState('');
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState('');
  // null: form closed. id null: new event.
  const [editing, setEditing] = useState<{ id: string | null; form: EventForm } | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(
    () =>
      adminFetch('/api/admin').then(
        (result) => {
          if (result) setData(result);
          else router.push('/attendance/login');
        },
        (e) => setError(messageOf(e)),
      ),
    [router],
  );

  useEffect(() => {
    load();
  }, [load]);

  async function logOut() {
    const { error } = await supabase.auth.signOut();
    // A failed sign-out keeps the session, so don't look signed out
    if (error) return setError('Could not log out. Please try again.');
    router.push('/attendance/login');
  }

  // Adding and editing run as the signed-in admin, under the database's own admin rules
  async function saveEvent() {
    if (!editing) return;
    const parsed = parseEventForm(editing.form);
    if (!parsed.ok) return setError(parsed.error);
    setError('');
    setSaving(true);

    const { slug, ...changes } = parsed.values;
    const events = supabase.from('events');
    // The link name is fixed after creation so printed QR codes keep working
    const { data: rows, error } = await (editing.id
      ? events.update(changes).eq('id', editing.id).select('id')
      : events.insert({ slug, ...changes }).select('id'));
    setSaving(false);

    if (error?.code === '23505') return setError('Another event already uses that link name.');
    if (error || !rows?.length) return setError(error?.message ?? 'The event was not saved.');
    setEditing(null);
    await load();
  }

  async function deleteEvent(id: string, name: string) {
    if (!window.confirm(`Delete "${name}"?`)) return;
    setError('');
    try {
      await adminFetch(`/api/admin/events/${id}`, 'DELETE');
      await load();
    } catch (e) {
      setError(messageOf(e));
    }
  }

  const query = search.toLowerCase();
  const members =
    data?.members.filter(
      (m) => m.name.toLowerCase().includes(query) || m.email.toLowerCase().includes(query),
    ) ?? [];

  const stats = data && [
    { label: 'total members', value: data.members.length },
    { label: 'active in last 30 days', value: data.activeMembers },
    { label: 'total events', value: data.events.length },
    { label: 'upcoming or live events', value: data.upcomingEvents },
  ];

  const setField = (change: Partial<EventForm>) =>
    setEditing((current) => current && { ...current, form: { ...current.form, ...change } });

  return (
    <div style={{ minHeight: '100vh', background: '#0f0f0f', color: '#f0f0f0', fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif", fontWeight: 300 }}>
      {/* Top Nav */}
      <nav className="flex items-center justify-between px-5 py-6 md:px-12" style={{ borderBottom: '1px solid #1f1f1f' }}>
        <span style={{ fontSize: 14, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#888' }}>
          Design Co — Admin
        </span>
        <button style={outlineBtn} onClick={logOut}>log out</button>
      </nav>

      <div className="flex flex-col md:min-h-[calc(100vh-73px)] md:flex-row">
        {/* Sidebar */}
        <aside className="flex shrink-0 border-[#1f1f1f] max-md:border-b md:block md:w-[200px] md:border-r md:py-10">
          {TABS.map((tab) => (
            <button key={tab} onClick={() => setActiveTab(tab)} className="px-5 py-3 md:block md:w-full md:px-8 md:text-left" style={{
              background: 'none', border: 'none', color: activeTab === tab ? '#f0f0f0' : '#555', fontSize: 13,
              letterSpacing: '0.08em', textTransform: 'uppercase', cursor: 'pointer',
              borderLeft: activeTab === tab ? '1px solid #f0f0f0' : '1px solid transparent', transition: 'color 0.2s',
            }}>
              {tab}
            </button>
          ))}
        </aside>

        {/* Main Content */}
        <main className="min-w-0 flex-1 px-5 py-8 md:px-14 md:py-12">
          <h1 style={{ fontSize: 28, fontWeight: 300, marginBottom: 40, letterSpacing: '-0.02em' }}>{activeTab}</h1>

          {error && <p role="alert" style={{ fontSize: 13, color: '#e05a5a', marginBottom: 24 }}>{error}</p>}
          {!data && !error && <p style={{ fontSize: 13, color: '#888' }}>loading...</p>}

          {activeTab === 'overview' && stats && (
            <div className="grid grid-cols-2 gap-px bg-[#1f1f1f] lg:grid-cols-4">
              {stats.map((s) => (
                <div key={s.label} style={{ background: '#0f0f0f', padding: '32px 28px' }}>
                  <div style={{ fontSize: 36, fontWeight: 300, marginBottom: 8 }}>{s.value}</div>
                  <div style={{ fontSize: 11, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#888' }}>{s.label}</div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'members' && data && (
            <div>
              <input
                placeholder="search..."
                aria-label="search members"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ ...inputStyle, width: 220, marginBottom: 32 }}
              />
              <div className={`${memberRow} max-md:hidden`} style={{ borderBottom: '1px solid #1f1f1f', fontSize: 11, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#888' }}>
                {['name', 'email', 'role', 'events', 'points'].map((h) => <div key={h}>{h}</div>)}
              </div>
              {members.map((m) => (
                <div key={m.id} data-testid="member" className={memberRow} style={{ borderBottom: '1px solid #1a1a1a', fontSize: 13 }}>
                  <div className="min-w-0 break-words max-md:col-span-3">{m.name}</div>
                  <div className="min-w-0 break-words max-md:col-span-3" style={{ color: '#888' }}>{m.email}</div>
                  <div style={{ color: '#888' }}>{m.isAdmin ? 'Admin' : 'Member'}</div>
                  <div>{m.events}<span className="md:hidden"> events</span></div>
                  <div>{m.points}<span className="md:hidden"> points</span></div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'events' && data && (
            <div>
              <button style={{ ...solidBtn, marginBottom: 32 }} onClick={() => { setError(''); setEditing({ id: null, form: emptyForm }); }}>
                + new event
              </button>

              {editing && (
                <form
                  onSubmit={(e) => { e.preventDefault(); saveEvent(); }}
                  className="mb-8 grid grid-cols-1 gap-4 p-4 md:grid-cols-2 md:p-6"
                  style={{ background: '#181818', border: '1px solid #2a2a2a' }}
                >
                  <label style={labelStyle}>event name
                    <input value={editing.form.name} onChange={(e) => setField({ name: e.target.value })} style={inputStyle} />
                  </label>
                  <label style={labelStyle}>link name (/attendance/e/...)
                    <input value={editing.form.slug} disabled={editing.id !== null} onChange={(e) => setField({ slug: e.target.value })} style={inputStyle} />
                  </label>
                  <label style={labelStyle}>starts
                    <input type="datetime-local" value={editing.form.start} onChange={(e) => setField({ start: e.target.value })} style={inputStyle} />
                  </label>
                  <label style={labelStyle}>ends
                    <input type="datetime-local" value={editing.form.end} onChange={(e) => setField({ end: e.target.value })} style={inputStyle} />
                  </label>
                  <label style={labelStyle}>points
                    <input inputMode="numeric" value={editing.form.points} onChange={(e) => setField({ points: e.target.value })} style={inputStyle} />
                  </label>
                  <label style={labelStyle}>category
                    <input value={editing.form.category} list="categories" onChange={(e) => setField({ category: e.target.value })} style={inputStyle} />
                    <datalist id="categories">
                      {EVENT_CATEGORIES.map((c) => <option key={c} value={c} />)}
                    </datalist>
                  </label>
                  <label className="md:col-span-2" style={labelStyle}>description
                    <textarea rows={3} value={editing.form.description} onChange={(e) => setField({ description: e.target.value })} style={inputStyle} />
                  </label>
                  <label className="md:col-span-2" style={labelStyle}>image link (https://...)
                    <input value={editing.form.thumbnailUrl} onChange={(e) => setField({ thumbnailUrl: e.target.value })} style={inputStyle} />
                  </label>
                  <label style={{ ...labelStyle, flexDirection: 'row', alignItems: 'center' }}>
                    <input type="checkbox" checked={editing.form.countsTowardStreak} onChange={(e) => setField({ countsTowardStreak: e.target.checked })} />
                    counts toward streak
                  </label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="submit" style={solidBtn} disabled={saving}>save</button>
                    <button type="button" style={outlineBtn} onClick={() => { setError(''); setEditing(null); }}>cancel</button>
                  </div>
                </form>
              )}

              {data.events.map((event) => (
                <div key={event.id} data-testid="event" className="flex flex-col gap-4 py-6 md:flex-row md:items-center md:justify-between" style={{ borderBottom: '1px solid #1a1a1a' }}>
                  <div className="min-w-0 break-words">
                    <div style={{ fontSize: 16, marginBottom: 6 }}>{event.name}</div>
                    <div style={{ fontSize: 12, color: '#888', letterSpacing: '0.06em' }}>
                      {date(event.active_start)} · {event.points} points · /attendance/e/{event.slug}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-4 md:gap-6">
                    <div style={{ fontSize: 12, color: '#888' }}>{event.attendees} checked in</div>
                    <button style={solidBtn} onClick={() => {
                      setError('');
                      setEditing({ id: event.id, form: {
                        name: event.name,
                        slug: event.slug,
                        points: String(event.points),
                        start: toLocalInput(event.active_start),
                        end: toLocalInput(event.active_end),
                        countsTowardStreak: event.counts_toward_streak,
                        description: event.description ?? '',
                        category: event.category ?? '',
                        thumbnailUrl: event.thumbnail_url ?? '',
                      } });
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}>edit</button>
                    <button style={{ ...outlineBtn, color: '#e05a5a', borderColor: '#3a1a1a' }} onClick={() => deleteEvent(event.id, event.name)}>delete</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

const solidBtn: CSSProperties = {
  background: '#f0f0f0', border: 'none', color: '#0f0f0f',
  padding: '8px 18px', fontSize: 12, letterSpacing: '0.06em',
  textTransform: 'uppercase', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 400,
};

const outlineBtn: CSSProperties = {
  background: 'none', border: '1px solid #333', color: '#888',
  padding: '8px 18px', fontSize: 12, letterSpacing: '0.06em',
  textTransform: 'uppercase', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 300,
};

const inputStyle: CSSProperties = {
  background: '#111', border: 'none', borderBottom: '1px solid #333',
  color: '#f0f0f0', colorScheme: 'dark', padding: '8px 12px', fontSize: 13,
  outline: 'none', fontFamily: 'inherit', fontWeight: 300, width: '100%',
};

const labelStyle: CSSProperties = {
  display: 'flex', flexDirection: 'column', gap: 6, fontSize: 11, color: '#888',
};

const memberRow = 'grid grid-cols-3 gap-2 py-3.5 md:grid-cols-[2fr_2fr_1fr_1fr_1fr]';
