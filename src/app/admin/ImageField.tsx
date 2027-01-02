'use client';

import { useEffect, useRef } from 'react';
import { IMAGE_TYPES } from './thumbnail';
import { capsStyle, outlineBtn } from './styles';

// The event graphic: a preview, and buttons to choose or remove it. Nothing is uploaded until the event is saved.
export default function ImageField({ url, file, disabled, status, onPick, onRemove }: {
  // The graphic the event has now
  url: string;
  // A newly chosen one, shown in its place
  file: Blob | null;
  disabled: boolean;
  status: string;
  onPick: (file: File) => void;
  onRemove: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const preview = useRef<HTMLImageElement>(null);
  const shown = Boolean(file || url);

  useEffect(() => {
    const image = preview.current;
    if (!image) return;
    if (!file) {
      image.src = url;
      return;
    }
    const local = URL.createObjectURL(file);
    image.src = local;
    return () => URL.revokeObjectURL(local);
  }, [file, url]);

  return (
    <div className="md:col-span-2 flex flex-col items-start gap-2">
      <span className="text-[11px] text-[#888]">event graphic (png, jpg or webp)</span>
      {/* The same shape the Events page crops it to */}
      {shown && (
        // eslint-disable-next-line @next/next/no-img-element
        <img ref={preview} alt="event graphic preview" className="h-[163px] w-[131px] border border-[#333] object-cover" />
      )}
      <input
        ref={input}
        type="file"
        accept={IMAGE_TYPES.join()}
        aria-label="event graphic"
        hidden
        onChange={(e) => {
          const picked = e.target.files?.[0];
          // So picking the same file again is noticed
          e.target.value = '';
          if (picked) onPick(picked);
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" style={outlineBtn} disabled={disabled} onClick={() => input.current?.click()}>
          {shown ? 'replace image' : 'choose image'}
        </button>
        {shown && <button type="button" style={outlineBtn} disabled={disabled} onClick={onRemove}>remove</button>}
        <span role="status" style={capsStyle}>{status}</span>
      </div>
    </div>
  );
}
