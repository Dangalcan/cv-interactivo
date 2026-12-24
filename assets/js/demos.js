// One small program per question, showing what its answer is about. They all run
// on the same screen, one at a time. Each function gets the screen and returns
// frame(seconds, pointer), which moves things on and draws the whole screen.
// pointer is the cell under the mouse, or null.

import { BRIGHT, MID, DIM, HOT, ON_HOT, FAINT } from './looks.js';

const random = (from, to) => from + Math.random() * (to - from);
const whole = (from, to) => Math.floor(random(from, to + 1));
const clamp = (value, from, to) => Math.min(Math.max(value, from), to);
const pick = (list) => list[Math.floor(Math.random() * list.length)];

// ---------- Lucid Chain ----------
// Services that call each other. Each has a limit, and when one breaks it the
// whole chain does.
function chain(screen) {
  const NAMES = ['servicio a', 'servicio b', 'servicio c', 'servicio d'];
  const LIMIT = 0.68;
  const count = clamp(Math.floor(screen.rows / 5) - 1, 1, NAMES.length);
  const STEP = clamp(Math.floor((screen.rows - 1) / (count + 1)), 4, 9);
  const top = Math.max(0, Math.floor((screen.rows - (count + 1) * STEP) / 2));
  const link = STEP - 3; // rows between one box and the next
  const chartLeft = 18;
  const chartWidth = Math.max(8, screen.cols - chartLeft - 3);
  const services = NAMES.slice(0, count).map((name) => ({ name, now: 0.3, trouble: 0, past: Array(chartWidth).fill(0.25) }));
  const total = { name: 'la cadena', past: Array(chartWidth).fill(0.4) };
  const calls = [];
  let next = 0;
  let sample = 0;
  let calm = 2;

  function row(service, y, late) {
    const look = late ? HOT : MID;
    screen.box(2, y, 14, 3, look);
    screen.text(4, y + 1, service.name, late ? HOT : BRIGHT);
    const limit = y + STEP - 2 - Math.round(LIMIT * (STEP - 1));
    for (let i = 0; i < chartWidth; i++) {
      const value = service.past[i];
      if (i % 2 === 0) screen.put(chartLeft + i, limit, '.', DIM);
      screen.column(chartLeft + i, y + STEP - 2, STEP - 1, value, value > LIMIT ? HOT : i > chartWidth - 4 ? BRIGHT : DIM);
    }
  }

  const TICK = 0.09;
  function measure() {
    calm -= TICK;
    if (calm < 0) {
      pick(services).trouble = random(1.2, 2.4);
      calm = random(3, 6);
    }
    for (const service of services) {
      service.trouble = Math.max(0, service.trouble - TICK);
      const goal = service.trouble ? random(0.75, 1) : random(0.12, 0.42);
      service.now += (goal - service.now) * 0.4;
      service.past.push(service.now);
      service.past.shift();
    }
    const slowest = Math.max(...services.map(({ now }) => now));
    total.past.push(slowest > LIMIT ? slowest : 0.2 + slowest * 0.6);
    total.past.shift();
  }
  for (let i = 0; i < chartWidth; i++) measure();

  return (seconds) => {
    sample += seconds;
    if (sample > TICK) {
      sample = 0;
      measure();
    }
    next -= seconds;
    if (next < 0) {
      calls.push({ at: 0 });
      next = random(0.25, 0.7);
    }

    screen.clear();
    services.forEach((service, i) => {
      const y = top + i * STEP;
      row(service, y, service.now > LIMIT);
      for (let i = 0; i < link; i++) screen.put(8, y + 3 + i, '│', DIM);
    });
    row(total, top + count * STEP, total.past.at(-1) > LIMIT);
    for (const call of calls) {
      const leg = Math.floor(call.at);
      if (leg >= count) continue;
      const late = services[leg].now > LIMIT;
      call.at += seconds * (late ? 0.35 : 2.2);
      const inside = call.at - leg;
      if (inside < 0.5) screen.put(13, top + leg * STEP + 1, '●', late ? HOT : BRIGHT);
      else screen.put(8, top + leg * STEP + 3 + Math.floor((inside - 0.5) * 2 * link), '●', late ? HOT : BRIGHT);
    }
    while (calls.length && calls[0].at >= count) calls.shift();
  };
}

