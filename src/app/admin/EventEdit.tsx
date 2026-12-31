'use client';

import { useRef, useState } from 'react';
import type { AdminData } from '@/lib/admin';
import EventFormFields from './EventFormFields';
import { adminFetch, messageOf } from './fetch';
import { dangerBtn, errorStyle, headingStyle, outlineBtn } from './styles';

export default function EventEdit({ event, reload, onClose, onDeleted }: {
  event: AdminData['events'][number];
  reload: () => Promise<unknown>;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  // The server refuses too: deleting would take away members' points
  const attended = event.attendees > 0;

  async function remove() {
    setDeleting(true);
    try {
      const done = await adminFetch(`/api/admin/events/${event.id}`, 'DELETE');
      if (!done) throw new Error('Please sign in again.');
      await reload();
      onDeleted();
    } catch (e) {
      setError(messageOf(e));
      setDeleting(false);
      dialog.current?.close();
    }
  }

  return (
    <div>
      <h1 style={{ ...headingStyle, marginBottom: 40 }}>edit event</h1>
      <EventFormFields event={event} onSaved={async () => { await reload(); onClose(); }} onCancel={onClose} />

      <div className="mt-16 border-t border-[#1f1f1f] pt-6">
        {error && <p role="alert" style={errorStyle}>{error}</p>}
        <button type="button" style={dangerBtn} onClick={() => { setError(''); dialog.current?.showModal(); }}>delete event</button>
      </div>

      <dialog
        ref={dialog}
        aria-labelledby="delete-title"
        className="m-auto w-[min(360px,calc(100vw-48px))] border border-[#2a2a2a] bg-[#181818] p-8 text-[#f0f0f0] backdrop:bg-black/75"
      >
        <h2 id="delete-title" className="mb-2 text-lg break-words">
          {attended ? `Can’t delete ${event.name}` : `Delete ${event.name}?`}
        </h2>
        <p className="mb-6 text-[13px] text-[#999]">
          {attended
            ? `${event.attendees} ${event.attendees === 1 ? 'person' : 'people'} checked in, so this event can’t be deleted.`
            : 'This can’t be undone.'}
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" style={outlineBtn} onClick={() => dialog.current?.close()}>{attended ? 'close' : 'cancel'}</button>
          {!attended && <button type="button" style={dangerBtn} disabled={deleting} onClick={remove}>yes, delete</button>}
        </div>
      </dialog>
    </div>
  );
}
