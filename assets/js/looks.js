// The styles of the dark screens, in the order styles() returns them. Colours
// come from tokens.css, so the screens follow the palette.

export const BRIGHT = 0, MID = 1, DIM = 2, HOT = 3, ON_HOT = 4, FAINT = 5;

export function colour(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
}

export function styles() {
  const ink = colour('ink');
  const accent = colour('accent');
  return [
    [colour('paper'), ink],
    [colour('screen-mid'), ink],
    [colour('screen-dim'), ink],
    [accent, ink],
    [ink, accent],
    [colour('screen-faint'), ink],
  ];
}
