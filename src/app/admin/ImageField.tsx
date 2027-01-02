'use client';

import { useEffect, useRef, useState } from 'react';
import { IMAGE_TYPES } from './thumbnail';
import { capsStyle, outlineBtn } from './styles';

// The event graphic: a drop area with a preview, and buttons to choose or remove it. Nothing is uploaded until the event is saved.
export default function ImageField({ url, file, disabled, status, onPick, onRemove }: {
  // The graphic the event has now
  url: string;
  // A newly chosen one, shown in its place
  file: Blob | null;
  disabled: boolean;
  status: string;
  onPick: (files: File[]) => void;
  onRemove: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const preview = useRef<HTMLImageElement>(null);
  const shown = Boolean(file || url);
  const [over, setOver] = useState(false);

  // A file dropped beside the area would otherwise open in the browser, losing what was typed.
  // This also runs for drops on the area, which takes them first.
  useEffect(() => {
    const block = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return;
      // Already allowed by the area itself
      if (!e.defaultPrevented) e.dataTransfer.dropEffect = 'none';
      e.preventDefault();
    };
    window.addEventListener('dragover', block);
    window.addEventListener('drop', block);
    return () => {
      window.removeEventListener('dragover', block);
      window.removeEventListener('drop', block);
    };
  }, []);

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
    <div
      data-testid="image-drop"
      className={`md:col-span-2 flex flex-col items-start gap-2 border border-dashed p-3 ${over ? 'border-[#f0f0f0] bg-[#242424]' : 'border-[#333]'}`}
      onDragOver={(e) => {
        if (disabled || !e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        setOver(true);
      }}
      onDragLeave={(e) => {
        // Moving between things inside the area is not leaving it
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
      }}
      onDrop={(e) => {
        setOver(false);
        if (disabled || !e.dataTransfer.files.length) return;
        e.preventDefault();
        onPick([...e.dataTransfer.files]);
      }}
    >
      <span className="text-[11px] text-[#888]">event graphic (drop a png, jpg or webp here, or choose one)</span>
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
          const picked = [...(e.target.files ?? [])];
          // So picking the same file again is noticed
          e.target.value = '';
          if (picked.length) onPick(picked);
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
