'use client';

import { useEffect, useState } from 'react';
import { MOTION } from './motion';

// How long the tick shows after copying
const COPIED_MS = 1500;

// An icon button that copies an event's check-in address
export default function CopyLink({ slug, isPublic }: { slug: string; isPublic: boolean }) {
  const [result, setResult] = useState<'copied' | 'failed' | null>(null);

  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => setResult(null), COPIED_MS);
    return () => clearTimeout(timer);
  }, [result]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/e/${slug}`);
      setResult('copied');
    } catch {
      setResult('failed');
    }
  }

  // No box around the button. Its 44px tap area is pulled in with margins, so the line doesn't grow.
  const icon = `absolute inset-0 m-auto ${MOTION.arrow}`;

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={copy}
        aria-label="copy check-in link"
        title={isPublic ? 'copy check-in link' : 'copy check-in link (works once the event is public)'}
        className={`relative -mx-2.5 -my-3 size-11 shrink-0 cursor-pointer text-[#888] hover:text-[#f0f0f0] ${MOTION.colour}`}
      >
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.25" className={`${icon} ${result === 'copied' ? 'opacity-0' : ''}`}>
          <rect x="4.5" y="4.5" width="8" height="8" />
          <path d="M9.5 1.5h-8v8" />
        </svg>
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" className={`${icon} ${result === 'copied' ? '' : 'opacity-0'}`}>
          <path d="M2 7.5l3.5 3.5L12 3.5" />
        </svg>
      </button>
      <span role="status" className={result === 'failed' ? 'text-[#e05a5a]' : 'sr-only'}>
        {result === 'copied' ? 'link copied' : result === 'failed' ? "couldn't copy" : ''}
      </span>
    </span>
  );
}
