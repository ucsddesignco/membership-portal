export const ALLOWED_DOMAIN_MESSAGE = 'Check-in requires a @ucsd.edu account.';

export function checkinErrorMessage(error: {
  code?: string;
  message: string;
}): string {
  if (error.code === '23505') return "You've already checked into this event.";
  // Row-level security rejected the insert
  if (error.code === '42501') return ALLOWED_DOMAIN_MESSAGE;
  return error.message;
}
