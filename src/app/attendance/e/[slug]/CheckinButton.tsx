'use client';

import type { User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabaseClient';
import { useEffect, useState } from 'react';
import ThanksForAttending from './ThanksForAttending';
import DevPasswordLogin, { isLocalSupabaseDev } from './DevPasswordLogin';
import { multiplierFor } from '@/lib/streak';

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

  useEffect(() => {
    async function init() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      setUser(user);

      if (user) {
        // Check for a real, existing checkin — not just leftover client state
        await supabase.from('profiles').upsert({
          id: user.id,
          email: user.email,
          full_name: user.user_metadata.full_name ?? user.email,
        });

        const { data: existing } = await supabase
          .from('checkins')
          .select('points_awarded, bonus_points, streak_count')
          .eq('user_id', user.id)
          .eq('event_id', eventId)
          .maybeSingle();

        if (existing) {
          setAwardedPoints(existing.points_awarded);
          setBonusPoints(existing.bonus_points);
          setStreakCount(existing.streak_count);
          setStatus('done');
        }
      }

      setCheckingAuth(false);
    }

    init();
  }, [eventId]);

  async function handleGoogleLogin() {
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
      } = await supabase.auth.getSession();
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
