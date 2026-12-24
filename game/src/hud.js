// HUD for Lantern Vale: quest card, compass, minimap, full parchment map,
// dialogue toasts, title and festival-complete screens. All canvas-drawn so
// screenshots show exactly what a player sees.
import { WORLD, STOPS, RIVER, LAKE, ROADS } from './world.js';

function panel(ctx, x, y, w, h, r = 16) {
  ctx.fillStyle = 'rgba(38,30,26,.78)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,140,.55)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.stroke();
}

function miniLantern(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.78, r, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,200,.9)';
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.4, r * 0.6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(x - r * 0.4, y - r - 2, r * 0.8, 3);
  ctx.fillRect(x - r * 0.4, y + r - 1, r * 0.8, 3);
}

export function fmtTime(sec) {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function drawHud(ctx, view, state) {
  const { w: W, h: H } = view;
  const p = state.player;

  // Quest card (top-left): current delivery, distance, stamps, fireflies.
  panel(ctx, 18, 18, 408, 128);
  miniLantern(ctx, 52, 58, 17, '#ffb703');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 15px Georgia, serif';
  ctx.fillText(state.phase === 'won' ? 'FESTIVAL LIT!' : `LANTERN ROUTE · ${Math.min(state.delivered + 1, 8)} / 8`, 84, 46);
  ctx.fillStyle = '#fff6e3';
  ctx.font = 'bold 23px Georgia, serif';
  const title = state.target ? `Deliver to ${state.target.short}` : 'The vale glows tonight';
  ctx.fillText(title, 84, 76);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = '#e8dcc0';
  if (state.target) {
    const d = Math.round(Math.hypot(state.target.x - p.x, state.target.y - p.y) / 10);
    ctx.fillText(`${state.target.npc} · ${d} m · follow the gold trail`, 84, 102);
  } else {
    ctx.fillText('Every lantern delivered. Press R to run it again.', 84, 102);
  }
  // Stamp row: one lantern stamp per delivery.
  for (let i = 0; i < 8; i++) {
    miniLantern(ctx, 44 + i * 30, 128, 9, i < state.delivered ? STOPS[i + 1].color : 'rgba(255,246,227,.28)');
  }
  ctx.fillStyle = '#ffe9bd';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.fillText(`✦ ${state.fireflies} fireflies`, 300, 134);

  // Clock + mode chip under the quest card.
  panel(ctx, 18, 158, 238, 40, 12);
  ctx.fillStyle = '#fff6e3';
  ctx.font = 'bold 17px Georgia, serif';
  const modeLabel = { foot: '🐾 On foot', swim: '🏊 Swimming', raft: '🛶 Bamboo raft', balloon: '🎈 Balloon' }[p.mode];
  ctx.fillText(`⏱ ${fmtTime(state.elapsed)}   ${modeLabel}`, 34, 184);

  // Stamina bar (sprint) appears when not full.
  if (p.stamina < 0.99 && p.mode === 'foot') {
    panel(ctx, 18, 206, 196, 22, 10);
    ctx.fillStyle = '#2a9d8f';
    ctx.beginPath(); ctx.roundRect(24, 212, 184 * Math.max(0, p.stamina), 10, 5); ctx.fill();
  }

  // Compass (top-centre) with the target bearing marked.
  const cw = 340, cx = W / 2 - cw / 2;
  panel(ctx, cx, 18, cw, 44, 14);
  ctx.font = 'bold 17px Georgia, serif';
  ctx.textAlign = 'center';
  const dirs = [['W', -Math.PI / 2], ['NW', -Math.PI / 4], ['N', 0], ['NE', Math.PI / 4], ['E', Math.PI / 2]];
  // Bearing of travel/target relative to north, mapped across the strip.
  const bearing = state.target
    ? Math.atan2(state.target.x - p.x, -(state.target.y - p.y))
    : 0;
  for (const [label, ang] of dirs) {
    ctx.fillStyle = label === 'N' ? '#ffd98a' : '#cfc4ab';
    ctx.fillText(label, W / 2 + (ang / (Math.PI / 2)) * (cw / 2 - 34), 47);
  }
  if (state.target) {
    const bx = W / 2 + Math.max(-1, Math.min(1, bearing / (Math.PI / 2))) * (cw / 2 - 34);
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.moveTo(bx, 26); ctx.lineTo(bx - 8, 40); ctx.lineTo(bx + 8, 40);
    ctx.closePath(); ctx.fill();
    miniLantern(ctx, bx, 52, 6, '#ffb703');
  }

  drawMinimap(ctx, view, state);

  // Controls hint (bottom-left) and context prompt (bottom-centre).
  panel(ctx, 18, H - 52, 724, 36, 11);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8dcc0';
  ctx.font = '15px Georgia, serif';
  ctx.fillText('WASD / arrows move · SHIFT sprint · SPACE hop · E interact · click = walk there · wheel zoom · M map', 32, H - 29);
  if (state.prompt) {
    ctx.font = 'bold 19px Georgia, serif';
    const tw = ctx.measureText(state.prompt).width + 44;
    panel(ctx, W / 2 - tw / 2, H - 108, tw, 42, 13);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe9bd';
    ctx.fillText(state.prompt, W / 2, H - 81);
  }

  // Dialogue toast: who said what, after a delivery or a chat.
  if (state.toast && state.toast.age < 5.2) {
    const a = state.toast.age > 4.4 ? 1 - (state.toast.age - 4.4) / 0.8 : 1;
    ctx.globalAlpha = Math.max(0, a);
    const tw = Math.min(760, W - 120);
    panel(ctx, W / 2 - tw / 2, H - 196, tw, 76, 16);
    miniLantern(ctx, W / 2 - tw / 2 + 42, H - 158, 16, state.toast.color || '#ffb703');
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 16px Georgia, serif';
    ctx.fillText(state.toast.who, W / 2 - tw / 2 + 74, H - 168);
    ctx.fillStyle = '#fff6e3';
    ctx.font = '19px Georgia, serif';
    ctx.fillText(state.toast.text, W / 2 - tw / 2 + 74, H - 140);
    ctx.globalAlpha = 1;
  }
}

function drawMinimap(ctx, view, state) {
  const mw = 252, mh = 178;
  const mx = view.w - mw - 18, my = 18;
  panel(ctx, mx - 8, my - 8, mw + 16, mh + 40, 16);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 10); ctx.clip();
  // Parchment-ish biome wash.
  ctx.fillStyle = '#8fbf6a';
  ctx.fillRect(mx, my, mw, mh);
  ctx.fillStyle = '#ecc987';
  ctx.fillRect(mx, my, mw * 0.31, mh * 0.4);
  ctx.fillStyle = '#eef4f8';
  ctx.fillRect(mx + mw * 0.72, my, mw * 0.28, mh * 0.37);
  ctx.fillStyle = '#4e9a51';
  ctx.fillRect(mx, my + mh * 0.6, mw * 0.28, mh * 0.4);
  ctx.fillStyle = '#d9b84a';
  ctx.fillRect(mx + mw * 0.6, my + mh * 0.62, mw * 0.4, mh * 0.38);
  const sx = (x) => mx + (x / WORLD.w) * mw;
  const sy = (y) => my + (y / WORLD.h) * mh;
  // River + lake.
  ctx.strokeStyle = '#45a8c4';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  RIVER.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(sx(x), sy(y)) : ctx.lineTo(sx(x), sy(y))));
  ctx.stroke();
  ctx.fillStyle = '#45a8c4';
  ctx.beginPath(); ctx.ellipse(sx(LAKE.x), sy(LAKE.y), (LAKE.rx / WORLD.w) * mw, (LAKE.ry / WORLD.h) * mh, 0, 0, Math.PI * 2); ctx.fill();
  // Roads.
  ctx.strokeStyle = 'rgba(220,191,133,.95)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ROADS.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(sx(x), sy(y)) : ctx.lineTo(sx(x), sy(y))));
  ctx.stroke();
  // Stops: delivered = filled lantern dot, target = pulsing ring.
  STOPS.forEach((s, i) => {
    const x = sx(s.x), y = sy(s.y);
    if (state.target && s.id === state.target.id) {
      ctx.strokeStyle = '#ffb703';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, 9 + Math.sin(state.time * 4) * 2.5, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = i <= state.delivered ? s.color : '#fff6e3';
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(43,32,24,.7)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.stroke();
  });
  // Player arrow.
  const px = sx(state.player.x), py = sy(state.player.y);
  ctx.fillStyle = '#d64541';
  ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px, py, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 14px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText('LANTERN VALE', mx + 4, my + mh + 24);
  ctx.fillStyle = '#e8dcc0';
  ctx.font = '13px Georgia, serif';
  ctx.textAlign = 'right';
  ctx.fillText('M = full map', mx + mw - 2, my + mh + 24);
}