// ---------- Shoal ----------
function shoal(screen) {
  const RIGHT = ['><>', '><)º>', '><(((º>'];
  const LEFT = ['<><', '<º(><', '<º)))><'];
  const { cols, rows } = screen;
  const bed = rows - 1;
  const fish = Array.from({ length: Math.round(clamp((cols * rows) / 85, 9, 30)) }, (_, i) => ({
    x: random(0, cols), y: random(3, rows - 4), vx: random(3, 7), vy: 0,
    size: i === 0 ? 2 : pick([0, 0, 1, 1, 1, 2]), look: i === 0 ? HOT : pick([BRIGHT, BRIGHT, MID]),
  }));
  const weeds = Array.from({ length: Math.round(cols / 7) }, () => ({ x: whole(0, cols - 1), height: whole(2, Math.max(3, rows / 5)), phase: random(0, 6) }));
  const bubbles = [];
  let clock = 0;
  let heading = 1;
  let turn = 8;

  return (seconds, pointer) => {
    clock += seconds;
    turn -= seconds;
    if (turn < 0) {
      heading = -heading;
      turn = random(7, 13);
    }
    const lead = fish[0];
    for (const one of fish) {
      let ax = heading * (one === lead ? 9 : 7) - one.vx;
      let ay = -one.vy * 0.8 + Math.sin(clock * 0.9 + one.size + one.x * 0.05) * 0.8;
      if (one !== lead) {
        ax += (lead.x - heading * 8 - one.x) * 0.12;
        ay += (lead.y - one.y) * 0.1;
      } else {
        ay += (rows * (0.5 + 0.28 * Math.sin(clock * 0.45)) - one.y) * 0.4;
      }
      for (const other of fish) {
        if (other === one) continue;
        const dx = one.x - other.x;
        const dy = one.y - other.y;
        const near = Math.abs(dx) / 9 + Math.abs(dy) / 1.6;
        if (near < 1) {
          ax += Math.sign(dx || 1) * (1 - near) * 10;
          ay += Math.sign(dy || random(-1, 1)) * (1 - near) * 9;
        }
      }
      if (pointer) {
        const dx = one.x + 2 - pointer.x;
        const dy = (one.y - pointer.y) * 2;
        const near = Math.hypot(dx, dy) / 16;
        if (near < 1) {
          ax += Math.sign(dx || 1) * (1 - near) * 130;
          ay += Math.sign(dy || 1) * (1 - near) * 45;
        }
      }
      one.vx = clamp(one.vx + ax * seconds, -26, 26);
      one.vy = clamp(one.vy + ay * seconds, -7, 7);
      one.x += one.vx * seconds;
      one.y = clamp(one.y + one.vy * seconds, 2, bed - 2);
      if (one.x > cols + 24) one.x = -10;
      if (one.x < -24) one.x = cols + 10;
      if (Math.random() < seconds * 0.05) bubbles.push({ x: one.x + 3, y: one.y });
    }

    screen.clear();
    for (let x = 0; x < cols; x++) {
      const wave = Math.sin(x * 0.22 + clock * 1.6) + Math.sin(x * 0.09 - clock);
      screen.put(x, wave > 0.7 ? 0 : 1, '~', wave > 0 ? MID : DIM);
      screen.put(x, bed, Math.sin(x * 12.9) > 0.2 ? '.' : ',', DIM);
    }
    for (const { x, height, phase } of weeds) {
      for (let i = 0; i < height; i++) screen.put(x + Math.round(Math.sin(clock * 1.2 + phase + i * 0.6) * 0.7), bed - i, i % 2 ? '(' : ')', DIM);
    }
    for (const bubble of bubbles) {
      bubble.y -= seconds * 3;
      screen.put(bubble.x + Math.sin(bubble.y) * 0.8, bubble.y, bubble.y < rows / 2 ? 'o' : '.', MID);
    }
    while (bubbles.length && bubbles[0].y < 2) bubbles.shift();
    for (const { x, y, vx, size, look } of fish.toReversed()) screen.text(x, y, (vx >= 0 ? RIGHT : LEFT)[size], look);
  };
}

