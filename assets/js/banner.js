// The greeting in the contact section, in the three languages of the page's
// author. Each word is written with itself, and a wave goes through it.

import { BRIGHT, DIM, HOT, MID, styles } from './looks.js';
import { animate, motion } from './motion.js';
import { FAMILY, Screen, trace } from './screen.js';

const WORDS = ['hola', 'hello', 'salut'];
const STAY = 5; // seconds each word is up

export function banner(canvas) {
  const screen = new Screen(canvas, { size: canvas.clientWidth < 600 ? 8 : 12, line: 1.15, weight: 700, styles: styles() });
  let words;
  let clock = 0;
  let pointer = null;

  function lay() {
    words = WORDS.map((word) => ({
      word,
      ...trace(screen, (context, width, height) => {
        // Samples are not square, so the letters are drawn stretched back.
        const wide = (screen.cols * screen.cellWidth) / width;
        const tall = (screen.rows * screen.cellHeight) / height;
        const size = Math.min((height * tall) / 1.02, (width * wide) / (word.length * 0.6 + 0.3));
        context.scale(1 / wide, 1 / tall);
        context.font = `800 ${size}px ${FAMILY}`;
        context.textBaseline = 'alphabetic';
        // In line with the text of the section. The canvas sticks out as much
        // as its negative margin, and letters have some air on their left.
        const left = -parseFloat(getComputedStyle(canvas).marginLeft) * screen.ratio - size * 0.06;
        context.fillText(word, left, (height * tall + size * 0.73) / 2);
      }),
    }));
  }

  function draw() {
    const { cols, rows, chars, looks } = screen;
    const turn = clock / STAY;
    const now = words[Math.floor(turn) % words.length];
    const before = words[(Math.floor(turn) + words.length - 1) % words.length];
    const change = Math.min(((turn % 1) * STAY) / 0.9, 1);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const cell = y * cols + x;
        // The new word comes in from the left.
        const shown = x / cols < change * 1.2 - 0.1 || turn < 1 ? now : before;
        const sway = Math.round(Math.sin(x * 0.045 + clock * 1.7) * 1.1);
        const from = Math.min(Math.max(y + sway, 0), rows - 1) * cols + x;
        const dark = shown.darkness[from];
        let glow = Math.sin(x * 0.06 - clock * 1.3) + Math.sin(y * 0.3 + x * 0.025 + clock) + Math.sin((x - y * 2) * 0.03 + clock * 0.6);
        if (pointer) glow += 3.4 * Math.max(0, 1 - Math.hypot((x - pointer.x) / 2, y - pointer.y) / 9);
        chars[cell] = 32;
        looks[cell] = 0;
        if (dark > 0.55) {
          chars[cell] = shown.word.charCodeAt((x + y * 3) % shown.word.length);
          looks[cell] = glow > 1.5 ? HOT : glow > 0.1 ? BRIGHT : glow > -1.3 ? MID : DIM;
        } else if (dark > 0.06 && !shown.reversed[from]) {
          chars[cell] = shown.codes[from];
          looks[cell] = glow > 1.5 ? HOT : MID;
        }
      }
    }
    screen.flush();
  }

  lay();
  canvas.addEventListener('pointermove', (event) => { pointer = screen.locate(event); });
  canvas.addEventListener('pointerleave', () => { pointer = null; });
  new ResizeObserver(() => {
    if (!screen.resize()) return;
    lay();
    if (motion.paused) draw();
  }).observe(canvas);
  animate(canvas, 20, (seconds) => {
    clock += seconds;
    draw();
  });
  if (motion.paused) draw();
}
