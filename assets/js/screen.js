// A terminal screen on a canvas: a grid of cells, each with one character and
// one style. Whoever draws fills the whole grid on every frame, and flush()
// paints only the cells that changed since the last one.
//
// The font on the site has latin characters only. Lines, blocks and braille
// dots are drawn here as shapes, which is also what real terminals do, so they
// join up from cell to cell.

const SPACE = 32;
const BRAILLE = 0x2800;
const DOTS = [[0x01, 0x08], [0x02, 0x10], [0x04, 0x20], [0x40, 0x80]];
// Which arms leave the middle of the cell: up 8, right 4, down 2, left 1.
const LINES = { '─': 5, '│': 10, '┌': 6, '┐': 3, '└': 12, '┘': 9, '├': 14, '┤': 11, '┬': 7, '┴': 13, '┼': 15 };
const ARMS = new Map(Object.entries(LINES).map(([char, arms]) => [char.charCodeAt(0), arms]));

export const FAMILY = '"JetBrains Mono", ui-monospace, monospace';

export class Screen {
  // styles is a list of [text colour, background colour]. Style 0 is the
  // empty screen.
  constructor(canvas, { size = 14, line = 1.3, weight = 500, styles }) {
    Object.assign(this, { canvas, size, line, weight, styles });
    this.context = canvas.getContext('2d');
    this.resize();
  }

  // Fits the grid to the size CSS gives the canvas. Returns true if it changed.
  resize() {
    const { canvas } = this;
    const ratio = Math.min(window.devicePixelRatio || 1, 3);
    const width = Math.round(canvas.clientWidth * ratio);
    const height = Math.round(canvas.clientHeight * ratio);
    if (!width || !height || (canvas.width === width && canvas.height === height && this.cols)) return false;
    canvas.width = width;
    canvas.height = height;
    this.ratio = ratio;
    this.cellWidth = Math.max(1, Math.round(this.size * 0.6 * ratio));
    this.cellHeight = Math.max(1, Math.round(this.size * this.line * ratio));
    // The size that makes a character exactly as wide as its cell, so none
    // leaves marks on the next one.
    this.fontSize = this.cellWidth / 0.6;
    this.cols = Math.floor(width / this.cellWidth);
    this.rows = Math.floor(height / this.cellHeight);
    this.left = Math.floor((width - this.cols * this.cellWidth) / 2);
    this.top = Math.floor((height - this.rows * this.cellHeight) / 2);
    const cells = this.cols * this.rows;
    this.chars = new Uint16Array(cells).fill(SPACE);
    this.looks = new Uint8Array(cells);
    this.shownChars = new Uint16Array(cells);
    this.shownLooks = new Uint8Array(cells);
    this.context.fillStyle = this.styles[0][1];
    this.context.fillRect(0, 0, width, height);
    return true;
  }

  clear() {
    this.chars.fill(SPACE);
    this.looks.fill(0);
  }

