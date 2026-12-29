'use client';

import { isAuthRetryableFetchError, type User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabaseClient';
import { useEffect, useState } from 'react';
import ThanksForAttending from './ThanksForAttending';
import DevPasswordLogin, { isLocalSupabaseDev } from './DevPasswordLogin';
import { multiplierFor } from '@/lib/streak';
import { loadCheckin } from '@/lib/checkinLookup';

export default function CheckinButton({
  eventId,
  eventSlug,
}: {
  eventId: string;
  eventSlug: string;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>(
    'idle',
  );
  const [errorMsg, setErrorMsg] = useState('');
  const [awardedPoints, setAwardedPoints] = useState(0);
  const [bonusPoints, setBonusPoints] = useState(0);
  const [streakCount, setStreakCount] = useState(0);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    async function init() {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();
      // Other errors mean signed out
      if (isAuthRetryableFetchError(error)) {
        setLoadError("We couldn't check your sign-in.");
        setCheckingAuth(false);
        return;
      }
      setUser(user);

      if (user) {
        // Check for a real, existing checkin — not just leftover client state
        const result = await loadCheckin(supabase, user, eventId);
        if (result.state === 'failed') {
          setLoadError(result.message);
        } else if (result.state === 'done') {
          setAwardedPoints(result.points);
          setBonusPoints(result.bonus);
          setStreakCount(result.streak);
          setStatus('done');
        }
      }

      setCheckingAuth(false);
    }

    init();
  }, [eventId, attempt]);

  function retryLoad() {
    setLoadError('');
    setCheckingAuth(true);
    setAttempt((n) => n + 1);
  }

  async function handleGoogleLogin() {
    // eslint-disable-next-line local/no-unchecked-supabase-error -- always returns a null error: it only builds a URL and navigates
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=/attendance/e/${eventSlug}`,
        queryParams: { hd: 'ucsd.edu' },
      },
    });
  }

  async function handleCheckin() {
    if (!user) return;
    setStatus('loading');

    // The server decides whether the check-in counts and what it is worth
    try {
      const {
        data: { session },
        error: sessionError,
      } = await supabase.auth.getSession();
      // Without a session the server answers "Please sign in again"
      if (isAuthRetryableFetchError(sessionError)) throw sessionError;
      const response = await fetch('/api/checkin', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session?.access_token ?? ''}`,
        },
        body: JSON.stringify({ eventId }),
      });
      const result = await response.json();

      if (!response.ok) {
        setStatus('error');
        setErrorMsg(result.error);
        return;
      }

      setAwardedPoints(result.points);
      setBonusPoints(result.bonus);
      setStreakCount(result.streak);
      setStatus('done');
    } catch {
      setStatus('error');
      setErrorMsg('Could not reach the server. Please try again.');
    }
  }

  if (checkingAuth)
    return <p className="flex items-center justify-center">Loading...</p>;

  if (loadError)
    return (
      <div className="flex flex-col items-center gap-3">
        <p role="alert" className="text-center">{loadError}</p>
        <button
          onClick={retryLoad}
          className="flex w-full items-center justify-center bg-white py-4 text-sm text-black hover:bg-neutral-200"
        >
          Try again
        </button>
      </div>
    );

  if (status === 'done')
    return (
      <ThanksForAttending
        points={awardedPoints}
        bonusPoints={bonusPoints}
        streakCount={streakCount}
        multiplier={multiplierFor(streakCount)}
        firstName={
          user?.user_metadata.given_name ??
          user?.user_metadata.full_name?.split(' ')[0] ??
          user?.email
        }
      />
    );

  if (!user) {
    return (
      <>
        <button
          className="flex w-full items-center justify-center bg-white text-center text-sm text-black hover:bg-neutral-200 disabled:opacity-50 py-4"
          onClick={handleGoogleLogin}
        >
          Sign in with UCSD Account
        </button>
        {isLocalSupabaseDev && <DevPasswordLogin />}
      </>
    );
  }

  return (
    <div>
      <button
        onClick={handleCheckin}
        disabled={status === 'loading'}
        className="py-4 flex w-full items-center justify-center bg-white text-center text-sm text-black hover:bg-neutral-200 disabled:opacity-50"
      >
        {status === 'loading' ? 'Checking in...' : 'Check in'}
      </button>
      {status === 'error' && (
        <p className="flex items-center justify-center pt-2">{errorMsg}</p>
      )}
    </div>
  );
}