// ---------- CERN Tape Archive ----------
// What Git says on the left, what the catalogue has on the right.
function cta(screen) {
  const THINGS = ['grupos de cinta', 'clases de copia', 'rutas', 'montaje', 'bibliotecas', 'unidades', 'cintas', 'permisos', 'tipos de cinta', 'administradores'];
  const { cols, rows } = screen;
  const wide = cols > 50;
  const step = rows > 33 ? 3 : 2;
  const count = clamp(Math.floor((rows - 5) / step), 3, THINGS.length);
  const top = Math.max(1, Math.floor((rows - count * step - 2) / 2));
  const label = wide ? 18 : 2;
  const size = clamp(Math.floor((cols - label - 11) / 2), 6, 40);
  const gitLeft = label + 1;
  const liveLeft = gitLeft + size + 7;
  const things = THINGS.slice(0, count).map((name) => {
    const want = Array.from({ length: size }, () => Math.random() < 0.62);
    return { name, want, live: [...want], flash: 0 };
  });
  let drift = 0.6;
  let scan = 0;
  let fixing = null;

  return (seconds) => {
    drift -= seconds;
    if (drift < 0) {
      const thing = pick(things);
      for (let i = 0; i < 3; i++) {
        const at = whole(0, size - 1);
        thing.live[at] = !thing.want[at];
      }
      drift = random(0.7, 1.8);
    }
    if (fixing) {
      fixing.at += seconds * size * 1.6;
      const { thing, at } = fixing;
      for (let i = 0; i < Math.min(at, size); i++) thing.live[i] = thing.want[i];
      if (at >= size) {
        thing.flash = 0.6;
        fixing = null;
      }
    } else {
      scan = (scan + seconds * 5) % count;
      const thing = things[Math.floor(scan)];
      if (thing.live.some((value, i) => value !== thing.want[i])) fixing = { thing, at: 0 };
    }

    screen.clear();
    screen.text(gitLeft, top, 'lo pedido', BRIGHT);
    screen.text(liveLeft, top, 'lo que hay', BRIGHT);
    things.forEach((thing, i) => {
      const y = top + 2 + i * step;
      const current = Math.floor(scan) === i;
      const same = thing.live.every((value, j) => value === thing.want[j]);
      thing.flash = Math.max(0, thing.flash - seconds);
      if (wide) screen.text(2, y, thing.name, current ? BRIGHT : MID);
      for (let j = 0; j < size; j++) {
        screen.put(gitLeft + j, y, thing.want[j] ? '■' : '.', current ? BRIGHT : MID);
        const wrong = thing.live[j] !== thing.want[j];
        screen.put(liveLeft + j, y, thing.live[j] ? '■' : '.', wrong || thing.flash ? HOT : current ? BRIGHT : MID);
      }
      const between = gitLeft + size + 2;
      if (fixing?.thing === thing) {
        for (let j = 0; j < 3; j++) screen.put(between + j, y, '>', (Math.floor(fixing.at) + j) % 3 ? DIM : HOT);
      } else {
        screen.put(between + 1, y, same ? '=' : '!', same ? DIM : HOT);
      }
    });
  };
}

