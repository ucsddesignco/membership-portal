'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { AdminData } from '@/lib/admin';
import { feedbackFor } from '@/lib/adminStats';
import { supabase } from '@/lib/supabaseClient';
import EventDetail from './EventDetail';
import EventEdit from './EventEdit';
import EventFormFields from './EventFormFields';
import EventMeta from './EventMeta';
import MemberList from './MemberList';
import { AdminError, adminFetch, messageOf } from './fetch';
import Overview from './Overview';
import PrivateTag from './PrivateTag';
import Stars from './Stars';
import { errorStyle, headingStyle, outlineBtn, solidBtn } from './styles';

const TABS = ['overview', 'members', 'events'] as const;

// How often an open page picks up what others have changed
const REFRESH_MS = 60_000;

// useSearchParams needs a Suspense boundary
export default function AdminPage() {
  return (
    <Suspense>
      <Admin />
    </Suspense>
  );
}

// Where you are lives in the query, such as ?tab=events&event=<id>, so Back and reload work
// and there is only one route.
function Admin() {
  const router = useRouter();
  const params = useSearchParams();
  const activeTab = TABS.find((tab) => tab === params.get('tab')) ?? 'overview';
  const eventId = params.get('event');
  const editingEvent = params.get('edit') !== null;
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);
  const [signedOut, setSignedOut] = useState(false);
  const loaded = useRef(false);
  // Only the newest request may update the page, so a slow one can't bring back old data
  const latest = useRef(0);

  const showSignedOut = useCallback(() => {
    setSignedOut(true);
    setData(null);
    setError('');
  }, []);

  // Also catches signing out in another tab
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') showSignedOut();
    });
    return () => data.subscription.unsubscribe();
  }, [showSignedOut]);

  const load = useCallback(() => {
    const request = ++latest.current;
    return adminFetch('/api/admin').then(
      (result) => {
        if (request !== latest.current) return;
        // Signed out on arrival goes to sign-in. Signed out later stays, with a sign in button.
        if (!result) return loaded.current ? showSignedOut() : router.replace('/login');
        loaded.current = true;
        setSignedOut(false);
        setData(result);
        setError('');
      },
      (e) => {
        if (request !== latest.current) return;
        // Not an admin: this page isn't for them
        if (e instanceof AdminError && e.status === 403) return router.replace('/dashboard');
        setError(messageOf(e));
      },
    );
  }, [router, showSignedOut]);

  // Reload on arrival and on every change of view
  useEffect(() => {
    load();
  }, [load, activeTab, eventId]);

  // And while the page stays open: on coming back to it, then every minute it's visible
  useEffect(() => {
    if (signedOut) return;
    const refresh = () => {
      if (document.visibilityState === 'visible') load();
    };
    const timer = setInterval(refresh, REFRESH_MS);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [load, signedOut]);

  async function logOut() {
    const { error } = await supabase.auth.signOut();
    // A failed sign-out keeps the session, so don't look signed out
    if (error) return setError('Could not log out. Please try again.');
    router.push('/login');
  }

  function go(query: Record<string, string>) {
    const search = new URLSearchParams(query).toString();
    window.history.pushState(null, '', search ? `?${search}` : window.location.pathname);
    window.scrollTo({ top: 0 });
    setAdding(false);
  }
  const openEvent = (id: string) => go({ tab: 'events', event: id });
  const showEvents = () => go({ tab: 'events' });

  const event = data?.events.find((e) => e.id === eventId);

  // Show nothing of the admin page until the server has said this is an admin
  if (!data && !error && !signedOut) {
    return <div className="min-h-screen bg-[#0f0f0f] p-8 text-[13px] text-[#888]">loading...</div>;
  }

  return (
    <div style={{ minHeight: '100vh', background: '#0f0f0f', color: '#f0f0f0', fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif", fontWeight: 300 }}>
      {/* Top Nav. The minimum height keeps its size now that the log out button lives below */}
      <nav className="flex min-h-[87px] items-center px-5 py-6 md:px-12" style={{ borderBottom: '1px solid #1f1f1f' }}>
        <div className="flex items-center gap-3">
          <Link href="/dashboard" className="block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/designco-logo.svg" alt="Design Co" width={119.632} height={13.0651} className="block" />
          </Link>
          <span style={{ fontSize: 14, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#888' }}>Admin</span>
        </div>
      </nav>

      <div className="flex flex-col md:min-h-[calc(100vh-87px)] md:flex-row">
        {/* Sidebar */}
        <aside className="flex shrink-0 border-[#1f1f1f] max-md:border-b md:block md:w-[200px] md:border-r md:py-10">
          {TABS.map((tab) => (
            <button key={tab} onClick={() => go(tab === 'overview' ? {} : { tab })} className="px-5 py-3 md:block md:w-full md:px-8 md:text-left" style={{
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
          {activeTab === 'members' && <h1 style={{ ...headingStyle, marginBottom: 40 }}>members</h1>}

          {error && <p role="alert" style={errorStyle}>{error}</p>}
          {signedOut && <p style={{ fontSize: 13, color: '#888' }}>You’re signed out.</p>}

          {activeTab === 'overview' && data && <Overview data={data} openEvent={openEvent} />}

          {activeTab === 'members' && data && <MemberList data={data} />}

          {activeTab === 'events' && data && !eventId && (
            <div>
              <div className="mb-10 flex items-center justify-between gap-4">
                <h1 style={headingStyle}>events</h1>
                {/* The plus has air around it, so 2px less on its side looks even */}
                <button className="flex items-center gap-2" style={{ ...solidBtn, paddingLeft: 10 }} onClick={() => setAdding(true)}>
                  <svg className="-translate-y-[0.5px]" width={10} height={10} viewBox="0 0 10 10" stroke="currentColor" strokeWidth={1.2} aria-hidden>
                    <path d="M5 0v10M0 5h10" />
                  </svg>
                  new event
                </button>
              </div>

              {adding && (
                <div className="mb-8">
                  <EventFormFields onSaved={async () => { await load(); setAdding(false); }} onCancel={() => setAdding(false)} />
                </div>
              )}

              {/* Drafts first, so they're easy to find */}
              {[...data.events].sort((a, b) => Number(a.is_public) - Number(b.is_public)).map((event) => (
                <div key={event.id} data-testid="event" className="flex flex-col gap-4 py-6 md:flex-row md:items-center md:justify-between" style={{ borderBottom: '1px solid #1a1a1a' }}>
                  {/* The name's click area covers the line below it too. The copy button sits above it, not inside. */}
                  <div className="relative min-w-0 flex-1">
                    <button type="button" onClick={() => openEvent(event.id)} className="peer block w-full cursor-pointer text-left break-words after:absolute after:inset-0 after:z-[1] hover:*:opacity-70">
                      <span className="block" style={{ fontSize: 16, marginBottom: 6 }}>{event.name}{!event.is_public && <PrivateTag />}</span>
                    </button>
                    <EventMeta event={event} className="peer-hover:[&>span:first-child]:opacity-70" />
                  </div>
                  <div className="flex shrink-0 items-center gap-4 md:gap-6">
                    <Stars rating={feedbackFor(data.feedback, event.id)?.average ?? null} />
                    <div className="w-[90px]" style={{ fontSize: 12, color: '#888' }}>{event.attendees} checked in</div>
                    <button style={solidBtn} onClick={() => go({ tab: 'events', event: event.id, edit: '1' })}>edit</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'events' && data && eventId && (
            <div>
              <button type="button" onClick={showEvents} className="mb-6 cursor-pointer text-xs tracking-[0.06em] text-[#888] uppercase hover:text-[#f0f0f0]">← events</button>
              {!event && <p className="text-[13px] text-[#888]">Event not found.</p>}
              {event && !editingEvent && (
                <EventDetail key={event.id} data={data} event={event} reload={load} onEdit={() => go({ tab: 'events', event: event.id, edit: '1' })} />
              )}
              {event && editingEvent && (
                <EventEdit key={event.id} event={event} reload={load} onClose={() => openEvent(event.id)} onDeleted={showEvents} />
              )}
            </div>
          )}
        </main>

        {/* Bottom left of the screen on wide ones, and after the page on phones */}
        <div className="px-5 pb-8 md:fixed md:bottom-8 md:left-0 md:px-8 md:pb-0">
          {signedOut
            ? <button style={solidBtn} onClick={() => router.push('/login')}>sign in</button>
            : <button style={outlineBtn} onClick={logOut}>log out</button>}
        </div>
      </div>
    </div>
  );
}