  put(x, y, char, look = 0) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.cols || y >= this.rows) return;
    const cell = y * this.cols + x;
    this.chars[cell] = typeof char === 'number' ? char : char.charCodeAt(0);
    this.looks[cell] = look;
  }

  text(x, y, string, look = 0) {
    for (let i = 0; i < string.length; i++) this.put(Math.round(x) + i, y, string[i], look);
  }

  box(x, y, width, height, look = 0, title = '') {
    for (let i = 1; i < width - 1; i++) {
      this.put(x + i, y, '─', look);
      this.put(x + i, y + height - 1, '─', look);
    }
    for (let i = 1; i < height - 1; i++) {
      this.put(x, y + i, '│', look);
      this.put(x + width - 1, y + i, '│', look);
    }
    this.put(x, y, '┌', look);
    this.put(x + width - 1, y, '┐', look);
    this.put(x, y + height - 1, '└', look);
    this.put(x + width - 1, y + height - 1, '┘', look);
    if (title) this.text(x + 2, y, ` ${title} `, look);
  }

  // A column of eighths, for charts. value goes from 0 to 1 over `height` rows.
  column(x, bottom, height, value, look = 0) {
    let eighths = Math.round(Math.min(Math.max(value, 0), 1) * height * 8);
    for (let y = bottom; eighths > 0; y--, eighths -= 8) this.put(x, y, 0x2580 + Math.min(eighths, 8), look);
  }

  // Braille dots give 2 x 4 points per cell.
  dot(x, y, look = 0) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.cols * 2 || y >= this.rows * 4) return;
    const cell = (y >> 2) * this.cols + (x >> 1);
    if ((this.chars[cell] & 0xff00) !== BRAILLE) this.chars[cell] = BRAILLE;
    this.chars[cell] |= DOTS[y & 3][x & 1];
    this.looks[cell] = look;
  }

  stroke(x0, y0, x1, y1, look = 0) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= steps; i++) this.dot(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, look);
  }

  // Wipes the canvas, so the next flush paints every cell. Antialiasing leaves
  // faint specks around characters, and after a burst of noise they show.
  wipe() {
    this.context.fillStyle = this.styles[0][1];
    this.context.fillRect(0, 0, this.canvas.width, this.canvas.height);
    this.shownLooks.fill(255);
  }

  flush() {
    const { context, chars, looks, shownChars, shownLooks } = this;
    context.font = `${this.weight} ${this.fontSize}px ${FAMILY}`;
    context.textBaseline = 'alphabetic';
    for (let cell = 0; cell < chars.length; cell++) {
      if (chars[cell] === shownChars[cell] && looks[cell] === shownLooks[cell]) continue;
      shownChars[cell] = chars[cell];
      shownLooks[cell] = looks[cell];
      this.paint(cell);
    }
  }

  paint(cell) {
    const { context, cellWidth: w, cellHeight: h } = this;
    const x = this.left + (cell % this.cols) * w;
    const y = this.top + Math.floor(cell / this.cols) * h;
    const [ink, ground] = this.styles[this.looks[cell]];
    const code = this.chars[cell];
    context.fillStyle = ground;
    context.fillRect(x, y, w, h);
    if (code === SPACE) return;
    context.fillStyle = ink;

    if (code < 0x2500) {
      const baseline = y + Math.round((h + this.fontSize * 0.68) / 2);
      context.fillText(String.fromCharCode(code), x, baseline);
    } else if (ARMS.has(code)) {
      const arms = ARMS.get(code);
      const thick = Math.max(1, Math.round(this.ratio * 1.2));
      const middleX = x + ((w - thick) >> 1);
      const middleY = y + ((h - thick) >> 1);
      if (arms & 8) context.fillRect(middleX, y, thick, middleY - y + thick);
      if (arms & 2) context.fillRect(middleX, middleY, thick, y + h - middleY);
      if (arms & 1) context.fillRect(x, middleY, middleX - x + thick, thick);
      if (arms & 4) context.fillRect(middleX, middleY, x + w - middleX, thick);
    } else if (code > 0x2580 && code <= 0x2588) {
      const full = Math.round((h * (code - 0x2580)) / 8);
      context.fillRect(x, y + h - full, w, full);
    } else if (code >= 0x2591 && code <= 0x2593) {
      context.globalAlpha = (code - 0x2590) * 0.25;
      context.fillRect(x, y, w, h);
      context.globalAlpha = 1;
    } else if (code === 0x25cf || code === 0x25cb) {
      const radius = w * 0.42;
      context.beginPath();
      context.arc(x + w / 2, y + h / 2, radius, 0, Math.PI * 2);
      context.fill();
      if (code === 0x25cb) {
        context.fillStyle = ground;
        context.beginPath();
        context.arc(x + w / 2, y + h / 2, radius - Math.max(1, this.ratio), 0, Math.PI * 2);
        context.fill();
      }
    } else if (code === 0x25a0) {
      context.fillRect(x + 1, y + ((h - w) >> 1) + 1, w - 2, w - 2);
    } else if ((code & 0xff00) === BRAILLE) {
      const side = Math.max(1, Math.round(w * 0.36));
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 2; col++) {
          if (!(code & DOTS[row][col])) continue;
          context.fillRect(x + Math.round((col + 0.5) * (w / 2) - side / 2), y + Math.round((row + 0.5) * (h / 4) - side / 2), side, side);
        }
      }
    }
  }

  // The cell under a mouse or touch event.
  locate({ clientX, clientY }) {
    const box = this.canvas.getBoundingClientRect();
    return {
      x: ((clientX - box.left) * this.ratio - this.left) / this.cellWidth,
      y: ((clientY - box.top) * this.ratio - this.top) / this.cellHeight,
    };
  }
}

