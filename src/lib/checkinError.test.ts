import { describe, expect, it } from 'vitest';
import { checkinErrorMessage } from './checkinError';

describe('checkinErrorMessage', () => {
  it('explains a repeat check-in', () => {
    expect(checkinErrorMessage({ code: '23505', message: 'raw' })).toBe(
      "You've already checked into this event.",
    );
  });

  it('explains a rejected account', () => {
    expect(checkinErrorMessage({ code: '42501', message: 'raw' })).toBe(
      'Check-in requires a @ucsd.edu account.',
    );
  });

  it('passes other errors through', () => {
    expect(checkinErrorMessage({ message: 'Failed to fetch' })).toBe(
      'Failed to fetch',
    );
  });
});
