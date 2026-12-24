// Panda Post: Lantern Vale — an open-world delivery adventure.
// You are the red-scarfed panda courier of Bamboo Hollow. Eight lantern
// parcels, eight landmarks, one valley at dusk: walk the dirt roads, swim
// the river, pole the bamboo raft, or ride the hot-air balloon over the
// pinewood, then light the great tree at the Lantern Festival Plaza.
import { WORLD, STOPS, ROADS, buildScenery, inWater, distToPolyline } from './world.js';
import { makeTerrain, drawScene } from './render.js';
import { drawHud, drawFullMap, drawTitle, drawWon } from './hud.js';
import { ensureAudio, tickAudio, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const view = { w: 1280, h: 720 };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  view.w = window.innerWidth;
  view.h = window.innerHeight;
  canvas.width = Math.round(view.w * dpr);
  canvas.height = Math.round(view.h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

const scenery = buildScenery();
const terrain = makeTerrain(scenery);

const state = {
  phase: 'title', // title | play | won
  time: 0,
  elapsed: 0,
  delivered: 0,
  fireflies: 0,
  festivalLit: false,
  mapOpen: false,
  toast: null,
  prompt: '',
  waypoint: null,
  particles: [],
  scenery,
  terrain,
  cam: { x: STOPS[0].x + 240, y: STOPS[0].y - 60 },
  zoom: 1,
  player: {
    x: STOPS[0].x + 90, y: STOPS[0].y + 120,
    vx: 0, vy: 0, face: 1, moving: false,
    mode: 'foot', stamina: 1, hopT: 0, stepT: 0,
  },
  raft: { x: 4180, y: 2280, angle: 0.4 },
  balloon: { x: 2480, y: 760 },
  get target() { return this.delivered < 8 ? STOPS[this.delivered + 1] : null; },
  // Nearest road waypoint ahead of the player, for the gold route trail.
  get routeIdx() {
    let best = 0, bestD = Infinity;
    ROADS.forEach(([x, y], i) => {
      const d = Math.hypot(x - this.player.x, y - this.player.y);
      if (d < bestD) { bestD = d; best = i; }
    });
    return best;
  },
};

function toast(who, text, color) {
  state.toast = { who, text, color, age: 0 };
  if (statusEl) statusEl.textContent = `${who}: ${text}`;
}

function burst(x, y, colors, n = 42) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 230;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 130,
      r: 3 + Math.random() * 5, age: 0, life: 0.9 + Math.random() * 0.9,
      color: colors[i % colors.length],
    });
  }
}

function startRoute() {
  state.phase = 'play';
  state.elapsed = 0;
  toast(STOPS[0].npc, STOPS[0].line, STOPS[0].color);
}

function deliver(stop) {
  state.delivered += 1;
  sfx.deliver();
  burst(stop.x, stop.y - 60, [stop.color, '#ffb703', '#fff3d6', '#ef7aa5'], 56);
  if (state.delivered >= 8) {
    state.festivalLit = true;
    state.phase = 'won';
    sfx.win();
    burst(stop.x, stop.y - 150, ['#e4572e', '#ffb703', '#ef7aa5', '#2a9d8f', '#9b5de5'], 130);
    toast(stop.npc, stop.line, stop.color);
  } else {
    const next = STOPS[state.delivered + 1];
    toast(stop.npc, `${stop.line}  Next parcel: ${next.short}.`, stop.color);
  }
}