// ---------- Lunar Lander ----------
// The autopilot is a few rules written for this page. The agent that won the
// challenge learned to fly on its own and does not run here. frame.play()
// hands over the controls.
function lander(screen) {
  const width = screen.cols * 2;
  const height = screen.rows * 4;
  const GRAVITY = 9;
  const stars = Array.from({ length: Math.round((screen.cols * screen.rows) / 45) }, () => ({ x: whole(0, screen.cols - 1), y: whole(0, screen.rows - 5), phase: random(0, 9) }));
  const keys = { left: false, right: false, up: false };
  let ground, pad, ship, sparks, over, playing = false, clock = 0;

  function reset() {
    const steps = 14;
    const flat = whole(4, steps - 5);
    ground = Array.from({ length: steps + 1 }, () => height - random(5, height * 0.24));
    ground[flat + 1] = ground[flat + 2] = ground[flat];
    pad = { left: (flat * width) / steps, right: ((flat + 2) * width) / steps, y: ground[flat] };
    ship = { x: random(width * 0.15, width * 0.85), y: 8, vx: random(-14, 14), vy: 2, angle: random(-0.4, 0.4), burn: 0 };
    sparks = [];
    over = null;
  }

  const floor = (x) => {
    const at = clamp((x / width) * (ground.length - 1), 0, ground.length - 1.001);
    const i = Math.floor(at);
    return ground[i] + (ground[i + 1] - ground[i]) * (at - i);
  };

  function steer() {
    if (playing) return { tilt: Number(keys.right) - Number(keys.left), burn: keys.up };
    const middle = (pad.left + pad.right) / 2;
    const away = middle - ship.x;
    const wantedX = clamp(away * 0.5, -20, 20);
    const wantedAngle = clamp((wantedX - ship.vx) * 0.07, -0.5, 0.5);
    const above = pad.y - ship.y - 7;
    const wantedY = Math.abs(away) > 12 && above < height * 0.3 ? -2 : clamp(above * 0.4, 2.5, 15);
    return { tilt: clamp((wantedAngle - ship.angle) * 6, -1, 1), burn: ship.vy > wantedY };
  }

  function fly(seconds) {
    const { tilt, burn } = steer();
    ship.angle = clamp(ship.angle + tilt * 2.4 * seconds, -1.4, 1.4);
    ship.burn = burn ? 1 : 0;
    ship.vy += GRAVITY * seconds;
    if (burn) {
      ship.vx += Math.sin(ship.angle) * 25 * seconds;
      ship.vy -= Math.cos(ship.angle) * 25 * seconds;
      sparks.push({ x: ship.x - Math.sin(ship.angle) * 5, y: ship.y + Math.cos(ship.angle) * 5, vx: ship.vx - Math.sin(ship.angle) * 40 + random(-7, 7), vy: ship.vy + Math.cos(ship.angle) * 40 + random(-7, 7), life: random(0.15, 0.4) });
    }
    ship.x = clamp(ship.x + ship.vx * seconds, 4, width - 5);
    ship.y += ship.vy * seconds;
    if (ship.y + 6 < Math.min(floor(ship.x - 5), floor(ship.x), floor(ship.x + 5))) return;
    const good = ship.x > pad.left && ship.x < pad.right && ship.vy < 11 && Math.abs(ship.vx) < 9 && Math.abs(ship.angle) < 0.35;
    over = { good, wait: 2.4 };
    if (playing) frame.ended?.(good);
    if (good) {
      Object.assign(ship, { y: pad.y - 6, angle: 0, burn: 0 });
    } else {
      for (let i = 0; i < 90; i++) {
        const way = random(0, Math.PI * 2);
        const speed = random(5, 60);
        sparks.push({ x: ship.x, y: ship.y, vx: Math.cos(way) * speed, vy: Math.sin(way) * speed - 12, life: random(0.4, 1.6) });
      }
    }
  }

  function frame(seconds) {
    clock += seconds;
    if (!over) {
      fly(seconds / 2);
      if (!over) fly(seconds / 2);
    } else if ((over.wait -= seconds) < 0) {
      reset();
    }
    screen.clear();
    for (const { x, y, phase } of stars) screen.put(x, y, Math.sin(clock * 1.5 + phase) > 0.6 ? '+' : '.', DIM);
    for (let i = 1; i < ground.length; i++) {
      const step = width / (ground.length - 1);
      screen.stroke((i - 1) * step, ground[i - 1], i * step, ground[i], MID);
    }
    for (let x = 0; x < width; x += 3) for (let y = floor(x) + 4 + (x % 2) * 2; y < height; y += 5) screen.dot(x, y, DIM);
    screen.stroke(pad.left, pad.y, pad.right, pad.y, HOT);
    screen.stroke(pad.left, pad.y + 1, pad.right, pad.y + 1, HOT);
    for (const spark of sparks) {
      spark.life -= seconds;
      spark.vy += GRAVITY * seconds;
      spark.x += spark.vx * seconds;
      spark.y += spark.vy * seconds;
      screen.dot(spark.x, spark.y, HOT);
    }
    sparks = sparks.filter(({ life }) => life > 0);
    if (!over || over.good) {
      const cos = Math.cos(ship.angle);
      const sin = Math.sin(ship.angle);
      const part = (points) => {
        const placed = points.map(([x, y]) => [ship.x + x * cos - y * sin, ship.y + x * sin + y * cos]);
        for (let i = 1; i < placed.length; i++) screen.stroke(...placed[i - 1], ...placed[i], BRIGHT);
      };
      part([[-3, -5], [3, -5], [5, -1], [4, 2], [-4, 2], [-5, -1], [-3, -5]]);
      part([[-4, 2], [-6, 6], [-8, 6]]);
      part([[4, 2], [6, 6], [8, 6]]);
      part([[-1, 2], [0, 4], [1, 2]]);
    }
    const word = over
      ? (over.good ? 'en tierra' : 'estrellada')
      : playing ? 'pilotas tú' : 'piloto automático';
    screen.text(2, 0, word, over ? ON_HOT : MID);
  }

  frame.keys = keys;
  frame.play = (on) => {
    playing = on;
    keys.left = keys.right = keys.up = false;
    reset();
  };
  reset();
  return frame;
}

