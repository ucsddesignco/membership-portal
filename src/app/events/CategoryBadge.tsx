import { badgeLabel } from '@/lib/events'

// Outlined GBM or Social label. Shows nothing for an event without one of those categories.
export default function CategoryBadge({ category }: { category: string | null }) {
  const label = badgeLabel(category)
  if (!label) return null

  return (
    <span className="flex h-[14px] items-center self-start border-[0.882px] border-white px-2 text-[8.815px] leading-[12.342px] text-white">
      {label}
    </span>
  )
}