// ---- input ---------------------------------------------------------------
const keys = new Set();
window.addEventListener('keydown', (e) => {
  ensureAudio();
  const k = e.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
  if (state.phase === 'title' && (k === 'enter' || k === ' ')) { startRoute(); return; }
  if (k === 'm') state.mapOpen = !state.mapOpen;
  if (k === 'r' && state.phase === 'won') resetGame();
  if (k === 'e' && !e.repeat) interact();
  if (k === ' ' && !e.repeat && state.player.mode === 'foot' && state.player.hopT <= 0) {
    state.player.hopT = 0.42;
    sfx.hop();
  }
  keys.add(k);
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

function screenToWorld(sx, sy) {
  return {
    x: state.cam.x + (sx - view.w / 2) / state.zoom,
    y: state.cam.y + (sy - view.h / 2) / state.zoom,
  };
}
canvas.addEventListener('pointerdown', (e) => {
  ensureAudio();
  if (state.phase === 'title') { startRoute(); return; }
  if (state.mapOpen) { state.mapOpen = false; return; }
  const w = screenToWorld(e.clientX, e.clientY);
  state.waypoint = {
    x: Math.max(50, Math.min(WORLD.w - 50, w.x)),
    y: Math.max(50, Math.min(WORLD.h - 50, w.y)),
  };
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  state.zoom = Math.max(0.62, Math.min(1.5, state.zoom * (e.deltaY < 0 ? 1.09 : 0.92)));
}, { passive: false });

function near(x, y, r) {
  return Math.hypot(state.player.x - x, state.player.y - y) < r;
}

function interact() {
  if (state.phase !== 'play') return;
  const p = state.player;
  if (p.mode === 'raft' || p.mode === 'balloon') {
    // Step off: raft needs a bank nearby, balloon lands anywhere.
    if (p.mode === 'raft' && inWater(p.x, p.y) && !nearBank(p.x, p.y)) {
      toast('Panda Post', 'Too deep here — pole the raft closer to a bank to step off.', '#457b9d');
      return;
    }
    p.mode = 'foot';
    sfx.board();
    toast('Panda Post', p.mode === 'foot' ? 'Back on your own four paws.' : '', '#ffb703');
    return;
  }
  if (near(state.raft.x, state.raft.y, 130)) {
    p.mode = 'raft';
    p.x = state.raft.x; p.y = state.raft.y;
    state.waypoint = null;
    sfx.board();
    toast('Captain Carp', 'The raft is yours, courier. E to step off at a bank.', '#457b9d');
    return;
  }
  if (near(state.balloon.x, state.balloon.y, 170)) {
    p.mode = 'balloon';
    p.x = state.balloon.x; p.y = state.balloon.y;
    state.waypoint = null;
    sfx.board();
    toast('Pilot Plum', 'Up we go! Steer with WASD, E to land.', '#9b5de5');
    return;
  }
  // Chat with the nearest stop's keeper.
  for (const s of STOPS) {
    if (near(s.x, s.y + 60, 170)) {
      toast(s.npc, s.line, s.color);
      sfx.collect(state.fireflies);
      return;
    }
  }
}

function nearBank(x, y) {
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 6) {
    if (!inWater(x + Math.cos(a) * 120, y + Math.sin(a) * 120)) return true;
  }
  return false;
}

function resetGame() {
  state.delivered = 0;
  state.fireflies = 0;
  state.elapsed = 0;
  state.festivalLit = false;
  state.phase = 'play';
  state.player.x = STOPS[0].x + 90;
  state.player.y = STOPS[0].y + 120;
  state.player.mode = 'foot';
  state.raft.x = 4180; state.raft.y = 2280;
  state.balloon.x = 2480; state.balloon.y = 760;
  for (const o of scenery.orbs) o.taken = false;
  toast(STOPS[0].npc, STOPS[0].line, STOPS[0].color);
}

// ---- simulation ----------------------------------------------------------
function collide(x, y, r) {
  for (const c of scenery.colliders) {
    const dx = x - c.x, dy = y - c.y;
    const d2 = dx * dx + dy * dy;
    const min = r + c.r;
    if (d2 < min * min && d2 > 0.01) {
      const d = Math.sqrt(d2);
      x = c.x + (dx / d) * min;
      y = c.y + (dy / d) * min;
    }
  }
  return [x, y];
}

function update(dt) {
  state.time += dt;
  tickAudio(dt, state.player.mode);
  if (state.toast) state.toast.age += dt;
  for (const pt of state.particles) {
    pt.age += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 300 * dt;
    pt.vx *= 0.985;
  }
  state.particles = state.particles.filter((pt) => pt.age < pt.life);

  // Villagers amble around their home stop; animals graze and wander.
  for (const v of scenery.villagers) {
    if (v.wait > 0) { v.wait -= dt; continue; }
    if (!v.tx || Math.hypot(v.tx - v.x, v.ty - v.y) < 8) {
      v.tx = v.home.x + (Math.random() - 0.5) * 420;
      v.ty = v.home.y + 110 + (Math.random() - 0.5) * 240;
      v.wait = 1 + Math.random() * 3;
      continue;
    }
    const dx = v.tx - v.x, dy = v.ty - v.y, d = Math.hypot(dx, dy) || 1;
    v.x += (dx / d) * 42 * dt;
    v.y += (dy / d) * 42 * dt;
  }
  for (const a of scenery.animals) {
    if (a.wait > 0) { a.wait -= dt; continue; }
    if (Math.hypot(a.tx - a.x, a.ty - a.y) < 10) {
      a.tx = a.x + (Math.random() - 0.5) * 380;
      a.ty = a.y + (Math.random() - 0.5) * 300;
      a.wait = 2 + Math.random() * 5;
      continue;
    }
    const dx = a.tx - a.x, dy = a.ty - a.y, d = Math.hypot(dx, dy) || 1;
    a.flip = dx >= 0 ? 1 : -1;
    a.x += (dx / d) * 34 * dt;
    a.y += (dy / d) * 34 * dt;
  }

  const p = state.player;
  if (p.hopT > 0) p.hopT -= dt;

  if (state.phase === 'play') {
    state.elapsed += dt;
    // Movement input: keys first, else walk to the clicked waypoint.
    let mx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    let my = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
    if (mx || my) state.waypoint = null;
    else if (state.waypoint) {
      const dx = state.waypoint.x - p.x, dy = state.waypoint.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 26) state.waypoint = null;
      else { mx = dx / d; my = dy / d; }
    }
    const len = Math.hypot(mx, my) || 1;
    mx /= len; my /= len;
    p.moving = !!(mx || my);
    if (mx) p.face = mx > 0 ? 1 : -1;

    const sprint = keys.has('shift') && p.stamina > 0.02;
    let speed = 265;
    if (p.mode === 'balloon') speed = 430;
    else if (p.mode === 'raft') speed = 355;
    else if (inWater(p.x, p.y)) { p.mode = 'swim'; speed = 150; }
    else {
      p.mode = 'foot';
      // Roads are faster than cross-country; sprinting drains stamina.
      if (distToPolyline(p.x, p.y, ROADS) < 34) speed = 315;
      if (sprint && p.moving) { speed *= 1.55; p.stamina = Math.max(0, p.stamina - dt * 0.32); }
      else p.stamina = Math.min(1, p.stamina + dt * 0.22);
    }
    if (p.mode === 'swim' && !inWater(p.x, p.y)) p.mode = 'foot';

    let nx = p.x + mx * speed * dt;
    let ny = p.y + my * speed * dt;
    nx = Math.max(46, Math.min(WORLD.w - 46, nx));
    ny = Math.max(46, Math.min(WORLD.h - 46, ny));
    if (p.mode === 'raft') {
      // The raft only floats: refuse to beach it far from water.
      if (inWater(nx, ny) || nearBank(nx, ny)) { state.raft.x = nx; state.raft.y = ny; }
      if (p.moving) state.raft.angle = Math.atan2(my, mx);
      p.x = state.raft.x; p.y = state.raft.y;
    } else if (p.mode === 'balloon') {
      state.balloon.x = nx; state.balloon.y = ny;
      p.x = nx; p.y = ny;
    } else {
      [nx, ny] = collide(nx, ny, 24);
      p.x = nx; p.y = ny;
    }

    if (p.moving) {
      p.stepT -= dt;
      if (p.stepT <= 0) {
        p.stepT = p.mode === 'swim' || p.mode === 'raft' ? 0.55 : 0.34;
        if (p.mode === 'swim' || p.mode === 'raft') sfx.splash();
        else if (p.mode === 'foot') sfx.step();
      }
    }

    // Firefly pickups.
    for (const o of scenery.orbs) {
      if (!o.taken && Math.hypot(o.x - p.x, o.y - p.y) < 52 && p.mode !== 'balloon') {
        o.taken = true;
        state.fireflies += 1;
        sfx.collect(state.fireflies);
        burst(o.x, o.y, ['#ffd166', '#fff3d6'], 14);
      }
    }

    // Delivery: arrive at the target stop on foot (land the balloon first).
    const t = state.target;
    if (t && p.mode !== 'balloon' && Math.hypot(t.x - p.x, t.y + 40 - p.y) < 150) {
      deliver(t);
    }

    // Context prompt.
    state.prompt = '';
    if (p.mode === 'raft') state.prompt = '🛶 Poling the raft — E to step off at a bank';
    else if (p.mode === 'balloon') state.prompt = '🎈 Flying the balloon — E to land, then deliver on foot';
    else if (near(state.raft.x, state.raft.y, 130)) state.prompt = 'Press E to board the bamboo raft';
    else if (near(state.balloon.x, state.balloon.y, 170)) state.prompt = 'Press E to ride the hot-air balloon';
    else {
      for (const s of STOPS) {
        if (near(s.x, s.y + 60, 170)) { state.prompt = `Press E to chat with ${s.npc}`; break; }
      }
    }
  }

  // Camera: smooth follow, clamped so the valley edge never shows void.
  const lookX = state.phase === 'title' ? STOPS[0].x + 300 : p.x + p.face * 40;
  const lookY = state.phase === 'title' ? STOPS[0].y - 40 : p.y - 30;
  state.cam.x += (lookX - state.cam.x) * Math.min(1, dt * 4.2);
  state.cam.y += (lookY - state.cam.y) * Math.min(1, dt * 4.2);
  const halfW = view.w / state.zoom / 2, halfH = view.h / state.zoom / 2;
  state.cam.x = Math.max(halfW - 80, Math.min(WORLD.w - halfW + 80, state.cam.x));
  state.cam.y = Math.max(halfH - 80, Math.min(WORLD.h - halfH + 80, state.cam.y));
}

