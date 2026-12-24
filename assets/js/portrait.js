// The portrait in the hero, traced with characters. The dark parts are filled
// with the source of this very file, which also scrolls by in the sunglasses.

import { animate, motion } from './motion.js';
import { Screen, trace } from './screen.js';

// Where things are in assets/img/portrait.jpg, in its own pixels.
const CROP = { left: 204, top: 0, right: 564, bottom: 424 };
const LENSES = [{ x: 318, y: 172, rx: 31, ry: 25 }, { x: 392, y: 167, rx: 40, ry: 27 }];

const ON_PAPER = 0, ON_INK = 1, IN_THE_DARK = 2, IN_THE_LENS = 3, TOUCHED = 4;
const NOISE = '01<>/\\|=+*#%$&{}[]';
const REVEAL = 1.1; // seconds from the first row to the last

const anyChar = () => NOISE.charCodeAt(Math.floor(Math.random() * NOISE.length));

export function portrait(canvas, image, colours) {
  const { ink, paper, accent, shade } = colours;
  const screen = new Screen(canvas, {
    size: canvas.clientWidth < 600 ? 7 : 10,
    line: 1.12,
    weight: 700,
    styles: [[ink, paper], [paper, ink], [shade, ink], [accent, ink], [ink, accent]],
  });
  const source = portrait.toString().replace(/\s+/g, ' ');
  let traced, looks, heat, delay, inLens;
  let clock = 0;
  let glitch = { until: 0, next: 4, row: 0, height: 0, by: 0 };

  function lay() {
    const { cols, rows, cellWidth, cellHeight } = screen;
    const width = cols * cellWidth;
    const height = rows * cellHeight;
    const scale = Math.max(height / (CROP.bottom - CROP.top), width / (CROP.right - CROP.left));
    // The picture hangs from the top right corner.
    const toSource = (x, y) => ({ x: CROP.right - (width - x) / scale, y: CROP.top + y / scale });

    traced = trace(screen, (context, w, h) => {
      const from = toSource(0, 0);
      context.filter = 'contrast(1.35)';
      context.drawImage(image, from.x, from.y, width / scale, height / scale, 0, 0, w, h);
    });

    const cells = cols * rows;
    looks = new Uint8Array(cells);
    heat = new Float32Array(cells);
    delay = new Float32Array(cells);
    inLens = new Uint8Array(cells);
    for (let cell = 0; cell < cells; cell++) {
      const col = cell % cols;
      const row = Math.floor(cell / cols);
      const at = toSource((col + 0.5) * cellWidth, (row + 0.5) * cellHeight);
      const dark = traced.darkness[cell];
      looks[cell] = traced.reversed[cell] ? ON_INK : ON_PAPER;
      if (dark > 0.93) {
        looks[cell] = IN_THE_DARK;
        traced.codes[cell] = source.charCodeAt(cell % source.length);
      }
      if (dark > 0.86 && LENSES.some(({ x, y, rx, ry }) => ((at.x - x) / rx) ** 4 + ((at.y - y) / ry) ** 4 < 1)) {
        inLens[cell] = 1;
      }
      // The left and bottom edges crumble into the page.
      const edge = Math.min(col / (cols * 0.2), (rows - 1 - row) / (rows * 0.16));
      if (Math.random() > edge * 1.15) {
        looks[cell] = ON_PAPER;
        traced.codes[cell] = Math.random() < edge * 0.5 ? anyChar() : 32;
        inLens[cell] = 0;
      }
      delay[cell] = (row / rows) * REVEAL + Math.random() * 0.35;
    }
  }

  function draw() {
    const { cols, rows, chars, looks: shown } = screen;
    const scroll = Math.floor(clock * 5);
    const glitching = clock < glitch.until;
    for (let cell = 0; cell < chars.length; cell++) {
      const row = Math.floor(cell / cols);
      const age = clock - delay[cell];
      let from = cell;
      if (glitching && row >= glitch.row && row < glitch.row + glitch.height) {
        from = row * cols + (((cell % cols) + glitch.by + cols) % cols);
      }
      if (age < 0) {
        chars[cell] = 32;
        shown[cell] = ON_PAPER;
      } else if (age < 0.14 && (looks[cell] || traced.codes[cell] !== 32)) {
        chars[cell] = anyChar();
        shown[cell] = TOUCHED;
      } else if (heat[cell] > 0.15) {
        if (Math.random() < 0.35) chars[cell] = anyChar();
        shown[cell] = heat[cell] > 0.6 ? TOUCHED : IN_THE_LENS;
      } else if (inLens[from]) {
        const line = row + scroll;
        const length = 6 + ((line * 7919) % 17);
        const col = from % cols;
        chars[cell] = (col + line * 3) % 23 < length ? source.charCodeAt((line * 41 + col) % source.length) : 32;
        shown[cell] = IN_THE_LENS;
      } else {
        chars[cell] = traced.codes[from];
        shown[cell] = looks[from];
      }
    }
    screen.flush();
  }

  function step(seconds) {
    clock += seconds;
    for (let cell = 0; cell < heat.length; cell++) if (heat[cell] > 0) heat[cell] -= seconds * 1.6;
    if (clock > glitch.next) {
      glitch = {
        until: clock + 0.12,
        next: clock + 2.5 + Math.random() * 4,
        row: Math.floor(Math.random() * screen.rows),
        height: 2 + Math.floor(Math.random() * 5),
        by: Math.round((Math.random() - 0.5) * 14),
      };
    }
    draw();
  }

  function touch(event) {
    if (motion.paused) return;
    const at = screen.locate(event);
    const reach = 5;
    for (let y = Math.floor(at.y - reach); y <= at.y + reach; y++) {
      for (let x = Math.floor(at.x - reach * 1.8); x <= at.x + reach * 1.8; x++) {
        if (x < 0 || y < 0 || x >= screen.cols || y >= screen.rows) continue;
        const distance = Math.hypot((x - at.x) / 1.8, y - at.y) / reach;
        const cell = y * screen.cols + x;
        if (distance < 1 && Math.random() > distance) heat[cell] = Math.max(heat[cell], 1.1 - distance * 0.7);
      }
    }
  }

  function still() {
    clock = Math.max(clock, REVEAL + 1);
    draw();
  }

  lay();
  canvas.addEventListener('pointermove', touch);
  new ResizeObserver(() => {
    if (!screen.resize()) return;
    lay();
    if (motion.paused) still();
  }).observe(canvas);
  animate(canvas, 24, step);
  if (motion.paused) still();
}
