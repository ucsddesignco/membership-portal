// Every animation on the members list, one line each, so any of them can be tuned on its own.
// duration-* is milliseconds; cubic-bezier() is the easing curve.
export const MOTION = {
  // A filter menu fading, dropping and scaling in or out
  menu: 'transition-[opacity,translate,scale,visibility] duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
  // A filter button changing width when you pick or clear a choice
  value: 'transition-[width] duration-[300ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
  // "clear filters" fading in or out
  clear: 'transition-[opacity,visibility] duration-[200ms] ease-out motion-reduce:transition-none',
  // Colour changes on filter buttons and column titles
  colour: 'transition-colors duration-[150ms] ease-out motion-reduce:transition-none',
  // A column's arrows changing between both ways, up and down
  arrow: 'transition-opacity duration-[200ms] ease-out motion-reduce:transition-none',
};

// Member rows sliding to their new place after sorting or filtering, and new rows fading in.
// These run from script, so they are numbers rather than classes.
export const ROW_SLIDE = { duration: 300, easing: 'cubic-bezier(0.22,1,0.36,1)' };
export const ROW_FADE = { duration: 200, easing: 'ease-out' };