// ---------- LHCb cooling ----------
// Racks that heat up on their own, and a fan under each one.
function lhcb(screen) {
  const HEAT = [' ', '.', ':', '-', '=', '+', '*', '#', '%', '@'];
  const { cols, rows } = screen;
  const size = cols > 50 ? 6 : 5;
  const count = Math.floor((cols - 3) / (size + 2));
  const left = Math.floor((cols - count * (size + 2) + 2) / 2);
  const tall = rows - 5;
  const racks = Array.from({ length: count }, () => ({ load: random(0.2, 0.7), goal: random(0.2, 0.7), fan: 0.3, turn: 0, cells: Array.from({ length: tall }, () => random(0.1, 0.4)) }));
  let clock = 0;

  return (seconds, pointer) => {
    clock += seconds;
    racks.forEach((rack, i) => {
      if (Math.random() < seconds * 0.35) rack.goal = Math.random() < 0.35 ? random(0.85, 1.15) : random(0.15, 0.55);
      if (pointer && Math.abs(pointer.x - (left + i * (size + 2) + size / 2)) < size / 2 + 1) rack.goal = 1.2;
      rack.load += (rack.goal - rack.load) * seconds * 1.2;
      const hottest = Math.max(...rack.cells);
      rack.fan += (clamp(hottest * 1.25 - 0.2, 0.08, 1) - rack.fan) * seconds * 1.5;
      rack.turn += rack.fan * seconds * 16;
      for (let y = 0; y < tall; y++) {
        // Air comes from the bottom, so the top of a rack is always warmer.
        const below = rack.cells[Math.min(y + 1, tall - 1)];
        const aim = rack.load * (0.55 + 0.75 * (1 - y / tall)) + 0.16 * Math.sin(clock * 2 + y * 0.9 + i * 2) - rack.fan * 0.42;
        rack.cells[y] += ((aim * 0.75 + below * 0.25) - rack.cells[y]) * seconds * 2.2;
      }
    });

    screen.clear();
    racks.forEach((rack, i) => {
      const x = left + i * (size + 2);
      rack.cells.forEach((heat, y) => {
        for (let j = 0; j < size; j++) {
          const value = clamp(heat + 0.07 * Math.sin(j * 2.1 + y * 1.7 + i), 0, 0.999);
          screen.put(x + j, y + 1, HEAT[Math.floor(value * HEAT.length)], value > 0.68 ? HOT : value > 0.4 ? BRIGHT : MID);
        }
      });
      const blade = ['|', '/', '-', '\\'][Math.floor(rack.turn) % 4];
      const look = rack.fan > 0.62 ? HOT : MID;
      for (let j = 0; j < size; j++) screen.put(x + j, rows - 4, '─', DIM);
      screen.text(x + Math.floor(size / 2) - 1, rows - 2, `(${blade})`, look);
      if (rack.fan > 0.35) for (let j = 0; j < size; j += 2) screen.put(x + j, rows - 3, '\'', look);
    });
  };
}

