import type { ChartData } from '@/lib/adminStats';
import { capsStyle } from './styles';

// Fills the height it is given, so switching charts never resizes the page
export default function LineChart({ labels, series, percent }: ChartData) {
  const values = series.flatMap((s) => s.values).filter((v): v is number => v !== null);
  if (!values.length) {
    return <div className="flex h-full items-center justify-center" style={capsStyle}>no data yet</div>;
  }
  const max = percent ? 100 : Math.max(4, Math.ceil(Math.max(...values) / 4) * 4);
  const unit = percent ? '%' : '';
  const x = (i: number) => (labels.length > 1 ? (i / (labels.length - 1)) * 100 : 50);
  const y = (v: number) => 100 - (v / max) * 100;
  // Show at most about six dates, so they don't run into each other
  const every = Math.ceil(labels.length / 6);

  return (
    <div className="flex h-full gap-3" data-testid="chart">
      <div className="flex w-9 flex-col justify-between pb-8 text-right text-[11px] text-[#999]">
        <span>{max}{unit}</span><span>{max / 2}{unit}</span><span>0</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col px-5">
        <div className="relative flex-1 border-y border-b-[#333] border-t-[#222]">
          <div className="absolute inset-x-0 top-1/2 border-t border-[#222]" />
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
            {series.map((s) => (
              <polyline
                key={s.name}
                points={s.values.flatMap((v, i) => (v === null ? [] : [`${x(i)},${y(v)}`])).join(' ')}
                fill="none"
                stroke={s.color}
                strokeWidth={2}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
          {series.map((s) =>
            s.values.map((v, i) => {
              if (v === null) return null;
              const label = `${labels[i]}: ${v}${unit} ${s.name}`;
              return (
                <span
                  key={`${s.name}-${i}`}
                  role="img"
                  aria-label={label}
                  title={label}
                  className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#141414]"
                  style={{ left: `${x(i)}%`, top: `${y(v)}%`, background: s.color }}
                />
              );
            }),
          )}
        </div>
        <div className="relative h-8">
          {labels.map((label, i) =>
            i % every ? null : (
              <span key={i} className="absolute top-2 -translate-x-1/2 text-[11px] whitespace-nowrap text-[#999]" style={{ left: `${x(i)}%` }}>
                {label}
              </span>
            ),
          )}
        </div>
      </div>
    </div>
  );
}
