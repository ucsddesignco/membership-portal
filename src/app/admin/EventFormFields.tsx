'use client';

import { useRef, useState } from 'react';
import {
  changedValues, otherTime, parseEventForm, toLocalInput, toSlug, trimSlug, type AdminData, type EventForm,
} from '@/lib/admin';
import { badgeLabel, EVENT_CATEGORIES } from '@/lib/events';
import { supabase } from '@/lib/supabaseClient';
import { messageOf } from './fetch';
import ImageField from './ImageField';
import { errorStyle, inputStyle, labelStyle, outlineBtn, solidBtn } from './styles';
import { prepareImage, uploadThumbnail } from './thumbnail';

const emptyForm: EventForm = {
  name: '', slug: '', points: '100', start: '', end: '',
  countsTowardStreak: false, description: '', category: '', thumbnailUrl: '', isPublic: false,
};

const formFor = (event: AdminData['events'][number]): EventForm => ({
  name: event.name,
  slug: event.slug,
  points: String(event.points),
  start: toLocalInput(event.active_start),
  end: toLocalInput(event.active_end),
  countsTowardStreak: event.counts_toward_streak,
  description: event.description ?? '',
  category: badgeLabel(event.category) ?? '',
  thumbnailUrl: event.thumbnail_url ?? '',
  isPublic: event.is_public,
});