// ---------- collector-events ----------
// Two trackers, one collector, six indicators.
function collector(screen) {
  const { cols, rows } = screen;
  const middle = Math.floor(rows / 2);
  const hub = Math.floor(cols * 0.42);
  const bars = Array(6).fill(0.15);
  const step = Math.max(2, Math.floor((rows - 2) / 6));
  const top = Math.max(1, Math.floor((rows - step * 6) / 2));
  const from = [{ name: 'equipo a', y: Math.floor(rows * 0.25) }, { name: 'equipo b', y: Math.floor(rows * 0.75) }];
  const barLeft = hub + 12;
  const barWidth = Math.max(4, cols - barLeft - 3);
  const lit = Array(6).fill(0);
  let events = [];
  let wait = 0;

  // The way an event goes: along, up or down to the collector, then to a bar.
  const way = ({ source, bar }) => [[13, source.y], [hub - 5, source.y], [hub - 5, middle], [hub, middle], [hub + 8, middle], [hub + 8, top + bar * step], [barLeft - 1, top + bar * step]];
  const wire = (points, look) => {
    for (let i = 1; i < points.length; i++) {
      const [x0, y0] = points[i - 1];
      const [x1, y1] = points[i];
      for (let x = Math.min(x0, x1); x <= Math.max(x0, x1) && y0 === y1; x++) screen.put(x, y0, '─', look);
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1) && x0 === x1; y++) screen.put(x0, y, '│', look);
    }
    for (let i = 1; i < points.length - 1; i++) if (points[i][0] !== hub && points[i][1] !== points[i - 1][1] !== (points[i + 1][1] !== points[i][1])) screen.put(...points[i], '┼', look);
  };

  return (seconds) => {
    wait -= seconds;
    if (wait < 0) {
      events.push({ source: pick(from), bar: whole(0, 5), at: 0 });
      wait = random(0.15, 0.6);
    }
    screen.clear();
    for (const source of from) for (let bar = 0; bar < 6; bar++) wire(way({ source, bar }), DIM);
    for (const { name, y } of from) {
      screen.box(1, y - 1, 12, 3, MID);
      screen.text(3, y, name, BRIGHT);
    }
    screen.box(hub - 2, middle - 1, 7, 3, HOT);
    screen.text(hub - 1, middle, '  ●  ', HOT);
    bars.forEach((value, i) => {
      bars[i] = Math.max(0.06, value - seconds * 0.05);
      lit[i] = Math.max(0, lit[i] - seconds * 2);
      const full = Math.round(value * barWidth);
      for (let x = 0; x < barWidth; x++) screen.put(barLeft + x, top + i * step, x < full ? 0x2588 : '.', x < full ? (lit[i] > 0 ? HOT : BRIGHT) : DIM);
    });
    events = events.filter((event) => {
      event.at += seconds * 34;
      let left = event.at;
      const points = way(event);
      for (let i = 1; i < points.length; i++) {
        const [x0, y0] = points[i - 1];
        const [x1, y1] = points[i];
        const length = Math.abs(x1 - x0) + Math.abs(y1 - y0) * 2;
        if (left <= length) {
          const part = length ? left / length : 1;
          screen.put(x0 + (x1 - x0) * part, y0 + (y1 - y0) * part, '●', HOT);
          return true;
        }
        left -= length;
      }
      bars[event.bar] = Math.min(1, bars[event.bar] + 0.14);
      lit[event.bar] = 1;
      return false;
    });
  };
}

// ---------- leia-runner ----------
// A conversation that carries on while the model behind it changes.
function runner(screen) {
  const { cols, rows } = screen;
  const wide = Math.min(Math.floor(cols * 0.62), 46);
  // Words are drawn as bars, this is how long each one is.
  const talk = (length) => {
    const words = [];
    for (let size = 0; size < length; size += words.at(-1) + 1) words.push(whole(2, 8));
    return words;
  };
  const length = () => whole(wide * 0.5, wide * 1.9);
  let turns = 8;
  let lines = Array.from({ length: turns }, (_, i) => ({ speaker: i % 2, words: talk(length()) }));
  let speaker = 0;
  let current = null;
  let pause = 0;

  return (seconds) => {
    if (pause > 0) {
      pause -= seconds;
    } else if (!current) {
      current = { speaker, words: [], size: 0, goal: length() };
      lines.push(current);
      turns++;
    } else {
      current.size += seconds * (current.speaker ? 42 : 24);
      while (current.words.reduce((sum, width) => sum + width + 1, 0) < current.size) current.words.push(whole(2, 8));
      if (current.size > current.goal) {
        current = null;
        speaker = 1 - speaker;
        pause = random(0.4, 0.9);
      }
    }

    screen.clear();
    // From the last line up, as a chat does.
    let y = rows - 2;
    for (const turn of lines.toReversed()) {
      const laid = [[]];
      let x = 0;
      for (const word of turn.words) {
        if (x + word > wide) {
          laid.push([]);
          x = 0;
        }
        laid.at(-1).push({ x, word });
        x += word + 1;
      }
      const left = turn.speaker ? cols - wide - 2 : 2;
      for (const row of laid.toReversed()) {
        for (const { x: at, word } of row) for (let i = 0; i < word; i++) screen.put(left + at + i, y, 0x2585, turn.speaker ? (turn === current ? HOT : BRIGHT) : MID);
        y--;
      }
      screen.text(left, y, turn.speaker ? 'leia' : 'estudiante', MID);
      y -= 2;
      if (y < 0) break;
    }
    lines = lines.slice(-12);
  };
}

