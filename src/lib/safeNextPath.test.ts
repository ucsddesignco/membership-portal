import { describe, expect, it } from 'vitest'
import { safeNextPath } from './safeNextPath'

const DEFAULT = '/attendance/dashboard'
const SITE = 'https://portal.example'

/** Reads `next` the way the callback route does, so percent-encoding is decoded once. */
const fromQuery = (query: string) => new URL(`${SITE}/auth/callback?${query}`).searchParams.get('next')

describe('safeNextPath', () => {
  it.each(['/attendance/dashboard', '/attendance/e/streak-test', '/attendance/events?tab=past&x=1', '/attendance/events#top'])(
    'keeps %j',
    (next) => expect(safeNextPath(next)).toBe(next),
  )

  it.each([
    null,
    '',
    '@evil.example',
    '.evil.example',
    'evil.example',
    '//evil.example',
    '///evil.example',
    '/\\evil.example',
    '\\\\evil.example',
    'https://evil.example/path',
    'javascript:alert(1)',
    '/\t/evil.example',
    '/\n/evil.example',
    '/\r\n/evil.example',
    '\t//evil.example',
    ' //evil.example',
    '/.//evil.example',
    '/..//evil.example',
    '/%2e%2e//evil.example',
  ])('replaces %j with the default', (next) => expect(safeNextPath(next)).toBe(DEFAULT))

  it.each([
    '',
    'next=',
    'next=%40evil.example',
    'next=%2F%2Fevil.example',
    'next=%2F%5Cevil.example',
    'next=%2F%09%2Fevil.example',
    'next=%2F%0A%2Fevil.example',
    'next=https%3A%2F%2Fevil.example',
  ])('replaces encoded query %j with the default', (query) => {
    expect(safeNextPath(fromQuery(query))).toBe(DEFAULT)
  })

  // Still encoded after one decode, so it is an ordinary path on this site
  it.each(['next=%252F%252Fevil.example', 'next=/%252F%252Fevil.example', 'next=/%255Cevil.example'])(
    'stays on this site for double-encoded %j',
    (query) => {
      expect(new URL(`${SITE}${safeNextPath(fromQuery(query))}`).origin).toBe(SITE)
    },
  )
})