// The new event and edit event form. Without an event, saving adds one.
export default function EventFormFields({ event, onSaved, onCancel }: {
  event?: AdminData['events'][number];
  onSaved: () => Promise<unknown>;
  onCancel: () => void;
}) {
  // As opened, to tell which fields were edited
  const [initial] = useState(() => (event ? formFor(event) : emptyForm));
  const [form, setForm] = useState(initial);
  // Hiding an event people attended would take it out of their history
  const mustStayPublic = Boolean(event && event.attendees > 0 && event.is_public);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  // A newly chosen graphic, and its link once uploaded, so a retry doesn't upload it twice
  const [image, setImage] = useState<{ blob: Blob; url?: string } | null>(null);
  const [reading, setReading] = useState(false);
  // Only the latest pick counts
  const picks = useRef(0);
  const publishDialog = useRef<HTMLDialogElement>(null);
  const setField = (change: Partial<EventForm>) => setForm((current) => ({ ...current, ...change }));

  // The time filled in for the admin, which keeps following the other one until they edit it
  const autoFilled = useRef<'start' | 'end' | null>(null);
  function setTime(field: 'start' | 'end', value: string) {
    const other = field === 'start' ? 'end' : 'start';
    if (autoFilled.current === field) autoFilled.current = null;
    // A date is reported while its year is still being typed, so filling only once would keep a wrong year
    if (form[other] && autoFilled.current !== other) return setField({ [field]: value });
    autoFilled.current = value ? other : null;
    setField({ [field]: value, [other]: otherTime(value, field) });
  }

  async function pickImage([file, ...others]: File[]) {
    if (others.length) return setError('Drop one image at a time.');
    const pick = ++picks.current;
    setError('');
    setReading(true);
    try {
      const blob = await prepareImage(file);
      if (pick === picks.current) setImage({ blob });
    } catch (e) {
      if (pick === picks.current) setError(messageOf(e));
    }
    if (pick === picks.current) setReading(false);
  }

  // Keeps the cursor where it was when the text is changed under it
  function setSlug(input: HTMLInputElement) {
    const cursor = toSlug(input.value.slice(0, input.selectionStart ?? input.value.length)).length;
    input.value = toSlug(input.value);
    input.setSelectionRange(cursor, cursor);
    setField({ slug: input.value });
  }

  // Adding and editing run as the signed-in admin, under the database's own admin rules
  async function save(confirmed = false) {
    const parsed = parseEventForm(form);
    if (!parsed.ok) return setError(parsed.error);
    setError('');
    // Members see it as soon as it's public, so ask first
    if (form.isPublic && !event?.is_public && !confirmed) return publishDialog.current?.showModal();
    setSaving(true);

    const { slug, ...values } = parsed.values;
    const changes = event ? changedValues(initial, form, parsed.values) : values;
    if (image) {
      let url = image.url;
      if (!url) {
        try {
          url = await uploadThumbnail(image.blob);
        } catch {
          setSaving(false);
          return setError('The image did not upload, so nothing was saved. Try again.');
        }
        setImage({ blob: image.blob, url });
      }
      changes.thumbnail_url = url;
    }
    if (event && !Object.keys(changes).length) {
      setSaving(false);
      await onSaved();
      return;
    }
    const events = supabase.from('events');
    // The link name is fixed after creation so printed QR codes keep working
    const { data: rows, error } = await (event
      ? events.update(changes).eq('id', event.id).select('id')
      : events.insert({ slug, ...changes }).select('id'));
    setSaving(false);

    if (error?.code === '23505') return setError('Another event already uses that link name.');
    if (error || !rows?.length) return setError(error?.message ?? 'The event was not saved.');
    await onSaved();
  }

  return (
    <>
      {error && <p role="alert" style={errorStyle}>{error}</p>}
      <form
        onSubmit={(e) => { e.preventDefault(); save(); }}
        className="grid grid-cols-1 gap-4 p-4 md:grid-cols-2 md:p-6"
        style={{ background: '#181818', border: '1px solid #2a2a2a' }}
      >
        <fieldset className="md:col-span-2 flex flex-wrap items-center gap-3">
          <legend className="sr-only">visibility</legend>
          <div className="flex border border-[#333]">
            {[false, true].map((isPublic) => (
              <label
                key={String(isPublic)}
                className={`cursor-pointer px-4 py-2 text-[11px] tracking-[0.1em] uppercase has-focus-visible:outline has-disabled:cursor-default has-disabled:opacity-30 ${form.isPublic === isPublic ? 'bg-[#f0f0f0] text-[#0f0f0f]' : 'text-[#999]'}`}
              >
                <input
                  type="radio"
                  name="visibility"
                  className="sr-only"
                  checked={form.isPublic === isPublic}
                  disabled={!isPublic && mustStayPublic}
                  onChange={() => setField({ isPublic })}
                />
                {isPublic ? 'public' : 'private'}
              </label>
            ))}
          </div>
          <span className="text-[11px] text-[#888]">
            {form.isPublic ? 'members can see it' : 'only admins can see it'}
          </span>
        </fieldset>
        <label style={labelStyle}>event name
          <input value={form.name} onChange={(e) => setField({ name: e.target.value })} style={inputStyle} />
        </label>
        <label style={labelStyle}>link name (/e/...)
          <input value={form.slug} disabled={Boolean(event)} onChange={(e) => setSlug(e.target)}
            onBlur={() => setField({ slug: trimSlug(form.slug) })} autoCapitalize="none" spellCheck={false} style={inputStyle} />
        </label>
        <label style={labelStyle}>starts
          <input type="datetime-local" value={form.start} onChange={(e) => setTime('start', e.target.value)} style={inputStyle} />
        </label>
        <label style={labelStyle}>ends
          <input type="datetime-local" value={form.end} onChange={(e) => setTime('end', e.target.value)} style={inputStyle} />
        </label>
        <label style={labelStyle}>points
          <input inputMode="numeric" value={form.points} onChange={(e) => setField({ points: e.target.value })} style={inputStyle} />
        </label>
        <label style={labelStyle}>category
          <select value={form.category} onChange={(e) => setField({ category: e.target.value })} style={inputStyle}>
            <option value="">choose a category</option>
            {EVENT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className="md:col-span-2" style={labelStyle}>description
          <textarea rows={3} value={form.description} onChange={(e) => setField({ description: e.target.value })} style={inputStyle} />
        </label>
        <ImageField
          url={form.thumbnailUrl}
          file={image?.blob ?? null}
          disabled={saving}
          status={reading ? 'reading image…' : saving && image && !image.url ? 'uploading…' : ''}
          onPick={pickImage}
          onRemove={() => { picks.current++; setReading(false); setImage(null); setField({ thumbnailUrl: '' }); }}
        />
        <label style={{ ...labelStyle, flexDirection: 'row', alignItems: 'center' }}>
          <input type="checkbox" checked={form.countsTowardStreak} onChange={(e) => setField({ countsTowardStreak: e.target.checked })} />
          counts toward streak
        </label>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="submit" style={solidBtn} disabled={saving || reading}>save</button>
          <button type="button" style={outlineBtn} disabled={saving} onClick={onCancel}>cancel</button>
        </div>
      </form>

      <dialog
        ref={publishDialog}
        aria-labelledby="publish-title"
        className="m-auto w-[min(360px,calc(100vw-48px))] border border-[#2a2a2a] bg-[#181818] p-8 text-[#f0f0f0] backdrop:bg-black/75"
      >
        <h2 id="publish-title" className="mb-2 text-lg break-words">Make {form.name.trim()} public?</h2>
        <p className="mb-6 text-[13px] text-[#999]">Members will be able to see it as soon as you confirm.</p>
        <div className="flex justify-end gap-2">
          <button type="button" style={outlineBtn} onClick={() => publishDialog.current?.close()}>cancel</button>
          <button type="button" style={solidBtn} onClick={() => { publishDialog.current?.close(); save(true); }}>yes, make public</button>
        </div>
      </dialog>
    </>
  );
}