// ---------- uvlhub ----------
// The mobile phone of the feature modelling papers. It goes through every
// phone the model allows, found by trying all the combinations.
function uvlhub(screen) {
  const TREE = [
    ['phone', 0], ['calls', 1], ['gps', 1], ['screen', 1], ['basic', 2], ['colour', 2], ['high resolution', 2], ['media', 1], ['camera', 2], ['mp3', 2],
  ];
  // The names are also what the rules below go by, so they change on screen only.
  const LABELS = {
    phone: 'móvil', calls: 'llamadas', screen: 'pantalla', basic: 'básica', colour: 'color',
    'high resolution': 'alta resolución', media: 'multimedia', camera: 'cámara',
  };
  const phones = [];
  for (const shown of ['basic', 'colour', 'high resolution']) {
    for (let bits = 0; bits < 8; bits++) {
      const [gps, camera, mp3] = [bits & 1, bits & 2, bits & 4];
      if (gps && shown === 'basic') continue;
      if (camera && shown !== 'high resolution') continue;
      phones.push(new Set(['phone', 'calls', 'screen', shown, gps && 'gps', (camera || mp3) && 'media', camera && 'camera', mp3 && 'mp3'].filter(Boolean)));
    }
  }
  const { cols, rows } = screen;
  const step = rows > 24 ? 2 : 1;
  const top = Math.max(1, Math.floor((rows - TREE.length * step - 2) / 2));
  const drawn = cols > 62;
  const left = drawn ? Math.max(3, Math.floor(cols * 0.08)) : Math.max(2, Math.floor(cols / 2) - 14);
  const tall = Math.min(rows - 4, 32);
  const wide = Math.min(Math.round(tall * 1.2), cols - left - 32);
  const phoneLeft = cols - wide - Math.max(3, Math.floor(cols * 0.06));
  const phoneTop = Math.floor((rows - tall) / 2);
  const SHADES = { basic: ' .:', colour: ' .:-=+', 'high resolution': ' .:-=+*#%@' };
  let clock = 0;

  // What each feature looks like on the phone. A better screen has more greys
  // and smaller pixels.
  function draw(phone) {
    screen.box(phoneLeft, phoneTop, wide, tall, BRIGHT);
    const shown = Object.keys(SHADES).find((name) => phone.has(name));
    const shades = SHADES[shown];
    const pixel = shown === 'basic' ? 4 : shown === 'colour' ? 2 : 1;
    const [width, height] = [wide - 4, tall - 8];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const px = Math.floor(x / pixel / 2) * pixel * 2;
        const py = Math.floor(y / pixel) * pixel;
        const wave = Math.sin(px * 0.16 + clock) + Math.sin(py * 0.3 - clock * 0.8) + Math.sin((px * 0.5 + py) * 0.2 + clock * 0.5);
        const level = clamp(Math.floor(((wave + 3) / 6) * shades.length), 0, shades.length - 1);
        screen.put(phoneLeft + 2 + x, phoneTop + 4 + y, shades[level], shown === 'basic' ? MID : level > shades.length * 0.66 ? HOT : BRIGHT);
      }
    }
    if (phone.has('camera')) screen.put(phoneLeft + wide - 4, phoneTop + 2, '●', HOT);
    if (phone.has('gps')) {
      const x = phoneLeft + 2 + Math.floor(width * (0.5 + 0.3 * Math.sin(clock * 0.7)));
      const y = phoneTop + 4 + Math.floor(height * (0.5 + 0.3 * Math.cos(clock * 0.9)));
      screen.text(x - 1, y - 1, ' | ', ON_HOT);
      screen.text(x - 1, y, '-+-', ON_HOT);
      screen.text(x - 1, y + 1, ' | ', ON_HOT);
    }
    for (let i = 0; i < 9; i++) screen.put(phoneLeft + Math.floor(wide / 2) - 4 + i, phoneTop + 2, '.', MID);
    if (phone.has('mp3')) {
      for (let x = 0; x < width; x += 2) screen.column(phoneLeft + 2 + x, phoneTop + tall - 2, 2, 0.5 + 0.5 * Math.sin(x * 1.3 + clock * 7) * Math.sin(x * 0.4 + clock * 3), HOT);
    } else {
      screen.put(phoneLeft + Math.floor(wide / 2), phoneTop + tall - 3, '○', MID);
    }
  }

  let at = 0;
  let wait = 1.8;
  let fresh = 1;

  return (seconds) => {
    clock += seconds;
    wait -= seconds;
    fresh = Math.max(0, fresh - seconds * 1.6);
    if (wait < 0) {
      at = (at + 1) % phones.length;
      wait = 1.8;
      fresh = 1;
    }
    const phone = phones[at];
    const before = phones[(at + phones.length - 1) % phones.length];
    screen.clear();
    TREE.forEach(([name, depth], i) => {
      const y = top + i * step;
      for (let level = 1; level <= depth; level++) {
        const x = left + (level - 1) * 5;
        const later = TREE.slice(i + 1);
        const end = later.findIndex(([, other]) => other < level);
        const more = (end < 0 ? later : later.slice(0, end)).some(([, other]) => other === level);
        if (level === depth) {
          screen.put(x, y, more ? '├' : '└', DIM);
          for (let j = 1; j < 4; j++) screen.put(x + j, y, '─', DIM);
          if (step > 1) screen.put(x, y - 1, '│', DIM);
          if (step > 1 && more) screen.put(x, y + 1, '│', DIM);
        } else if (more) {
          screen.put(x, y, '│', DIM);
          if (step > 1) screen.put(x, y + 1, '│', DIM);
        }
      }
      const on = phone.has(name);
      const changed = on !== before.has(name) && fresh > 0;
      const x = left + depth * 5;
      screen.put(x, y, on ? '●' : '○', changed ? HOT : on ? BRIGHT : DIM);
      screen.text(x + 2, y, LABELS[name] ?? name, changed ? HOT : on ? BRIGHT : DIM);
    });
    const y = top + TREE.length * step + 1;
    phones.forEach((_, i) => screen.put(left + i * 2, y, '■', i === at ? HOT : DIM));
    if (drawn) draw(phone);
  };
}

