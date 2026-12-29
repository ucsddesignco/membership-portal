import type { SupabaseClient, User } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { loadCheckin } from './checkinLookup'

const user = { id: 'u1', email: 'a@test.dev', user_metadata: {} } as unknown as User
const failure = { message: 'network down' }
const row = { points_awarded: 100, bonus_points: 40, streak_count: 3 }

function fakeDb(saves: { error: unknown }[], lookup: { data: unknown; error: unknown }) {
  const upsert = vi.fn(async () => saves.shift() ?? { error: null })
  const maybeSingle = vi.fn(async () => lookup)
  const query = { upsert, select: () => query, eq: () => query, maybeSingle }
  return { db: { from: () => query } as unknown as SupabaseClient, upsert, maybeSingle }
}

describe('loadCheckin', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('stops when the profile cannot be saved, and saves again on retry', async () => {
    const { db, upsert, maybeSingle } = fakeDb([{ error: failure }], { data: null, error: null })

    expect(await loadCheckin(db, user, 'e1')).toMatchObject({ state: 'failed' })
    expect(maybeSingle).not.toHaveBeenCalled()

    expect(await loadCheckin(db, user, 'e1')).toEqual({ state: 'ready' })
    expect(upsert).toHaveBeenCalledTimes(2)
  })

  it('does not treat a failed lookup as not checked in', async () => {
    const { db } = fakeDb([], { data: null, error: failure })
    expect(await loadCheckin(db, user, 'e1')).toMatchObject({ state: 'failed' })
  })

  it('returns an earlier check-in', async () => {
    const { db } = fakeDb([], { data: row, error: null })
    expect(await loadCheckin(db, user, 'e1')).toEqual({ state: 'done', points: 100, bonus: 40, streak: 3 })
  })
})