// ---------- tracing pictures ----------
// Picks, for every cell, the character whose shape is closest to what the
// picture shows there, instead of the usual ramp from light to dark. Each cell
// is compared on a grid of ACROSS x DOWN samples, as it is and in reverse.

export const ACROSS = 4;
export const DOWN = 7;
const SAMPLES = ACROSS * DOWN;
const SET = ' .,:;-_~=+*^"\'`|/\\()[]{}<>!?iltcrvnxzjsuoaewmTLJYFVXUOQDGBHKNMWR0123456789#%&@$';

let shapes = null;

function measure(proportion) {
  const width = ACROSS * 6;
  const height = DOWN * Math.round((width * proportion) / DOWN);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.font = `700 ${width / 0.6}px ${FAMILY}`;
  const blockWidth = width / ACROSS;
  const blockHeight = height / DOWN;
  return [...SET].map((char) => {
    context.clearRect(0, 0, width, height);
    context.fillText(char, 0, (height + (width / 0.6) * 0.68) / 2);
    const { data } = context.getImageData(0, 0, width, height);
    const shape = new Float32Array(SAMPLES);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        shape[Math.floor(y / blockHeight) * ACROSS + Math.floor(x / blockWidth)] += data[(y * width + x) * 4 + 3] / 255;
      }
    }
    return { code: char.charCodeAt(0), shape: shape.map((sum) => sum / (blockWidth * blockHeight)) };
  });
}

// paint(context, width, height) draws the picture, dark on light, on a canvas
// with one pixel per sample. Returns for every cell its character, whether it
// is reversed, and how dark it is on average.
export function trace({ cols, rows, cellWidth, cellHeight }, paint) {
  shapes ??= measure(cellHeight / cellWidth);
  const canvas = document.createElement('canvas');
  canvas.width = cols * ACROSS;
  canvas.height = rows * DOWN;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#000';
  paint(context, canvas.width, canvas.height);
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);

  const codes = new Uint16Array(cols * rows);
  const reversed = new Uint8Array(cols * rows);
  const darkness = new Float32Array(cols * rows);
  const wanted = new Float32Array(SAMPLES);

  for (let cell = 0; cell < codes.length; cell++) {
    const left = (cell % cols) * ACROSS;
    const top = Math.floor(cell / cols) * DOWN;
    let sum = 0;
    for (let i = 0; i < SAMPLES; i++) {
      const pixel = ((top + Math.floor(i / ACROSS)) * canvas.width + left + (i % ACROSS)) * 4;
      wanted[i] = 1 - (data[pixel] * 0.3 + data[pixel + 1] * 0.59 + data[pixel + 2] * 0.11) / 255;
      sum += wanted[i];
    }
    darkness[cell] = sum / SAMPLES;
    codes[cell] = SPACE;
    if (darkness[cell] < 0.03 || darkness[cell] > 0.97) {
      reversed[cell] = darkness[cell] > 0.5 ? 1 : 0;
      continue;
    }
    let best = Infinity;
    for (const { code, shape } of shapes) {
      let plain = 0;
      let inverse = 0;
      for (let i = 0; i < SAMPLES; i++) {
        const a = wanted[i] - shape[i];
        const b = wanted[i] - 1 + shape[i];
        plain += a * a;
        inverse += b * b;
      }
      if (plain < best) {
        best = plain;
        codes[cell] = code;
        reversed[cell] = 0;
      }
      if (inverse < best) {
        best = inverse;
        codes[cell] = code;
        reversed[cell] = 1;
      }
    }
  }
  return { codes, reversed, darkness };
}