// ---------- languages ----------
// The same greeting in the languages of the curriculum, each at its own
// pace. The better the language, the more of it there is.
function tongues(screen) {
  const { cols, rows } = screen;
  const SAID = ['hola', 'hola', 'hola', 'hello', 'hello', 'salut', 'hallo'];
  const lines = Array.from({ length: Math.ceil(rows / 2) }, (_, i) => ({ word: SAID[(i * 3) % SAID.length], pace: random(2, 9) * (i % 2 ? 1 : -1), at: random(0, 40) }));
  let clock = 0;

  return (seconds, pointer) => {
    clock += seconds;
    screen.clear();
    lines.forEach((line, i) => {
      line.at += line.pace * seconds;
      const y = i * 2;
      const step = line.word.length + 2;
      const from = Math.floor(line.at);
      for (let x = 0; x < cols; x++) {
        const place = (((x - from) % step) + step) % step;
        if (place >= line.word.length) continue;
        let glow = Math.sin(x * 0.07 - clock * 1.1) + Math.sin(y * 0.24 + clock * 0.8);
        if (pointer) glow += 3 * Math.max(0, 1 - Math.hypot((x - pointer.x) / 2, y - pointer.y) / 7);
        screen.put(x, y, line.word[place], glow > 1.35 ? HOT : glow > 0.2 ? BRIGHT : glow > -0.9 ? MID : DIM);
      }
    });
  };
}

export const demos = { chain, shoal, cta, lander, lhcb, collector, runner, uvlhub, tongues };
