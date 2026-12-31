const STAR = 'M8 1l2.1 4.5 4.9.6-3.6 3.4.9 4.9L8 12l-4.3 2.4.9-4.9L1 6.1l4.9-.6z';

function Row({ fill }: { fill: string }) {
  return (
    <span className="flex w-[88px] gap-0.5">
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} width={16} height={16} viewBox="0 0 16 16" aria-hidden="true" className="shrink-0">
          <path d={STAR} fill={fill} stroke="#f0f0f0" />
        </svg>
      ))}
    </span>
  );
}

// Five hollow stars, filled to the average rating
export default function Stars({ rating }: { rating: number | null }) {
  const label = rating === null ? 'no rating yet' : `rated ${rating} out of 5`;
  // Each star is 16px with a 2px gap
  const width = rating === null ? 0 : Math.floor(rating) * 18 + (rating % 1) * 16;
  return (
    <span role="img" aria-label={label} title={label} className="relative inline-block h-4 w-[88px] shrink-0">
      <Row fill="none" />
      <span className="absolute top-0 left-0 overflow-hidden" style={{ width }}>
        <Row fill="#f0f0f0" />
      </span>
    </span>
  );
}
