'use client'

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { totalPoints as sumPoints } from '@/lib/events'
import { pendingReward, rewardStartX, setPendingReward } from '@/lib/feedbackReward'
import { supabase } from '@/lib/supabaseClient'
import type { PortalPanelProps } from '../(portal)/portalPages'
import Footer from '../Footer'

// Keep in step with the reward-yank animation in globals.css
const COUNT_DELAY_MS = 1450

export default function DashboardPanel({ user, active }: PortalPanelProps) {
  const [fullName, setFullName] = useState('')
  const [totalPoints, setTotalPoints] = useState<number | null>(null)
  const [eventsAttended, setEventsAttended] = useState(0)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [displayedPoints, setDisplayedPoints] = useState(0)
  // Points just earned from feedback: the count-up starts from the old total instead of 0
  const [reward] = useState(pendingReward)
  useEffect(() => setPendingReward(0), [])
  // The count-up waits for the first time this page is on screen, and plays once per load
  const [seen, setSeen] = useState(active)
  if (active && !seen) setSeen(true)
  // How far right of centre the reward tag starts, measured from the number it sits beside
  const numberRef = useRef<HTMLSpanElement>(null)
  const [rewardX, setRewardX] = useState<number | null>(null)
  const [rewardDone, setRewardDone] = useState(false)
  const rewardPlaying = reward > 0 && rewardX !== null && !rewardDone

  // Runs before paint, so the tag is never drawn without its position
  useLayoutEffect(() => {
    if (!reward || loading || !seen || !numberRef.current) return
    setRewardX(rewardStartX(numberRef.current.getBoundingClientRect().width, window.innerWidth))
  }, [reward, loading, seen])

  useEffect(() => {
    if (!user) return
    const signedInUser = user

    async function init() {
      const firstName =
        signedInUser.user_metadata.given_name ??
        signedInUser.user_metadata.full_name?.split(' ')[0] ??
        signedInUser.email

      setFullName(firstName)

      // eslint-disable-next-line local/no-unchecked-supabase-error -- best effort: the totals don't need it, and check-in saves it again
      await supabase.from('profiles').upsert({
        id: signedInUser.id,
        email: signedInUser.email,
        full_name: signedInUser.user_metadata.full_name ?? signedInUser.email,
      })

      const [checkins, feedback] = await Promise.all([
        supabase
          .from('checkins')
          .select('points_awarded, bonus_points')
          .eq('user_id', signedInUser.id),
        supabase.from('feedback_sends').select('points_awarded').eq('user_id', signedInUser.id),
      ])

      // A partial total would look real, so show none
      if (checkins.error || feedback.error) {
        setFailed(true)
        return
      }

      const total = sumPoints(checkins.data, feedback.data)
      setTotalPoints(total)
      if (reward) setDisplayedPoints(total - reward)
      setEventsAttended(checkins.data.length)
      setLoading(false)
    }

    init()
  }, [user, reward])

  // Same ease-out count-up as ThanksForAttending
  useEffect(() => {
    if (totalPoints === null || !seen) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    // A reward counts up in a quick burst, as if the +20 knocked it up
    const duration = reduceMotion ? 0 : reward ? 300 : 1200
    const from = reward ? totalPoints - reward : 0
    // Holds on the old total until the reward tag reaches the number
    const start = performance.now() + (reward ? COUNT_DELAY_MS : 0)
    let raf = 0
    const tick = (now: number) => {
      const t = duration ? Math.min(Math.max((now - start) / duration, 0), 1) : 1
      setDisplayedPoints(Math.round(from + (1 - (1 - t) ** 3) * (totalPoints - from)))
      if (t < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [totalPoints, seen, reward])

  if (failed) {
    return (
      <div className="flex min-h-full items-center justify-center px-8 text-center">
        <p role="alert" className="text-xs">Couldn&apos;t load your points. Please refresh to try again.</p>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex min-h-full items-center justify-center">
        <p className="text-xs">Loading...</p>
      </div>
    )
  }

  // The greeting lines up with the top of the Events list. The totals are centred in the space
  // above the footer, but sit no more than 108px below the greeting. The 584px minimum keeps the
  // footer below the lower cursor. Other spacing is from the 852px Figma frame.
  return (
    <div className="relative mx-auto flex min-h-[max(100%,584px)] w-full max-w-[390px] flex-col items-center pb-[80px] font-nb">
      {/* Decorative cursors at fixed Figma spots: a set distance from the top of the page and from
          its centre line, so screen size and name length don't move them */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/cursor.svg"
        alt=""
        aria-hidden="true"
        width={36.565}
        height={36.3996}
        className={`pointer-events-none absolute top-[147px] left-[calc(50%+96px)] transition-opacity duration-300 ${rewardPlaying ? 'opacity-0' : ''}`}
      />
      {/* Figma's rotated variant is this one mirrored */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/cursor.svg"
        alt=""
        aria-hidden="true"
        width={36.565}
        height={36.3996}
        className="pointer-events-none absolute top-[419px] left-[calc(50%-146px)] -scale-x-100"
      />

      {/* Puts the tops of the capitals on the Events list's top border, 32px down. This font draws
          them 5.6px below the top of the line. */}
      <h1 className="mt-[26.4px] w-[266px] text-center font-plak text-[32px] font-bold leading-[1.2]">
        Hello {fullName}!
      </h1>

      {/* Equal spacers centre the totals. Once the top one hits its cap, the bottom one takes the rest. */}
      <div className="max-h-[108px] min-h-4 flex-1" />

      <section className="flex w-[266px] flex-col gap-[72px] text-center">
        <div className="flex flex-col">
          <p className="text-[16px] leading-none">You have:</p>
          <div className="flex flex-col gap-[9px]">
            <div className="relative">
              <p className="font-plak text-[65px] font-bold leading-[1.2]">
                <span ref={numberRef}>{displayedPoints}</span>
              </p>
              {/* The points just earned. Starts beside the number so it crosses no labels, then flies in. */}
              {rewardX !== null && (
                <p
                  role="status"
                  style={{ '--reward-x': `${rewardX}px` } as CSSProperties}
                  onAnimationEnd={() => setRewardDone(true)}
                  className="pointer-events-none absolute top-1/2 left-1/2 translate-x-[calc(-50%+var(--reward-x))] -translate-y-1/2 font-plak text-[22px] leading-none font-bold whitespace-nowrap max-[360px]:text-[18px] animate-reward-yank motion-reduce:animate-reward-fade"
                >
                  +{reward}pts
                </p>
              )}
            </div>
            <p className="text-[16px] leading-none">points total</p>
          </div>
        </div>

        <div className="flex flex-col">
          <p className="text-[16px] leading-none">You&apos;ve attended:</p>
          <div className="flex flex-col gap-[9px]">
            <p className="font-plak text-[65px] font-bold leading-[1.2]">{eventsAttended}</p>
            <p className="text-[16px] leading-none">events total</p>
          </div>
        </div>
      </section>

      <div className="min-h-4 flex-1" />

      <Footer>Exchange points for merchandise in the future!</Footer>
    </div>
  )
}