// Full parchment map overlay (M): every landmark named, route drawn.
export function drawFullMap(ctx, view, state) {
  const { w: W, h: H } = view;
  ctx.fillStyle = 'rgba(24,20,32,.72)';
  ctx.fillRect(0, 0, W, H);
  const mw = Math.min(W - 220, (H - 190) * (WORLD.w / WORLD.h)), mh = mw * (WORLD.h / WORLD.w);
  const mx = (W - mw) / 2, my = (H - mh) / 2 - 16;
  ctx.fillStyle = '#f2e3c2';
  ctx.beginPath(); ctx.roundRect(mx - 18, my - 52, mw + 36, mh + 96, 20); ctx.fill();
  ctx.strokeStyle = '#a9713f';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(mx - 18, my - 52, mw + 36, mh + 96, 20); ctx.stroke();
  ctx.fillStyle = '#5b3a24';
  ctx.font = 'bold 30px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('🗺  Lantern Vale — the Courier’s Map', W / 2, my - 16);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(mx, my, mw, mh, 12); ctx.clip();
  ctx.fillStyle = '#8fbf6a';
  ctx.fillRect(mx, my, mw, mh);
  ctx.fillStyle = '#ecc987'; ctx.fillRect(mx, my, mw * 0.31, mh * 0.4);
  ctx.fillStyle = '#eef4f8'; ctx.fillRect(mx + mw * 0.72, my, mw * 0.28, mh * 0.37);
  ctx.fillStyle = '#4e9a51'; ctx.fillRect(mx, my + mh * 0.6, mw * 0.28, mh * 0.4);
  ctx.fillStyle = '#d9b84a'; ctx.fillRect(mx + mw * 0.6, my + mh * 0.62, mw * 0.4, mh * 0.38);
  ctx.fillStyle = '#3e7d4e'; ctx.fillRect(mx + mw * 0.31, my, mw * 0.41, mh * 0.37);
  const sx = (x) => mx + (x / WORLD.w) * mw;
  const sy = (y) => my + (y / WORLD.h) * mh;
  ctx.strokeStyle = '#45a8c4';
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  RIVER.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(sx(x), sy(y)) : ctx.lineTo(sx(x), sy(y))));
  ctx.stroke();
  ctx.fillStyle = '#45a8c4';
  ctx.beginPath(); ctx.ellipse(sx(LAKE.x), sy(LAKE.y), (LAKE.rx / WORLD.w) * mw, (LAKE.ry / WORLD.h) * mh, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#dcbf85';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ROADS.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(sx(x), sy(y)) : ctx.lineTo(sx(x), sy(y))));
  ctx.stroke();
  // Gold delivery route in order.
  ctx.strokeStyle = 'rgba(255,150,0,.9)';
  ctx.lineWidth = 4;
  ctx.setLineDash([3, 12]);
  ctx.beginPath();
  STOPS.forEach((s, i) => (i === 0 ? ctx.moveTo(sx(s.x), sy(s.y)) : ctx.lineTo(sx(s.x), sy(s.y))));
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = 'bold 16px Georgia, serif';
  STOPS.forEach((s, i) => {
    const x = sx(s.x), y = sy(s.y);
    miniLantern(ctx, x, y, 11, i <= state.delivered ? s.color : 'rgba(255,246,227,.75)');
    ctx.fillStyle = '#4a3220';
    ctx.textAlign = 'center';
    ctx.fillText(`${i === 0 ? '★' : i} ${s.short}`, x, y - 20);
  });
  // Region names in a cartographer's hand.
  ctx.fillStyle = 'rgba(91,58,36,.75)';
  ctx.font = 'italic bold 19px Georgia, serif';
  ctx.fillText('Dune Sea', sx(760), sy(420));
  ctx.fillText('Pinewood', sx(2450), sy(420));
  ctx.fillText('Snow Peak', sx(4120), sy(330));
  ctx.fillText('Bamboo Hollow', sx(680), sy(3120));
  ctx.fillText('Cherry Hills', sx(2350), sy(3120));
  ctx.fillText('Golden Fields', sx(3600), sy(3120));
  ctx.fillText('Mirror Lake', sx(4300), sy(2420));
  // Player.
  const px = sx(state.player.x), py = sy(state.player.y);
  ctx.fillStyle = '#d64541';
  ctx.beginPath(); ctx.arc(px, py, 9, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(px, py, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#5b3a24';
  ctx.font = '17px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Follow the gold trail · raft at Mirror Lake Dock · balloon at the Stone Tower · press M or click to close', W / 2, my + mh + 34);
}

export function drawTitle(ctx, view, state) {
  const { w: W, h: H } = view;
  const grad = ctx.createLinearGradient(0, 0, W * 0.72, 0);
  grad.addColorStop(0, 'rgba(26,22,44,.88)');
  grad.addColorStop(0.62, 'rgba(26,22,44,.55)');
  grad.addColorStop(1, 'rgba(26,22,44,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'left';
  miniLantern(ctx, 92, 104, 26, '#ffb703');
  miniLantern(ctx, 150, 86, 18, '#ef7aa5');
  miniLantern(ctx, 52, 78, 15, '#2a9d8f');
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 21px Georgia, serif';
  ctx.fillText('PANDA POST PRESENTS', 196, 122);
  ctx.fillStyle = '#fff6e3';
  ctx.font = 'bold 84px Georgia, serif';
  ctx.fillText('Lantern Vale', 64, 212);
  ctx.font = 'italic 27px Georgia, serif';
  ctx.fillStyle = '#ffe9bd';
  ctx.fillText('One panda. Eight lanterns. One whole valley at dusk.', 68, 256);
  ctx.font = '20px Georgia, serif';
  ctx.fillStyle = '#f0e6cf';
  const lines = [
    'Carry a glowing lantern parcel to every landmark — tea house,',
    'cherry shrine, windmill farm, mirror lake, snow-peak observatory,',
    'balloon tower, dune caravan — and light the festival tree.',
    '',
    '🐾 Walk the roads, swim the river, ride the bamboo raft,',
    '     or take the hot-air balloon over the pinewood.',
    '✦ Gather fireflies, meet the villagers, mind the geese.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 68, 312 + i * 31));
  const pulse = 0.75 + Math.sin(state.time * 3.2) * 0.25;
  ctx.globalAlpha = pulse;
  panel(ctx, 68, H - 150, 430, 58, 16);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffe9bd';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('▶  Press ENTER or click to start the route', 92, H - 113);
  ctx.font = '16px Georgia, serif';
  ctx.fillStyle = '#cfc4ab';
  ctx.fillText('WASD move · SHIFT sprint · E interact · M map · click to walk there', 68, H - 58);
}

export function drawWon(ctx, view, state) {
  const { w: W, h: H } = view;
  ctx.fillStyle = 'rgba(26,22,44,.55)';
  ctx.fillRect(0, 0, W, H);
  const bw = 620, bh = 330;
  panel(ctx, W / 2 - bw / 2, H / 2 - bh / 2, bw, bh, 22);
  ctx.textAlign = 'center';
  for (let i = 0; i < 7; i++) {
    miniLantern(ctx, W / 2 - 180 + i * 60, H / 2 - bh / 2 + 56, 16,
      ['#e4572e', '#ffb703', '#ef7aa5', '#2a9d8f', '#9b5de5', '#ffb703', '#e4572e'][i]);
  }
  ctx.fillStyle = '#fff6e3';
  ctx.font = 'bold 46px Georgia, serif';
  ctx.fillText('The Festival Is Lit! 🎆', W / 2, H / 2 - 58);
  ctx.font = '21px Georgia, serif';
  ctx.fillStyle = '#ffe9bd';
  ctx.fillText('All eight lanterns delivered across Lantern Vale.', W / 2, H / 2 - 18);
  const rank = state.elapsed < 300 ? '🏆 Legendary Courier' : state.elapsed < 480 ? '🥇 Swift Paws' : '🥈 Dusk Walker';
  ctx.font = 'bold 25px Georgia, serif';
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(`${rank}   ·   ⏱ ${fmtTime(state.elapsed)}   ·   ✦ ${state.fireflies} fireflies`, W / 2, H / 2 + 34);
  ctx.font = '19px Georgia, serif';
  ctx.fillStyle = '#f0e6cf';
  ctx.fillText('Press R to run the route again, or keep exploring the vale.', W / 2, H / 2 + 86);
}
