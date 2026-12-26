// Small icons inlined as SVG: no extra requests, and they follow the text colour.
// Path data is copied from the Figma exports.

type IconProps = { className?: string }

// Points left
export function BackIcon({ className }: IconProps) {
  return (
    <svg width={14} height={14} viewBox="0 0 14 14" fill="none" aria-hidden className={className}>
      <path d="M11.5 10L7 4L2.5 10" stroke="currentColor" transform="rotate(-90 7 7)" />
    </svg>
  )
}

export function CheckIcon({ className }: IconProps) {
  return (
    <svg width={11.618} height={9.60559} viewBox="0 0 11.618 9.60559" fill="none" aria-hidden className={className}>
      <path d="M0.542116 4.48053L4.36622 8.48053L11.0421 0.48053" stroke="currentColor" strokeWidth={1.5} />
    </svg>
  )
}

// Points left; rotate at the call site
export function ChevronIcon({ className }: IconProps) {
  return (
    <svg width={7.07781} height={11.7372} viewBox="0 0 7.07781 11.7372" fill="none" aria-hidden className={className}>
      <path d="M6.73995 0.368577L0.739946 5.86858L6.73995 11.3686" stroke="currentColor" />
    </svg>
  )
}

export function CalendarPlusIcon({ className }: IconProps) {
  return (
    <svg width={16} height={16} viewBox="0 0 16 16" fill="none" aria-hidden className={className}>
      <path d="M2 3.5H14V14H2V3.5ZM2 6.5H14M5 1.5V5M11 1.5V5M8 8.25V12.25M6 10.25H10" stroke="currentColor" />
    </svg>
  )
}
