'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MOTION } from './motion';

const paths = {
  search: 'M10.5 10.5L14 14M12 7a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
  attendance: 'M2.5 8.5l3.5 3.5 7.5-8',
  lastActive: 'M8 4.5V8l2.5 1.5M14 8A6 6 0 1 1 2 8a6 6 0 0 1 12 0Z',
  event: 'M2.5 3.5h11v10h-11zM2.5 6.5h11M5.5 2v3M10.5 2v3',
  joined: 'M9 13.5c0-2.5-2-4-4-4s-4 1.5-4 4M7.5 5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM12.5 5.5v5M10 8h5',
  role: 'M8 1.5l5.5 2v4c0 3.5-2.5 6-5.5 7-3-1-5.5-3.5-5.5-7v-4z',
  close: 'M4 4l8 8M12 4l-8 8',
  down: 'M8 3v10M4 9l4 4 4-4',
  up: 'M8 13V3M4 7l4-4 4 4',
  both: 'M5 13V3M2.5 5.5L5 3l2.5 2.5M11 3v10M8.5 10.5L11 13l2.5-2.5',
};

export function Icon({ name, size = 14 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.2} aria-hidden className="shrink-0">
      <path d={paths[name]} />
    </svg>
  );
}

const box = (active: boolean) =>
  `flex items-center border bg-[#111] ${MOTION.colour} ${active ? 'border-[#f0f0f0] text-[#f0f0f0]' : 'border-[#2a2a2a] text-[#888] hover:border-[#555] focus-within:border-[#888]'}`;

// Both arrows on a column that can be sorted, and one once it is
export function SortArrow({ direction }: { direction: 'both' | 'up' | 'down' }) {
  return (
    <span className="relative size-[11px]">
      {(['both', 'up', 'down'] as const).map((d) => (
        <span key={d} className={`absolute inset-0 ${MOTION.arrow} ${d === direction ? 'opacity-100' : 'opacity-0'}`}>
          <Icon name={d} size={11} />
        </span>
      ))}
    </span>
  );
}

// A button that opens a menu of choices, and shows the one picked in place of its name
export function Filter({ icon, label, value, options, onChange }: {
  icon: keyof typeof paths;
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const current = options.find((o) => o.value === value)?.label ?? '';
  // The button is given its content's width, so that a change of text can be animated
  const content = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number>();
  useLayoutEffect(() => {
    const element = content.current!;
    const observer = new ResizeObserver(() => setWidth(element.offsetWidth + 2)); // 2 for the border
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  function choose(next: string) {
    onChange(next);
    setOpen(false);
    trigger.current?.focus();
  }

  return (
    <div
      ref={root}
      data-filter={label}
      className="md:relative"
      onKeyDown={(e) => { if (e.key === 'Escape' && open) choose(value); }}
      onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}
    >
      <div className={`overflow-hidden ${MOTION.value}`} style={{ width }}>
        <div className={box(!!value)}>
          <div ref={content} className="flex w-max items-center text-xs leading-4">
            <button
              ref={trigger}
              type="button"
              aria-label={current ? `${label}: ${current}` : label}
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
              className="flex cursor-pointer items-center gap-2 px-3 py-2.5 outline-none"
            >
              <Icon name={icon} />
              <span data-testid="chosen" className="block max-w-[200px] truncate">{current || label}</span>
            </button>
            {value && (
              <button type="button" aria-label={`clear ${label}`} onClick={() => choose('')} className="flex h-9 cursor-pointer items-center pr-3 text-[#888] hover:text-[#f0f0f0]">
                <Icon name="close" size={10} />
              </button>
            )}
          </div>
        </div>
      </div>
      <div className={`absolute top-full left-0 z-10 mt-1 max-h-72 w-max max-w-full min-w-44 origin-top-left overflow-y-auto border border-[#2a2a2a] bg-[#111] py-1 md:max-w-xs ${MOTION.menu} ${open ? 'visible translate-y-0 scale-100 opacity-100' : 'invisible -translate-y-1 scale-[0.97] opacity-0'}`}>
        <div className="px-3 py-1.5 text-[10px] tracking-[0.1em] text-[#666] uppercase">{label}</div>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            data-value={o.value}
            aria-pressed={o.value === value}
            onClick={() => choose(o.value === value ? '' : o.value)}
            className={`block w-full cursor-pointer px-3 py-1.5 text-left text-xs hover:bg-[#1a1a1a] ${o.value === value ? 'bg-[#1a1a1a] text-[#f0f0f0]' : 'text-[#999]'}`}
          >
            {o.label}
          </button>
        ))}
        {!options.length && <p className="px-3 py-1.5 text-xs text-[#666]">Nothing to choose yet.</p>}
      </div>
    </div>
  );
}

export function Search({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className={`${box(!!value)} gap-2 px-3 md:max-w-[420px]`}>
      <Icon name="search" />
      <input
        type="search"
        placeholder="search name or email..."
        aria-label="search members"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-transparent py-2.5 text-[13px] leading-4 text-[#f0f0f0] outline-none [color-scheme:dark]"
      />
    </label>
  );
}
