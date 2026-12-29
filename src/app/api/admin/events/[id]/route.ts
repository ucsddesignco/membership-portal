import { asAdmin, fail } from '@/lib/adminRequest';

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  return asAdmin(request, async (db) => {
    const { data, error } = await db.from('events').delete().eq('id', id).select('id');
    // 23503: check-ins still point at this event, so deleting it would lose points
    if (error?.code === '23503') return fail(409, 'This event has check-ins, so it cannot be deleted.');
    // 22P02: the id is not a UUID
    if (error && error.code !== '22P02') throw error;
    if (!data?.length) return fail(404, 'Event no longer exists.');
    return Response.json({ ok: true });
  });
}