function frame(now) {
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000);
  frame.last = now;
  update(dt);
  ctx.fillStyle = '#2c4a3e';
  ctx.fillRect(0, 0, view.w, view.h);
  drawScene(ctx, view, state);
  if (state.phase === 'title') drawTitle(ctx, view, state);
  else {
    drawHud(ctx, view, state);
    if (state.mapOpen) drawFullMap(ctx, view, state);
    if (state.phase === 'won') drawWon(ctx, view, state);
  }
  
  requestAnimationFrame(frame);
}

// Screenshot poses (?shot=cover|river|balloon|map): deterministic scenes for
// the entry screenshots, each a real moment of play — same code, same world.
function applyShot(name) {
  state.phase = 'play';
  state.elapsed = 187;
  if (name === 'cover') {
    // Dawn of the route: panda outside the post office, village, gold trail
    // to the tea house, minimap and quest card all in frame.
    state.delivered = 0;
    state.fireflies = 3;
    state.player.x = 905; state.player.y = 2552;
    state.player.face = 1; state.player.moving = true;
    state.cam.x = 980; state.cam.y = 2560;
    state.zoom = 0.92;
    toast(STOPS[0].npc, STOPS[0].line, STOPS[0].color);
  } else if (name === 'river') {
    // Mid-route: poling the raft past the tea house toward Cherry Shrine.
    state.delivered = 1;
    state.fireflies = 9;
    state.elapsed = 264;
    state.raft.x = 1760; state.raft.y = 2090; state.raft.angle = 0.25;
    state.player.mode = 'raft';
    state.player.x = state.raft.x; state.player.y = state.raft.y;
    state.player.face = 1; state.player.moving = true;
    state.cam.x = 1900; state.cam.y = 2280;
    state.zoom = 0.92;
    toast(STOPS[1].npc, `${STOPS[1].line}  Next parcel: Cherry Shrine.`, STOPS[1].color);
  } else if (name === 'balloon') {
    // High over the pinewood: balloon, tower, snow peak in the distance.
    state.delivered = 6;
    state.fireflies = 17;
    state.elapsed = 412;
    state.balloon.x = 2760; state.balloon.y = 900;
    state.player.mode = 'balloon';
    state.player.x = state.balloon.x; state.player.y = state.balloon.y;
    state.player.face = -1;
    state.cam.x = 2760; state.cam.y = 880;
    state.zoom = 0.8;
    toast(STOPS[6].npc, STOPS[6].line, STOPS[6].color);
  } else if (name === 'map') {
    // The courier's parchment map, mid-route.
    state.delivered = 3;
    state.fireflies = 12;
    state.player.x = 3320; state.player.y = 2620;
    state.cam.x = 3320; state.cam.y = 2520;
    state.mapOpen = true;
  } else if (name === 'festival') {
    state.delivered = 7;
    state.fireflies = 21;
    state.elapsed = 538;
    state.player.x = 2420; state.player.y = 1900;
    state.player.face = 1; state.player.moving = true;
    state.cam.x = 2420; state.cam.y = 1760;
    state.zoom = 0.9;
    toast(STOPS[7].npc, `${STOPS[7].line}  Last parcel: Festival Plaza.`, STOPS[7].color);
  }
  state.time = 12.5;
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) applyShot(shot);

