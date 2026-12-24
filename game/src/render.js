// Rendering Lantern Vale: a painterly top-down valley. The ground (biomes,
// river, lake, roads, fields) is pre-rendered once to an offscreen canvas;
// trees, houses, landmarks, villagers and the panda are drawn each frame,
// sorted by depth, with long dusk shadows and glowing lanterns.
import { WORLD, STOPS, RIVER, LAKE, ROADS, biomeAt, rng } from './world.js';

const BIOME_FILL = {
  meadow: '#79b657', bamboo: '#4e9a51', pine: '#3e7d4e', cherry: '#8fbf6a',
  fields: '#a8c256', dunes: '#ecc987', snow: '#eef4f8',
};

function blob(ctx, x, y, r, color, alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rr = r * (0.78 + 0.3 * Math.sin(a * 3 + x * 0.01 + y * 0.013));
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.72;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}

function strokePath(ctx, line, width, color, dash) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash(dash || []);
  ctx.beginPath();
  ctx.moveTo(line[0][0], line[0][1]);
  for (let i = 1; i < line.length - 1; i++) {
    const mx = (line[i][0] + line[i + 1][0]) / 2;
    const my = (line[i][1] + line[i + 1][1]) / 2;
    ctx.quadraticCurveTo(line[i][0], line[i][1], mx, my);
  }
  ctx.lineTo(line[line.length - 1][0], line[line.length - 1][1]);
  ctx.stroke();
  ctx.setLineDash([]);
}

