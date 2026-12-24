// One clock for everything that moves. A job only runs while its element is on
// screen and motion is on. Motion starts off for people who ask their system
// for less of it, and the button in the status bar turns it on and off.

let paused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const jobs = new Map();
const listeners = new Set();

const sight = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) jobs.get(target).seen = isIntersecting;
});

export const motion = {
  get paused() {
    return paused;
  },
  toggle() {
    paused = !paused;
    for (const listener of listeners) listener(paused);
  },
  onChange(listener) {
    listeners.add(listener);
  },
};

// Calls step(seconds since the last call) up to `fps` times a second.
export function animate(element, fps, step) {
  jobs.set(element, { step, gap: 1000 / fps, last: 0, seen: false });
  sight.observe(element);
}

function tick(now) {
  requestAnimationFrame(tick);
  if (paused) return;
  for (const job of jobs.values()) {
    const since = now - job.last;
    if (!job.seen || since < job.gap - 3) continue;
    job.last = now;
    job.step(Math.min(since / 1000, 0.1));
  }
}
requestAnimationFrame(tick);
