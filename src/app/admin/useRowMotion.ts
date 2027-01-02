'use client';

import { useLayoutEffect, useRef } from 'react';
import { ROW_FADE, ROW_SLIDE } from './motion';

// Slides each row from where it was to where it is now, and fades in rows that are new.
// Put the returned ref on a positioned element whose children have a data-id.
export function useRowMotion(order: string) {
  const list = useRef<HTMLDivElement>(null);
  const before = useRef<Map<string, number> | null>(null);

  useLayoutEffect(() => {
    const rows = [...(list.current?.querySelectorAll<HTMLElement>('[data-id]') ?? [])];
    const now = new Map(rows.map((row) => [row.dataset.id!, row.offsetTop]));
    const previous = before.current;
    before.current = now;
    if (!previous || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const row of rows) {
      const was = previous.get(row.dataset.id!);
      if (was === undefined) row.animate([{ opacity: 0 }, { opacity: 1 }], ROW_FADE);
      else if (was !== row.offsetTop) row.animate([{ transform: `translateY(${was - row.offsetTop}px)` }, { transform: 'none' }], ROW_SLIDE);
    }
  }, [order]);

  return list;
}
