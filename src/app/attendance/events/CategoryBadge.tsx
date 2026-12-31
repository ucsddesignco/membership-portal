import { badgeLabel } from '@/lib/events'

// Outlined GBM or Social label. Shows nothing for an event without one of those categories.
// `dimmed` is required so every caller decides how the badge looks on a card the member didn't attend.
export default function CategoryBadge({ category, dimmed }: { category: string | null; dimmed: boolean }) {
  const label = badgeLabel(category)
  if (!label) return null

  return (
    <span
      className={`flex h-[14px] items-center self-start border-[0.882px] px-2 text-[8.815px] leading-[12.342px] ${dimmed ? 'border-white/70 text-white/70' : 'border-white text-white'}`}
    >
      {label}
    </span>
  )
}
