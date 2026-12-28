'use client'

import { useEffect, useRef, type RefObject } from 'react'
import { DOT_PX, DOT_STEP_PX, highlightBox } from '@/lib/pageIndicator'

// How long the dots linger after a swipe lands
const HIDE_AFTER_MS = 800

// Dots that pop up while the track is moving. Updates the DOM directly, so dragging never re-renders React.
export default function PageIndicator({
  trackRef,
  count,
}: {
  trackRef: RefObject<HTMLDivElement | null>
  count: number
}) {
  const pillRef = useRef<HTMLDivElement>(null)
  const highlightRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const track = trackRef.current
    const pill = pillRef.current
    const highlight = highlightRef.current
    if (!track || !pill || !highlight) return
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const progress = () => (track.clientWidth ? track.scrollLeft / track.clientWidth : 0)
    let last = progress()
    let timer: number | undefined

    function place(value: number) {
      const { left, width } = highlightBox(value, count, reduceMotion.matches)
      highlight!.style.transform = `translateX(${left}px)`
      highlight!.style.width = `${width}px`
    }

    function onScroll() {
      const value = progress()
      // Opening straight onto a page, or resizing, isn't a swipe
      if (Math.abs(value - last) < 0.001) return
      last = value
      place(value)
      pill!.setAttribute('data-show', '')
      window.clearTimeout(timer)
      // Stays up while a finger is holding the track between pages
      if (Math.abs(value - Math.round(value)) < 0.01) {
        timer = window.setTimeout(() => pill!.removeAttribute('data-show'), HIDE_AFTER_MS)
      }
    }

    place(last)
    track.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      track.removeEventListener('scroll', onScroll)
      window.clearTimeout(timer)
    }
  }, [trackRef, count])

  return (
    <div
      aria-hidden="true"
      data-testid="page-indicator"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(24px+env(safe-area-inset-bottom))] z-40 flex justify-center"
    >
      {/* The overshooting curve makes it spring up into place */}
      <div
        ref={pillRef}
        className="translate-y-3 scale-50 rounded-full border border-white/30 bg-black/80 px-3 py-2 opacity-0 transition-[opacity,translate,scale] duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] data-show:translate-y-0 data-show:scale-100 data-show:opacity-100 motion-reduce:translate-y-0 motion-reduce:scale-100 motion-reduce:ease-linear"
      >
        <div className="relative flex" style={{ gap: DOT_STEP_PX - DOT_PX }}>
          {Array.from({ length: count }, (_, i) => (
            <span key={i} className="block rounded-full bg-white/35" style={{ width: DOT_PX, height: DOT_PX }} />
          ))}
          <span
            ref={highlightRef}
            className="absolute top-0 left-0 block rounded-full bg-white"
            style={{ width: DOT_PX, height: DOT_PX }}
          />
        </div>
      </div>
    </div>
  )
}