// Headless self-check hook: lets local verification drive the real game
// (start, walk, deliver, board vehicles) without a human at the keyboard.
window.__vale = {
  state,
  start: startRoute,
  interact,
  teleport(x, y) { state.player.x = x; state.player.y = y; },
  press(k) { keys.add(k); },
  release(k) { keys.delete(k); },
  step(seconds) {
    const n = Math.ceil(seconds * 60);
    for (let i = 0; i < n; i++) update(1 / 60);
  },
};


// ?test=1 runs a scripted playthrough in-page and reports JSON in the title:
// walk, deliver, raft, balloon, then every remaining stop to the festival.
if (new URLSearchParams(location.search).has('test')) {
  const log = [];
  const check = (name, ok) => log.push(`${name}:${ok ? 'ok' : 'FAIL'}`);
  startRoute();
  const x0 = state.player.x;
  keys.add('d'); window.__vale.step(2); keys.delete('d');
  check('walk', state.player.x > x0 + 200);
  window.__vale.teleport(STOPS[1].x, STOPS[1].y + 90);
  window.__vale.step(0.2);
  check('deliver1', state.delivered === 1);
  window.__vale.teleport(state.raft.x + 40, state.raft.y);
  interact();
  check('raft-board', state.player.mode === 'raft');
  keys.add('a'); window.__vale.step(1.5); keys.delete('a');
  check('raft-move', state.raft.x < 4180);
  window.__vale.teleport(state.balloon.x, state.balloon.y + 60);
  state.player.mode = 'foot';
  interact();
  check('balloon-board', state.player.mode === 'balloon');
  keys.add('a'); window.__vale.step(2); keys.delete('a');
  check('balloon-fly', state.balloon.x < 2480 - 300);
  interact();
  check('balloon-land', state.player.mode === 'foot');
  for (let i = 2; i <= 8; i++) {
    window.__vale.teleport(STOPS[i].x, STOPS[i].y + 90);
    window.__vale.step(0.2);
  }
  check('all-delivered', state.delivered === 8);
  check('festival-lit', state.festivalLit && state.phase === 'won');
  document.title = 'VALE-TEST ' + log.join(' ');
  if (statusEl) statusEl.textContent = document.title;
}

requestAnimationFrame(frame);