// Pre-render the ground at half scale; the camera blits the visible slice.
export function makeTerrain(scenery) {
  const S = 0.5;
  const cv = document.createElement('canvas');
  cv.width = WORLD.w * S;
  cv.height = WORLD.h * S;
  const ctx = cv.getContext('2d');
  ctx.scale(S, S);
  const rand = rng(777);

  // Base meadow, then soft biome washes.
  ctx.fillStyle = BIOME_FILL.meadow;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  for (let i = 0; i < 900; i++) {
    const x = rand() * WORLD.w, y = rand() * WORLD.h;
    blob(ctx, x, y, 120 + rand() * 260, BIOME_FILL[biomeAt(x, y)], 0.55);
  }
  // Grass texture flecks and dune ripples / snow sparkle.
  for (let i = 0; i < 9000; i++) {
    const x = rand() * WORLD.w, y = rand() * WORLD.h;
    const b = biomeAt(x, y);
    ctx.fillStyle = b === 'dunes' ? 'rgba(190,140,70,.35)'
      : b === 'snow' ? 'rgba(255,255,255,.8)'
      : rand() < 0.5 ? 'rgba(40,90,40,.25)' : 'rgba(210,240,170,.28)';
    ctx.fillRect(x, y, 3 + rand() * 7, 2 + rand() * 3);
  }
  // Golden crop fields in the south-east: striped rectangles.
  const fieldCols = ['#d9b84a', '#c9a83c', '#e5c95e', '#b5c256', '#a3b84b'];
  for (let i = 0; i < 26; i++) {
    const x = 2950 + rand() * 1650, y = 2150 + rand() * 1050;
    const w = 200 + rand() * 260, h = 130 + rand() * 170;
    ctx.fillStyle = fieldCols[i % fieldCols.length];
    ctx.globalAlpha = 0.85;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = '#6b7c2e';
    for (let lx = x + 14; lx < x + w; lx += 26) ctx.fillRect(lx, y, 5, h);
    ctx.globalAlpha = 1;
  }
  // Mountain shading along the north-east snow ridge and north rim.
  for (let i = 0; i < 46; i++) {
    const x = 3300 + rand() * 1450, y = rand() * 780;
    const r = 130 + rand() * 220;
    const g = ctx.createRadialGradient(x, y - r * 0.3, 10, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,.95)');
    g.addColorStop(0.55, 'rgba(205,222,235,.75)');
    g.addColorStop(1, 'rgba(205,222,235,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.66, 0, 0, Math.PI * 2); ctx.fill();
  }

  // River: sandy banks, teal water, pale centre current.
  strokePath(ctx, RIVER, 196, '#e6d29a');
  strokePath(ctx, RIVER, 168, '#3d9db8');
  strokePath(ctx, RIVER, 118, '#55b6cc');
  strokePath(ctx, RIVER, 46, 'rgba(190,240,250,.55)');
  // Mirror Lake.
  const lakeG = ctx.createRadialGradient(LAKE.x - 120, LAKE.y - 80, 60, LAKE.x, LAKE.y, LAKE.rx);
  lakeG.addColorStop(0, '#7fd0dd');
  lakeG.addColorStop(0.7, '#45a8c4');
  lakeG.addColorStop(1, '#2f86a8');
  ctx.fillStyle = '#e6d29a';
  ctx.beginPath(); ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx + 26, LAKE.ry + 22, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = lakeG;
  ctx.beginPath(); ctx.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, Math.PI * 2); ctx.fill();

  // Dirt roads over the grass, with a lighter worn centre.
  strokePath(ctx, ROADS, 54, '#c9a86a');
  strokePath(ctx, ROADS, 40, '#dcbf85');
  strokePath(ctx, ROADS, 5, 'rgba(150,115,70,.5)', [26, 30]);

  // Wooden bridges where the road crosses the river (near the tea house and
  // the lake dock): planks + rails drawn across the water.
  for (const [bx, by, ang] of [[1480, 2130, 0.5], [4040, 2160, -0.7], [2620, 2180, 0.35]]) {
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(ang);
    ctx.fillStyle = '#8a5a33';
    ctx.fillRect(-34, -105, 68, 210);
    ctx.fillStyle = '#a06a3c';
    for (let y = -100; y < 105; y += 18) ctx.fillRect(-32, y, 64, 12);
    ctx.fillStyle = '#6e4525';
    ctx.fillRect(-38, -105, 7, 210);
    ctx.fillRect(31, -105, 7, 210);
    ctx.restore();
  }

  // Plaza paving at the festival ground and a stone ring at each stop.
  for (const s of STOPS) {
    ctx.fillStyle = s.kind === 'festival' ? '#e8d8b0' : 'rgba(232,216,176,.8)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 46, s.kind === 'festival' ? 270 : 130, s.kind === 'festival' ? 185 : 92, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,130,85,.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 46, s.kind === 'festival' ? 225 : 104, s.kind === 'festival' ? 150 : 72, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Flowers baked in (they never move).
  for (const f of scenery.flowers) {
    ctx.fillStyle = f.c;
    ctx.beginPath(); ctx.arc(f.x, f.y, f.s, 0, Math.PI * 2); ctx.fill();
  }
  return cv;
}

// ---- entity painters (all take world coords, camera transform applied) ----

function shadow(ctx, x, y, rx, ry, alpha = 0.22) {
  ctx.fillStyle = `rgba(30,45,35,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x + rx * 0.55, y + ry * 0.4, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTree(ctx, t, time) {
  const sway = Math.sin(time * 1.1 + t.sway) * 2.2;
  shadow(ctx, t.x, t.y + 8, 30 * t.s, 11 * t.s);
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.scale(t.s, t.s);
  if (t.kind === 'bamboo') {
    for (let i = -2; i <= 2; i++) {
      ctx.strokeStyle = i % 2 ? '#3f8f4f' : '#57a85e';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(i * 8, 8);
      ctx.quadraticCurveTo(i * 9 + sway, -42, i * 11 + sway * 2, -84 - Math.abs(i) * -8);
      ctx.stroke();
      ctx.fillStyle = '#6fbf73';
      for (let j = 0; j < 4; j++) {
        const ly = -46 - j * 14, lx = i * 10 + sway * 1.6;
        ctx.beginPath();
        ctx.ellipse(lx + (j % 2 ? 10 : -10), ly, 11, 4, j % 2 ? 0.6 : -0.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (t.kind === 'pine' || t.kind === 'snowpine') {
    ctx.fillStyle = '#6e4525';
    ctx.fillRect(-5, -16, 10, 24);
    const layers = t.kind === 'snowpine' ? ['#2e6b4f', '#357a59', '#e8f2f7'] : ['#2e6b4f', '#357a59', '#3f8a64'];
    for (let i = 0; i < 3; i++) {
      const w = 46 - i * 11, y = -14 - i * 30;
      ctx.fillStyle = layers[i];
      ctx.beginPath();
      ctx.moveTo(-w + sway * (i + 1) * 0.5, y);
      ctx.lineTo(w + sway * (i + 1) * 0.5, y);
      ctx.lineTo(sway * (i + 1), y - 44);
      ctx.closePath();
      ctx.fill();
    }
  } else if (t.kind === 'palm') {
    ctx.strokeStyle = '#9a6b40';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.quadraticCurveTo(10, -40, 24 + sway, -74);
    ctx.stroke();
    ctx.strokeStyle = '#4e9a51';
    ctx.lineWidth = 6;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(24 + sway, -74);
      ctx.quadraticCurveTo(24 + sway + Math.cos(a) * 34, -74 + Math.sin(a) * 16 - 14,
        24 + sway + Math.cos(a) * 52, -74 + Math.sin(a) * 26 + 8);
      ctx.stroke();
    }
  } else {
    // Oak / cherry: trunk + clustered canopy blobs.
    ctx.fillStyle = '#6e4525';
    ctx.fillRect(-6, -20, 12, 30);
    const cols = t.kind === 'cherry'
      ? ['#f4a7c3', '#f8bfd4', '#ef8fb4', '#ffd9e6']
      : ['#3f7d3a', '#4e9142', '#5da34e', '#6fb45c'];
    const blobs = [[0, -58, 40], [-30, -42, 28], [30, -44, 29], [-12, -78, 27], [16, -80, 25]];
    blobs.forEach(([bx, by, r], i) => {
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath();
      ctx.arc(bx + sway, by, r, 0, Math.PI * 2);
      ctx.fill();
    });
    if (t.kind === 'cherry') {
      ctx.fillStyle = 'rgba(255,240,246,.85)';
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.arc(-34 + i * 11 + sway, -88 + (i % 3) * 16, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawHouse(ctx, h, time) {
  shadow(ctx, h.x, h.y + h.h / 2, h.w * 0.62, 16);
  ctx.save();
  ctx.translate(h.x, h.y);
  ctx.fillStyle = '#f3e5cf';
  ctx.fillRect(-h.w / 2, -h.h / 2, h.w, h.h);
  ctx.fillStyle = 'rgba(0,0,0,.08)';
  ctx.fillRect(-h.w / 2, h.h / 2 - 10, h.w, 10);
  // Roof: two slopes meeting at a ridge, with a warm dusk highlight.
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(-h.w / 2 - 12, -h.h / 2 + 6);
  ctx.lineTo(0, -h.h / 2 - 34);
  ctx.lineTo(h.w / 2 + 12, -h.h / 2 + 6);
  ctx.lineTo(h.w / 2, -h.h / 2 + 20);
  ctx.lineTo(-h.w / 2, -h.h / 2 + 20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,220,170,.35)';
  ctx.beginPath();
  ctx.moveTo(0, -h.h / 2 - 34);
  ctx.lineTo(h.w / 2 + 12, -h.h / 2 + 6);
  ctx.lineTo(h.w / 2, -h.h / 2 + 20);
  ctx.lineTo(0, -h.h / 2 - 18);
  ctx.closePath();
  ctx.fill();
  // Door + glowing windows.
  ctx.fillStyle = '#6e4525';
  ctx.fillRect(-9, h.h / 2 - 30, 18, 30);
  const flicker = 0.85 + Math.sin(time * 3 + h.seed * 20) * 0.15;
  ctx.fillStyle = `rgba(255,196,86,${flicker})`;
  ctx.fillRect(-h.w / 2 + 12, -6, 15, 15);
  ctx.fillRect(h.w / 2 - 27, -6, 15, 15);
  ctx.restore();
}

function lantern(ctx, x, y, r, color, time, phase = 0) {
  const glow = ctx.createRadialGradient(x, y, 1, x, y, r * 3.4);
  glow.addColorStop(0, 'rgba(255,205,110,.75)');
  glow.addColorStop(1, 'rgba(255,205,110,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, Math.PI * 2); ctx.fill();
  const bob = Math.sin(time * 2 + phase) * 1.6;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y + bob, r * 0.78, r, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,.9)';
  ctx.beginPath(); ctx.ellipse(x, y + bob, r * 0.42, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(x - r * 0.4, y + bob - r - 3, r * 0.8, 4);
  ctx.fillRect(x - r * 0.4, y + bob + r - 1, r * 0.8, 4);
}

function drawLandmark(ctx, s, time, lit) {
  const { x, y } = s;
  shadow(ctx, x, y + 44, 86, 22, 0.26);
  ctx.save();
  ctx.translate(x, y);
  if (s.kind === 'post' || s.kind === 'tea') {
    ctx.fillStyle = '#f7ead2';
    ctx.fillRect(-72, -38, 144, 88);
    ctx.fillStyle = s.kind === 'post' ? '#c75146' : '#2a9d8f';
    ctx.beginPath();
    ctx.moveTo(-88, -34); ctx.lineTo(0, -92); ctx.lineTo(88, -34); ctx.lineTo(72, -16); ctx.lineTo(-72, -16);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff8ea';
    ctx.fillRect(-46, -78, 92, 30);
    ctx.fillStyle = '#5b3a24';
    ctx.font = 'bold 19px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(s.kind === 'post' ? 'PANDA POST' : 'TEA HOUSE', 0, -56);
    ctx.fillStyle = '#6e4525';
    ctx.fillRect(-14, 8, 28, 42);
    ctx.fillStyle = 'rgba(255,196,86,.95)';
    ctx.fillRect(-58, -2, 22, 22); ctx.fillRect(36, -2, 22, 22);
    // Parcel crates stacked by the door.
    ctx.fillStyle = '#c98d54';
    ctx.fillRect(48, 24, 30, 26); ctx.fillRect(54, -2, 24, 24);
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3;
    ctx.strokeRect(48, 24, 30, 26); ctx.strokeRect(54, -2, 24, 24);
  } else if (s.kind === 'shrine') {
    // Vermilion torii gate + little shrine.
    ctx.fillStyle = '#d64541';
    ctx.fillRect(-64, -88, 16, 138); ctx.fillRect(48, -88, 16, 138);
    ctx.fillRect(-86, -104, 172, 18); ctx.fillRect(-70, -66, 140, 12);
    ctx.fillStyle = '#f7ead2';
    ctx.fillRect(-42, -6, 84, 56);
    ctx.fillStyle = '#8c3b34';
    ctx.beginPath();
    ctx.moveTo(-56, -4); ctx.lineTo(0, -48); ctx.lineTo(56, -4); ctx.closePath(); ctx.fill();
    // Stone fox statues.
    for (const fx of [-92, 92]) {
      ctx.fillStyle = '#b9c0c7';
      ctx.beginPath(); ctx.ellipse(fx, 34, 17, 22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(fx, 6, 13, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(fx - 12, -2); ctx.lineTo(fx - 6, -20); ctx.lineTo(fx - 1, -4);
      ctx.moveTo(fx + 12, -2); ctx.lineTo(fx + 6, -20); ctx.lineTo(fx + 1, -4);
      ctx.fill();
    }
  } else if (s.kind === 'windmill') {
    ctx.fillStyle = '#efe3cb';
    ctx.beginPath();
    ctx.moveTo(-44, 52); ctx.lineTo(-28, -78); ctx.lineTo(28, -78); ctx.lineTo(44, 52);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a9713f';
    ctx.beginPath();
    ctx.moveTo(-36, -76); ctx.lineTo(0, -112); ctx.lineTo(36, -76); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#6e4525';
    ctx.fillRect(-12, 14, 24, 38);
    ctx.fillStyle = 'rgba(255,196,86,.95)';
    ctx.fillRect(-9, -44, 18, 18);
    // Rotating sails.
    ctx.save();
    ctx.translate(0, -70);
    ctx.rotate(time * 0.55);
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = '#f8f1de';
      ctx.fillRect(6, -96, 26, 88);
      ctx.strokeStyle = '#a9713f'; ctx.lineWidth = 3;
      ctx.strokeRect(6, -96, 26, 88);
      ctx.beginPath(); ctx.moveTo(6, -52); ctx.lineTo(32, -52); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#6e4525';
    ctx.beginPath(); ctx.arc(0, -70, 9, 0, Math.PI * 2); ctx.fill();
  } else if (s.kind === 'dock') {
    // Wooden pier into the lake + crates and a moored sail boat.
    ctx.fillStyle = '#8a5a33';
    ctx.fillRect(-16, 0, 32, 150);
    ctx.fillStyle = '#a06a3c';
    for (let py = 4; py < 150; py += 17) ctx.fillRect(-16, py, 32, 11);
    ctx.fillStyle = '#6e4525';
    for (const py of [26, 76, 126]) { ctx.fillRect(-24, py, 8, 26); ctx.fillRect(16, py, 8, 26); }
    ctx.fillStyle = '#c98d54';
    ctx.fillRect(-72, 6, 34, 30); ctx.fillRect(-64, -22, 28, 26);
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3;
    ctx.strokeRect(-72, 6, 34, 30); ctx.strokeRect(-64, -22, 28, 26);
    // Sail boat bobbing.
    const bob = Math.sin(time * 1.4) * 4;
    ctx.save();
    ctx.translate(96, 96 + bob);
    ctx.fillStyle = '#38618c';
    ctx.beginPath();
    ctx.moveTo(-52, 0); ctx.lineTo(52, 0); ctx.lineTo(34, 26); ctx.lineTo(-34, 26);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -92); ctx.stroke();
    ctx.fillStyle = '#fff6e3';
    ctx.beginPath();
    ctx.moveTo(4, -90); ctx.lineTo(4, -8); ctx.lineTo(46, -8);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.moveTo(-4, -84); ctx.lineTo(-4, -10); ctx.lineTo(-34, -10);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (s.kind === 'observatory') {
    ctx.fillStyle = '#dfe9f2';
    ctx.fillRect(-52, -34, 104, 86);
    ctx.fillStyle = '#8ecae6';
    ctx.beginPath(); ctx.arc(0, -34, 54, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#5b7d99';
    ctx.fillRect(-7, -96, 14, 34);
    // Telescope poking from the dome slot.
    ctx.save();
    ctx.translate(16, -74);
    ctx.rotate(-0.62);
    ctx.fillStyle = '#e9c46a';
    ctx.fillRect(0, -9, 74, 18);
    ctx.fillStyle = '#b0892e';
    ctx.fillRect(62, -12, 14, 24);
    ctx.restore();
    ctx.fillStyle = '#46617a';
    ctx.fillRect(-13, 12, 26, 40);
    ctx.fillStyle = 'rgba(255,220,150,.95)';
    ctx.fillRect(-40, -12, 18, 18); ctx.fillRect(24, -12, 18, 18);
    // Snow drifts.
    ctx.fillStyle = '#ffffff';
    for (const [dx, r] of [[-72, 30], [70, 36], [0, 44]]) {
      ctx.beginPath(); ctx.ellipse(dx, 52, r, r * 0.36, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (s.kind === 'tower') {
    // Stone tower with a spiral stair hint and a wooden dock ring on top.
    ctx.fillStyle = '#a8a29a';
    ctx.fillRect(-40, -118, 80, 170);
    ctx.fillStyle = '#8f897f';
    for (let ry = -104; ry < 44; ry += 24) ctx.fillRect(-40, ry, 80, 5);
    for (let i = 0; i < 14; i++) ctx.fillRect(-34 + (i % 4) * 20, -96 + i * 10, 12, 4);
    ctx.fillStyle = '#7c766b';
    ctx.fillRect(-52, -134, 104, 20);
    ctx.fillStyle = '#a06a3c';
    ctx.fillRect(-64, -148, 128, 14);
    ctx.fillStyle = '#46617a';
    ctx.beginPath();
    ctx.moveTo(-14, 52); ctx.lineTo(-14, 8); ctx.quadraticCurveTo(0, -6, 14, 8); ctx.lineTo(14, 52);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,220,150,.95)';
    ctx.fillRect(-9, -84, 18, 24);
    // Banner.
    ctx.strokeStyle = '#5b3a24'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(40, -134); ctx.lineTo(40, -176); ctx.stroke();
    ctx.fillStyle = '#9b5de5';
    const wave = Math.sin(time * 3) * 5;
    ctx.beginPath();
    ctx.moveTo(40, -176); ctx.quadraticCurveTo(66, -170 + wave, 88, -162 + wave);
    ctx.quadraticCurveTo(64, -154 + wave, 40, -150);
    ctx.closePath(); ctx.fill();
  } else if (s.kind === 'caravan') {
    // Striped tents, camels, crates and a campfire.
    for (const [tx, ty, c1] of [[-86, 6, '#e07a5f'], [0, -26, '#2a9d8f'], [88, 10, '#e9c46a']]) {
      ctx.fillStyle = '#f3e5cf';
      ctx.beginPath();
      ctx.moveTo(tx - 56, ty + 44); ctx.lineTo(tx, ty - 52); ctx.lineTo(tx + 56, ty + 44);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = c1;
      ctx.beginPath();
      ctx.moveTo(tx - 34, ty + 8); ctx.lineTo(tx, ty - 52); ctx.lineTo(tx + 34, ty + 8);
      ctx.lineTo(tx + 20, ty + 8); ctx.lineTo(tx, ty - 30); ctx.lineTo(tx - 20, ty + 8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5b3a24';
      ctx.beginPath();
      ctx.moveTo(tx - 13, ty + 44); ctx.lineTo(tx, ty + 6); ctx.lineTo(tx + 13, ty + 44);
      ctx.closePath(); ctx.fill();
    }
    // Camel silhouette.
    ctx.save();
    ctx.translate(-150, 66);
    ctx.fillStyle = '#c98d54';
    ctx.beginPath(); ctx.ellipse(0, 0, 38, 19, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-8, -18, 15, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(14, -16, 13, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c98d54'; ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(32, -8); ctx.quadraticCurveTo(48, -30, 56, -44); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(60, -46, 12, 8, 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 8;
    for (const lx of [-26, -12, 18, 30]) {
      ctx.beginPath(); ctx.moveTo(lx, 12); ctx.lineTo(lx, 44); ctx.stroke();
    }
    ctx.fillStyle = '#9b5de5';
    ctx.fillRect(-22, -26, 34, 12);
    ctx.restore();
    // Campfire.
    const fl = 1 + Math.sin(time * 9) * 0.18;
    ctx.fillStyle = '#6e4525';
    ctx.fillRect(-24, 74, 48, 8);
    ctx.fillStyle = '#f4842c';
    ctx.beginPath(); ctx.ellipse(0, 62, 15 * fl, 24 * fl, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.ellipse(0, 68, 8 * fl, 14 * fl, 0, 0, Math.PI * 2); ctx.fill();
  } else if (s.kind === 'festival') {
    // The great lantern tree at the plaza heart.
    ctx.fillStyle = '#5b3a24';
    ctx.beginPath();
    ctx.moveTo(-16, 56); ctx.quadraticCurveTo(-8, -30, -30, -86);
    ctx.lineTo(-12, -92); ctx.quadraticCurveTo(0, -40, 4, 56);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5b3a24'; ctx.lineWidth = 13; ctx.lineCap = 'round';
    for (const [ex, ey] of [[-118, -128], [-58, -164], [30, -176], [104, -140], [128, -86]]) {
      ctx.beginPath();
      ctx.moveTo(0, -70);
      ctx.quadraticCurveTo(ex * 0.5, ey * 0.72, ex, ey);
      ctx.stroke();
    }
    const cols = ['#3f7d3a', '#4e9142', '#5da34e'];
    [[0, -150, 104], [-96, -118, 66], [96, -122, 68], [-40, -196, 62], [52, -198, 60]].forEach(([bx, by, r], i) => {
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
    });
    // Strung lanterns: dim until the festival is lit.
    const lcols = ['#e4572e', '#ffb703', '#ef7aa5', '#2a9d8f', '#9b5de5'];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const lx = Math.cos(a) * (86 + (i % 3) * 26);
      const ly = -148 + Math.sin(a) * 62 + (i % 2) * 16;
      if (lit) lantern(ctx, lx, ly, 13, lcols[i % lcols.length], time, i * 1.3);
      else {
        ctx.fillStyle = lcols[i % lcols.length];
        ctx.globalAlpha = 0.55;
        ctx.beginPath(); ctx.ellipse(lx, ly, 10, 13, 0, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
    // Festival stalls with striped awnings.
    for (const [sx, c1] of [[-238, '#e4572e'], [238, '#2a9d8f'], [-238, '#9b5de5'], [238, '#ffb703']]) {
      const sy = c1 === '#9b5de5' || c1 === '#ffb703' ? 128 : -18;
      ctx.fillStyle = '#f3e5cf';
      ctx.fillRect(sx - 46, sy, 92, 52);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = i % 2 ? '#fff6e3' : c1;
        ctx.fillRect(sx - 52 + i * 18, sy - 22, 18, 24);
      }
      ctx.fillStyle = 'rgba(255,196,86,.9)';
      ctx.fillRect(sx - 30, sy + 16, 16, 16);
      ctx.fillRect(sx + 14, sy + 16, 16, 16);
    }
  }
  ctx.restore();
  // Name sign under every landmark so screenshots read as places, not blobs.
  ctx.font = 'bold 21px Georgia, serif';
  ctx.textAlign = 'center';
  const label = s.short;
  const w = ctx.measureText(label).width + 30;
  ctx.fillStyle = 'rgba(43,32,24,.72)';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y + 66, w, 32, 9);
  ctx.fill();
  ctx.fillStyle = '#ffe9bd';
  ctx.fillText(label, x, y + 89);
}

function drawVillager(ctx, v, time) {
  const moving = v.wait <= 0;
  const bob = moving ? Math.abs(Math.sin(time * 9 + v.phase)) * 3 : Math.sin(time * 2 + v.phase) * 1;
  shadow(ctx, v.x, v.y + 16, 15, 6, 0.2);
  ctx.save();
  ctx.translate(v.x, v.y - bob);
  ctx.fillStyle = v.coat;
  ctx.beginPath(); ctx.ellipse(0, 2, 13, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = v.skin;
  ctx.beginPath(); ctx.arc(0, -20, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3b2a20';
  ctx.beginPath(); ctx.arc(0, -25, 11, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2018';
  ctx.beginPath(); ctx.arc(-4, -19, 1.8, 0, Math.PI * 2); ctx.arc(4, -19, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawAnimal(ctx, a, time) {
  const graze = Math.sin(time * 0.9 + a.phase) > 0.2;
  shadow(ctx, a.x, a.y + 14, 20, 7, 0.18);
  ctx.save();
  ctx.translate(a.x, a.y);
  ctx.scale(a.flip, 1);
  if (a.kind === 'deer') {
    ctx.fillStyle = '#b07a45';
    ctx.beginPath(); ctx.ellipse(0, 0, 26, 15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#b07a45'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(20, -6); ctx.lineTo(32, graze ? 8 : -24); ctx.stroke();
    ctx.fillStyle = '#c08a52';
    ctx.beginPath(); ctx.ellipse(36, graze ? 12 : -28, 11, 8, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e8dcc4'; ctx.lineWidth = 3;
    if (!graze) {
      ctx.beginPath();
      ctx.moveTo(32, -34); ctx.lineTo(26, -50); ctx.moveTo(28, -42); ctx.lineTo(18, -46);
      ctx.moveTo(38, -34); ctx.lineTo(38, -52); ctx.moveTo(38, -44); ctx.lineTo(48, -50);
      ctx.stroke();
    }
    ctx.strokeStyle = '#9a6b40'; ctx.lineWidth = 6;
    for (const lx of [-16, -6, 12, 20]) {
      ctx.beginPath(); ctx.moveTo(lx, 10); ctx.lineTo(lx, 30); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    for (const [sx, sy] of [[-12, -6], [2, -2], [-2, -10]]) {
      ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill();
    }
  } else if (a.kind === 'fox') {
    ctx.fillStyle = '#e07a3f';
    ctx.beginPath(); ctx.ellipse(0, 2, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(24, -8, 11, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(16, -16); ctx.lineTo(18, -28); ctx.lineTo(24, -17);
    ctx.moveTo(26, -17); ctx.lineTo(32, -27); ctx.lineTo(33, -14);
    ctx.fill();
    ctx.fillStyle = '#fff3e0';
    ctx.beginPath(); ctx.ellipse(31, -4, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e07a3f';
    ctx.beginPath(); ctx.ellipse(-28, 0, 16, 8, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3e0';
    ctx.beginPath(); ctx.ellipse(-40, -6, 8, 6, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c25e2a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    for (const lx of [-12, 12]) {
      ctx.beginPath(); ctx.moveTo(lx, 10); ctx.lineTo(lx, 26); ctx.stroke();
    }
  } else {
    // Crane standing in the shallows.
    ctx.strokeStyle = '#5b6b73'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-3, 8); ctx.lineTo(-3, 32); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(5, 8); ctx.lineTo(9, 32); ctx.stroke();
    ctx.fillStyle = '#f4f7f9';
    ctx.beginPath(); ctx.ellipse(0, 0, 24, 13, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f4f7f9'; ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(18, -6);
    ctx.quadraticCurveTo(32, -22, 30, graze ? -2 : -36);
    ctx.stroke();
    ctx.fillStyle = '#f4f7f9';
    ctx.beginPath(); ctx.arc(30, graze ? 2 : -38, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.arc(30, graze ? -3 : -43, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f4a261';
    ctx.beginPath();
    ctx.moveTo(37, graze ? 2 : -38); ctx.lineTo(52, graze ? 6 : -34); ctx.lineTo(37, graze ? 6 : -33);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2e3a42';
    ctx.beginPath(); ctx.ellipse(-16, -2, 12, 7, -0.4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// The panda courier: white body, black ears and eye patches, a red scarf that
// streams behind, a parcel backpack and a lit lantern on a stick.
export function drawPanda(ctx, p, time) {
  const hop = p.hopT > 0 ? Math.sin((0.42 - p.hopT) / 0.42 * Math.PI) * 26 : 0;
  const bob = p.moving ? Math.abs(Math.sin(time * 11)) * 4 : Math.sin(time * 2.2) * 1.4;
  const swim = p.mode === 'swim';
  shadow(ctx, p.x, p.y + 26, 26, 10, p.mode === 'balloon' ? 0.12 : 0.25);
  if (swim) {
    ctx.strokeStyle = 'rgba(220,250,255,.8)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 2; i++) {
      const r = 30 + ((time * 26 + i * 17) % 34);
      ctx.globalAlpha = 0.7 - r / 90;
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 16, r, r * 0.36, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.save();
  ctx.translate(p.x, p.y - bob - hop);
  ctx.scale(p.face * (p.scale || 1), p.scale || 1);
  // Streaming scarf tail.
  const wave = Math.sin(time * 7) * 6;
  ctx.fillStyle = '#d64541';
  ctx.beginPath();
  ctx.moveTo(-8, -34);
  ctx.quadraticCurveTo(-38, -30 + wave, -58 - (p.moving ? 16 : 0), -16 + wave * 1.6);
  ctx.quadraticCurveTo(-36, -12 + wave, -8, -20);
  ctx.closePath(); ctx.fill();
  // Feet.
  if (!swim) {
    ctx.fillStyle = '#2b2b30';
    const step = p.moving ? Math.sin(time * 11) * 9 : 0;
    ctx.beginPath(); ctx.ellipse(-11 + step, 26, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(11 - step, 26, 10, 7, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Body + parcel backpack.
  ctx.fillStyle = '#fdfdf8';
  ctx.beginPath(); ctx.ellipse(0, 0, 27, 31, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#c98d54';
  ctx.fillRect(-30, -26, 20, 34);
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 3;
  ctx.strokeRect(-30, -26, 20, 34);
  ctx.beginPath(); ctx.moveTo(-30, -9); ctx.lineTo(-10, -9); ctx.stroke();
  lantern(ctx, -20, -38, 9, '#ffb703', time, 2);
  // Arms.
  ctx.fillStyle = '#2b2b30';
  const swing = p.moving ? Math.sin(time * 11) * 8 : 0;
  ctx.beginPath(); ctx.ellipse(24, 2 + swing * 0.4, 9, 16, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-24, 4 - swing * 0.4, 9, 15, 0.5, 0, Math.PI * 2); ctx.fill();
  // Head.
  ctx.fillStyle = '#fdfdf8';
  ctx.beginPath(); ctx.arc(2, -42, 25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2b30';
  ctx.beginPath(); ctx.arc(-16, -62, 10, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(20, -62, 10, 0, Math.PI * 2); ctx.fill();
  // Eye patches + eyes + nose.
  ctx.save();
  ctx.translate(2, -42);
  ctx.rotate(0.5);
  ctx.beginPath(); ctx.ellipse(-11, -2, 7, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.translate(2, -42);
  ctx.rotate(-0.5);
  ctx.beginPath(); ctx.ellipse(11, -2, 7, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(-7, -45, 3.4, 0, Math.PI * 2); ctx.arc(11, -45, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2b2b30';
  ctx.beginPath(); ctx.arc(-6, -45, 1.9, 0, Math.PI * 2); ctx.arc(12, -45, 1.9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(2, -33, 4.6, 3.4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2b2b30'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(2, -29, 6, 0.25, Math.PI - 0.25); ctx.stroke();
  // Scarf wrap.
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.ellipse(0, -20, 22, 9, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffb703';
  ctx.beginPath(); ctx.arc(14, -18, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function drawRaft(ctx, r, time, occupied) {
  const bob = Math.sin(time * 1.6 + r.x * 0.01) * 3;
  ctx.save();
  ctx.translate(r.x, r.y + bob);
  ctx.rotate(r.angle);
  ctx.strokeStyle = 'rgba(220,250,255,.65)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, 8, 74, 30, 0, 0, Math.PI * 2); ctx.stroke();
  // Bamboo poles lashed together.
  for (let i = -3; i <= 3; i++) {
    ctx.fillStyle = i % 2 ? '#7fae56' : '#93c168';
    ctx.beginPath();
    ctx.roundRect(-64, i * 13 - 6, 128, 12, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(70,110,50,.55)';
    for (const jx of [-38, 0, 38]) ctx.fillRect(jx, i * 13 - 6, 4, 12);
  }
  ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-46, -46); ctx.lineTo(-46, 46); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(46, -46); ctx.lineTo(46, 46); ctx.stroke();
  // Little mast with a pennant + lantern pole.
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(-8, -86); ctx.stroke();
  ctx.fillStyle = '#e4572e';
  const wave = Math.sin(time * 4) * 4;
  ctx.beginPath();
  ctx.moveTo(-8, -86); ctx.quadraticCurveTo(22, -80 + wave, 44, -72 + wave);
  ctx.quadraticCurveTo(20, -66 + wave, -8, -64);
  ctx.closePath(); ctx.fill();
  lantern(ctx, 52, -34, 11, '#ffb703', time, 1);
  ctx.strokeStyle = '#6e4525'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(52, 6); ctx.lineTo(52, -24); ctx.stroke();
  ctx.restore();
  if (!occupied) {
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(43,32,24,.7)';
    ctx.beginPath(); ctx.roundRect(r.x - 62, r.y - 108, 124, 27, 8); ctx.fill();
    ctx.fillStyle = '#ffe9bd';
    ctx.fillText('Bamboo Raft · E', r.x, r.y - 89);
  }
}

export function drawBalloon(ctx, b, time, occupied) {
  const lift = occupied ? 118 + Math.sin(time * 1.3) * 7 : 34;
  shadow(ctx, b.x, b.y + 30, occupied ? 62 : 44, occupied ? 20 : 15, occupied ? 0.16 : 0.22);
  const topY = b.y - lift;
  ctx.strokeStyle = 'rgba(91,58,36,.85)';
  ctx.lineWidth = 3;
  for (const dx of [-30, -10, 10, 30]) {
    ctx.beginPath();
    ctx.moveTo(b.x + dx, topY + 66);
    ctx.lineTo(b.x + dx * 0.55, topY + 118);
    ctx.stroke();
  }
  // Striped envelope.
  const stripes = ['#e4572e', '#ffb703', '#2a9d8f', '#fff3d6', '#9b5de5', '#fff3d6', '#2a9d8f', '#ffb703'];
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(b.x, topY, 84, 76, 0, 0, Math.PI * 2);
  ctx.clip();
  stripes.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(b.x - 84 + i * 21, topY - 80, 21, 160);
  });
  const shade = ctx.createRadialGradient(b.x - 34, topY - 38, 12, b.x, topY, 96);
  shade.addColorStop(0, 'rgba(255,255,255,.5)');
  shade.addColorStop(0.6, 'rgba(255,255,255,0)');
  shade.addColorStop(1, 'rgba(60,30,60,.32)');
  ctx.fillStyle = shade;
  ctx.fillRect(b.x - 90, topY - 82, 180, 164);
  ctx.restore();
  ctx.strokeStyle = 'rgba(91,58,36,.5)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(b.x, topY, 84, 76, 0, 0, Math.PI * 2); ctx.stroke();
  // Basket.
  ctx.fillStyle = '#a06a3c';
  ctx.beginPath();
  ctx.moveTo(b.x - 30, topY + 116);
  ctx.lineTo(b.x + 30, topY + 116);
  ctx.lineTo(b.x + 22, topY + 152);
  ctx.lineTo(b.x - 22, topY + 152);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#7c5228'; ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(b.x - 28 + i * 3, topY + 126 + i * 10);
    ctx.lineTo(b.x + 28 - i * 3, topY + 126 + i * 10);
    ctx.stroke();
  }
  lantern(ctx, b.x - 40, topY + 96, 10, '#ffb703', time, 3);
  lantern(ctx, b.x + 40, topY + 96, 10, '#ef7aa5', time, 5);
  if (!occupied) {
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(43,32,24,.7)';
    ctx.beginPath(); ctx.roundRect(b.x - 82, topY - 118, 164, 27, 8); ctx.fill();
    ctx.fillStyle = '#ffe9bd';
    ctx.fillText('Hot-Air Balloon · E', b.x, topY - 99);
  }
  return topY + 118; // basket rim y, where the panda stands
}

// Main scene draw. `state` comes from main.js.
export function drawScene(ctx, view, state) {
  const { cam, zoom, time } = state;
  const W = view.w, H = view.h;
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-cam.x, -cam.y);
  const vx0 = cam.x - W / zoom / 2 - 160, vx1 = cam.x + W / zoom / 2 + 160;
  const vy0 = cam.y - H / zoom / 2 - 200, vy1 = cam.y + H / zoom / 2 + 160;
  const visible = (x, y) => x > vx0 && x < vx1 && y > vy0 && y < vy1;

  // Ground slice from the pre-rendered terrain (half scale).
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(state.terrain, 0, 0, WORLD.w, WORLD.h);

  // Animated water sparkle over river and lake.
  ctx.fillStyle = 'rgba(230,252,255,.75)';
  for (let i = 0; i < 60; i++) {
    const t = (i * 0.618 + time * 0.012) % 1;
    const seg = Math.min(RIVER.length - 2, (t * (RIVER.length - 1)) | 0);
    const f = t * (RIVER.length - 1) - seg;
    const x = RIVER[seg][0] + (RIVER[seg + 1][0] - RIVER[seg][0]) * f + Math.sin(i * 7.3) * 42;
    const y = RIVER[seg][1] + (RIVER[seg + 1][1] - RIVER[seg][1]) * f + Math.cos(i * 5.1) * 30;
    if (visible(x, y)) ctx.fillRect(x, y, 16 + (i % 4) * 6, 3);
  }

  // Gold route: dotted trail from the panda to the current delivery stop,
  // bending through the road's waypoints so it reads as a journey.
  if (state.target && state.phase === 'play') {
    const pts = [[state.player.x, state.player.y]];
    const from = Math.min(state.routeIdx, ROADS.length - 1);
    for (let i = from; i < ROADS.length; i++) {
      pts.push(ROADS[i]);
      if (Math.hypot(ROADS[i][0] - state.target.x, ROADS[i][1] - state.target.y) < 60) break;
    }
    pts.push([state.target.x, state.target.y + 30]);
    ctx.strokeStyle = 'rgba(255,183,3,.9)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.setLineDash([2, 26]);
    ctx.lineDashOffset = -time * 46;
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Beacon pillar of light over the target.
    const tx = state.target.x, ty = state.target.y;
    const beam = ctx.createLinearGradient(tx, ty - 340, tx, ty + 40);
    beam.addColorStop(0, 'rgba(255,214,110,0)');
    beam.addColorStop(1, 'rgba(255,214,110,.5)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(tx - 16, ty - 340); ctx.lineTo(tx + 16, ty - 340);
    ctx.lineTo(tx + 58, ty + 44); ctx.lineTo(tx - 58, ty + 44);
    ctx.closePath(); ctx.fill();
    const pulse = 1 + Math.sin(time * 3) * 0.12;
    ctx.strokeStyle = 'rgba(255,183,3,.95)';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(tx, ty + 44, 74 * pulse, 30 * pulse, 0, 0, Math.PI * 2); ctx.stroke();
    lantern(ctx, tx, ty - 150 + Math.sin(time * 2) * 8, 22, '#ffb703', time, 0);
  }

  // Click waypoint flag.
  if (state.waypoint) {
    const { x, y } = state.waypoint;
    ctx.strokeStyle = '#5b3a24'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 54); ctx.stroke();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.moveTo(x, y - 54); ctx.lineTo(x + 34, y - 44); ctx.lineTo(x, y - 34);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(228,87,46,.8)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(x, y, 18 + Math.sin(time * 4) * 4, 8, 0, 0, Math.PI * 2); ctx.stroke();
  }

  // Collectible firefly orbs.
  for (const o of state.scenery.orbs) {
    if (o.taken || !visible(o.x, o.y)) continue;
    const bobY = o.y + Math.sin(time * 2.4 + o.phase) * 7;
    lantern(ctx, o.x, bobY, 10, '#ffd166', time, o.phase);
  }

  // Depth-sorted entities.
  const ents = [];
  for (const t of state.scenery.trees) if (visible(t.x, t.y)) ents.push({ y: t.y + 10, draw: () => drawTree(ctx, t, time) });
  for (const r of state.scenery.rocks) {
    if (!visible(r.x, r.y)) continue;
    ents.push({
      y: r.y + 8,
      draw: () => {
        shadow(ctx, r.x, r.y + 8, 26 * r.s, 9 * r.s);
        ctx.fillStyle = r.snow ? '#c7d5df' : '#9aa0a3';
        ctx.beginPath(); ctx.ellipse(r.x, r.y, 26 * r.s, 19 * r.s, r.rot, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = r.snow ? '#ffffff' : '#b4babb';
        ctx.beginPath(); ctx.ellipse(r.x - 7 * r.s, r.y - 8 * r.s, 15 * r.s, 10 * r.s, r.rot, 0, Math.PI * 2); ctx.fill();
      },
    });
  }
  for (const h of state.scenery.houses) if (visible(h.x, h.y)) ents.push({ y: h.y + h.h / 2, draw: () => drawHouse(ctx, h, time) });
  for (const s of STOPS) if (visible(s.x, s.y)) ents.push({ y: s.y + 52, draw: () => drawLandmark(ctx, s, time, state.festivalLit) });
  for (const v of state.scenery.villagers) if (visible(v.x, v.y)) ents.push({ y: v.y + 18, draw: () => drawVillager(ctx, v, time) });
  for (const a of state.scenery.animals) if (visible(a.x, a.y)) ents.push({ y: a.y + 30, draw: () => drawAnimal(ctx, a, time) });
  if (visible(state.raft.x, state.raft.y)) {
    ents.push({ y: state.raft.y + 20, draw: () => drawRaft(ctx, state.raft, time, state.player.mode === 'raft') });
  }
  if (visible(state.balloon.x, state.balloon.y)) {
    ents.push({ y: state.balloon.y + 40, draw: () => drawBalloon(ctx, state.balloon, time, state.player.mode === 'balloon') });
  }
  const p = state.player;
  ents.push({
    y: p.mode === 'balloon' ? p.y + 90 : p.y + 28,
    draw: () => {
      if (p.mode === 'balloon') {
        // Panda peeking over the basket rim.
        const rimY = state.balloon.y - 118 + 118;
        drawPanda(ctx, { ...p, x: state.balloon.x, y: rimY - 30, moving: false, scale: 0.82 }, time);
      } else if (p.mode === 'raft') {
        drawPanda(ctx, { ...p, x: state.raft.x, y: state.raft.y - 8, moving: p.moving }, time);
      } else {
        drawPanda(ctx, p, time);
      }
    },
  });
  ents.sort((a, b) => a.y - b.y);
  for (const e of ents) e.draw();

  // Delivery burst particles + floating hearts/stars.
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.age / pt.life);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Drifting cloud shadows + ambient fireflies near the ground.
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 977 + time * 26) % (WORLD.w + 700)) - 350;
    const cy = 300 + (i * 463) % (WORLD.h - 600);
    if (!visible(cx, cy)) continue;
    ctx.fillStyle = 'rgba(40,60,80,.13)';
    ctx.beginPath(); ctx.ellipse(cx, cy, 240, 86, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 130, cy + 24, 160, 62, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Dusk grade: warm horizon glow up top, deep teal vignette at the edges.
  const grade = ctx.createLinearGradient(0, 0, 0, H);
  grade.addColorStop(0, 'rgba(255,150,90,.14)');
  grade.addColorStop(0.45, 'rgba(255,150,90,0)');
  grade.addColorStop(1, 'rgba(24,42,66,.20)');
  ctx.fillStyle = grade;
  ctx.fillRect(0, 0, W, H);
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.98);
  vig.addColorStop(0, 'rgba(20,26,48,0)');
  vig.addColorStop(1, 'rgba(20,26,48,.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}
