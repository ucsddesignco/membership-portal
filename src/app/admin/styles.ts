import type { CSSProperties } from 'react';

// Padding inside every boxed button on the admin page
export const BUTTON_PADDING = '10px 12px';

export const solidBtn: CSSProperties = {
  background: '#f0f0f0', border: '1px solid #f0f0f0', color: '#0f0f0f',
  padding: BUTTON_PADDING, lineHeight: '16px', fontSize: 12, letterSpacing: '0.06em',
  textTransform: 'uppercase', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 400,
};

export const outlineBtn: CSSProperties = {
  background: 'none', border: '1px solid #333', color: '#888',
  padding: BUTTON_PADDING, lineHeight: '16px', fontSize: 12, letterSpacing: '0.06em',
  textTransform: 'uppercase', cursor: 'pointer', fontFamily: 'inherit', fontWeight: 300,
};

export const dangerBtn: CSSProperties = { ...outlineBtn, color: '#e05a5a', borderColor: '#3a1a1a' };

export const inputStyle: CSSProperties = {
  background: '#111', border: 'none', borderBottom: '1px solid #333',
  color: '#f0f0f0', colorScheme: 'dark', padding: '8px 12px', fontSize: 13,
  outline: 'none', fontFamily: 'inherit', fontWeight: 300, width: '100%',
};

export const labelStyle: CSSProperties = {
  display: 'flex', flexDirection: 'column', gap: 6, fontSize: 11, color: '#888',
};

export const headingStyle: CSSProperties = { fontSize: 28, fontWeight: 300, letterSpacing: '-0.02em' };

export const capsStyle: CSSProperties = {
  fontSize: 11, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#999',
};

export const errorStyle: CSSProperties = { fontSize: 13, color: '#e05a5a', marginBottom: 24 };
