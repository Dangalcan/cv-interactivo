// The screen that shows the project animations. show() switches to another
// one through a burst of noise.

import { demos } from './demos.js';
import { DIM, HOT, styles } from './looks.js';
import { animate, motion } from './motion.js';
import { Screen } from './screen.js';

const NOISE = '01<>/\\|=+*#%$&{}[]._-';
const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', a: 'left', d: 'right', w: 'up' };

export class Stage {
  constructor(root) {
    const part = (name) => root.querySelector(`.stage__${name}`);
    this.canvas = part('screen');
    this.path = part('path');
    this.count = part('count');
    this.note = part('note');
    this.tools = part('tools');
    this.pointer = null;
    this.noise = 0;
    const width = this.canvas.clientWidth;
    const size = width < 600 ? 11 : Math.min(Math.max(Math.round(width / 66), 14), 20);
    this.screen = new Screen(this.canvas, { size, styles: styles() });

    const point = (event) => { this.pointer = this.screen.locate(event); };
    this.canvas.addEventListener('pointermove', point);
    this.canvas.addEventListener('pointerdown', point);
    this.canvas.addEventListener('pointerleave', () => { this.pointer = null; });
    window.addEventListener('keydown', (event) => this.key(event, true));
    window.addEventListener('keyup', (event) => this.key(event, false));
    new ResizeObserver(() => {
      if (this.screen.resize()) this.start();
    }).observe(this.canvas);
    motion.onChange((paused) => {
      if (paused) this.land();
    });
    animate(this.canvas, 24, (seconds) => this.step(seconds));
  }

  show({ demo, path, count = '', note = '' }) {
    if (demo === this.demo) return;
    this.demo = demo;
    this.path.textContent = path;
    this.count.textContent = count;
    this.caption = note;
    this.note.textContent = note;
    this.noise = 1;
    this.flying = false;
    this.start();
  }

  start() {
    if (!this.demo) return;
    this.frame = demos[this.demo](this.screen);
    // Whoever keeps the score of the lander sets ended(good) on the stage.
    this.frame.ended = (good) => this.ended?.(good);
    // This also runs when the screen changes size, which must not end a flight.
    if (this.flying) this.frame.play(true);
    else this.offer();
    if (!motion.paused) return;
    // With motion off, a moment from the middle of the animation stands still.
    for (let i = 0; i < 90; i++) this.frame(1 / 15, null);
    this.screen.flush();
  }

  step(seconds) {
    if (!this.frame) return;
    this.frame(seconds, this.pointer);
    if (this.noise > 0) {
      this.noise -= seconds * 2.6;
      const { chars, looks } = this.screen;
      for (let cell = 0; cell < chars.length; cell++) {
        if (Math.random() > this.noise) continue;
        chars[cell] = NOISE.charCodeAt(Math.floor(Math.random() * NOISE.length));
        looks[cell] = Math.random() < 0.06 ? HOT : DIM;
      }
      if (this.noise <= 0) this.screen.wipe();
    }
    this.screen.flush();
  }

  // ---------- flying the lander ----------

  // The buttons under the screen, only there for the lander.
  offer() {
    this.tools.replaceChildren();
    if (!this.frame.play) return;
    const button = (text, act) => {
      const element = document.createElement('button');
      element.type = 'button';
      element.textContent = text;
      act(element);
      this.tools.append(element);
      return element;
    };
    if (!this.flying) {
      button('Pilotar', (element) => element.addEventListener('click', () => this.fly()));
      return;
    }
    for (const [text, key] of [['Izq.', 'left'], ['Motor', 'up'], ['Der.', 'right']]) {
      button(text, (element) => {
        const hold = (on) => () => { this.frame.keys[key] = on; };
        element.addEventListener('pointerdown', hold(true));
        for (const end of ['pointerup', 'pointerleave', 'pointercancel']) element.addEventListener(end, hold(false));
      });
    }
    button('Parar', (element) => element.addEventListener('click', () => this.land()));
  }

  fly() {
    if (!this.frame?.play) return;
    if (motion.paused) motion.toggle();
    this.flying = true;
    this.frame.play(true);
    const touch = window.matchMedia('(pointer: coarse)').matches;
    this.note.textContent = touch
      ? 'Aterriza en lo verde'
      : 'Usa las flechas del teclado. Aterriza en la franja verde';
    this.offer();
    this.tools.lastElementChild.focus({ preventScroll: true });
  }

  land() {
    if (!this.flying) return;
    this.flying = false;
    this.frame.play(false);
    this.note.textContent = this.caption;
    this.offer();
  }

  key(event, down) {
    if (!this.flying || event.target instanceof HTMLInputElement) return;
    if (event.key === 'Escape') this.land();
    const key = KEYS[event.key];
    if (!key) return;
    event.preventDefault();
    this.frame.keys[key] = down;
  }
}
