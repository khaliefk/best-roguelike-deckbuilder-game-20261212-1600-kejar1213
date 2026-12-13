// Canvas renderer: bright storm-dawn palette, thick shapes, text that reads
// at contact-sheet size. Registers click targets in G.hits as it draws.
import { CARD_BY_ID, RELIC_BY_ID, POTION_BY_ID, cardText, cardCost } from './cards.js';
import { intentLabel } from './enemies.js';
import { sfx } from './audio.js';

export const W = 1280;
export const H = 720;
const FONT = '"Arial Black", "Segoe UI", system-ui, sans-serif';
const BODY = '"Segoe UI", system-ui, sans-serif';
export const LANE_Y = [178, 294, 410];
export const LANE_NAMES = ['SKY LANE', 'SEA LANE', 'REEF LANE'];
const STEP_X = { 0: 430, 1: 600, 2: 770, 3: 940, 4: 1110 };
const RARITY_COLOR = { starter: '#8fa5b3', common: '#37b6a2', uncommon: '#4d8fd1', rare: '#e8a13c' };
const TYPE_COLOR = { ATTACK: '#d84a35', SKILL: '#2e7fb8', POWER: '#7d4fc9' };

const floaters = [];
const particles = [];
const flyCards = [];
const posCache = new Map();
let rainSeed = Array.from({ length: 90 }, (_, i) => ({ x: (i * 173) % W, y: (i * 97) % 520, s: 0.7 + (i % 5) * 0.16 }));

export function enemyPos(enemy) {
  return { x: STEP_X[Math.max(0, Math.min(4, enemy.step))], y: LANE_Y[enemy.lane] };
}

export function updateFx(G, dt) {
  for (const ev of G.events.splice(0)) {
    if (ev.type === 'sfx') sfx(ev.name);
    else if (ev.type === 'floater') {
      const pos = ev.uid === 'keeper' ? { x: 262, y: 360 }
        : ev.uid === 'beam' ? { x: 760, y: G.combat ? LANE_Y[G.combat.beamLane] - 78 : 200 }
        : posCache.get(ev.uid) || { x: 820, y: 260 };
      floaters.push({ ...pos, x: pos.x + (ev.dx || 0), y: pos.y - 70 + (ev.dy || 0), text: ev.text, color: ev.color, big: ev.big, life: 1.5, max: 1.5 });
    } else if (ev.type === 'burst') {
      const pos = posCache.get(ev.uid) || { x: 820, y: 280 };
      for (let i = 0; i < ev.n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 60 + Math.random() * 260;
        particles.push({ x: pos.x, y: pos.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 70, life: 0.55 + Math.random() * 0.5, color: ev.color, r: 2 + Math.random() * 4 });
      }
    } else if (ev.type === 'cardFly') {
      const pos = ev.uid === 'keeper' ? { x: 262, y: 380 } : posCache.get(ev.uid) || { x: 820, y: 280 };
      flyCards.push({ cardId: ev.cardId, up: ev.up, x0: 640, y0: 610, x1: pos.x, y1: pos.y, t: 0 });
    }
  }
  for (let i = floaters.length - 1; i >= 0; i--) {
    const f = floaters[i];
    f.life -= dt; f.y -= 42 * dt;
    if (f.life <= 0) floaters.splice(i, 1);
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 520 * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = flyCards.length - 1; i >= 0; i--) {
    flyCards[i].t += dt * 2.6;
    if (flyCards[i].t >= 1) flyCards.splice(i, 1);
  }
  if (G.combat) for (const e of G.combat.enemies) {
    e.flash = Math.max(0, e.flash - dt * 3.2);
    e.lunge = Math.max(0, e.lunge - dt * 2.4);
  }
  G.shake = Math.max(0, G.shake - dt * 26);
}

// ---------- small helpers ----------

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color = '#fff', align = 'center', font = FONT, weight = '900') {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxW, size, color, lineH, font = BODY, align = 'center') {
  ctx.font = `600 ${size}px ${font}`;
  const words = str.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = word; }
    else line = test;
  }
  if (line) lines.push(line);
  lines.forEach((l, i) => text(ctx, l, x, y + i * lineH, size, color, align, font, '600'));
  return lines.length;
}

function hit(G, x, y, w, h, action, data = {}) {
  G.hits.push({ x, y, w, h, action, data });
}
function hovering(G, x, y, w, h) {
  return G.hover && G.hover.x >= x && G.hover.x <= x + w && G.hover.y >= y && G.hover.y <= y + h;
}

function button(G, ctx, x, y, w, h, label, action, data = {}, opts = {}) {
  const hov = hovering(G, x, y, w, h);
  const bg = opts.disabled ? '#54626e' : hov ? (opts.hover || '#ffb03a') : (opts.bg || '#e25822');
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.45)';
  ctx.shadowBlur = 0; ctx.shadowOffsetY = hov ? 2 : 5;
  rr(ctx, x, y - (hov ? 2 : 0), w, h, 14);
  ctx.fillStyle = bg; ctx.fill();
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = 3; ctx.strokeStyle = opts.stroke || '#fff3d6'; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 - (hov ? 2 : 0) + 1, opts.size || 24, opts.color || '#fff');
  ctx.restore();
  if (!opts.disabled) hit(G, x, y, w, h, action, data);
  return hov;
}

function pill(ctx, x, y, label, bg, color = '#fff', size = 15) {
  ctx.font = `900 ${size}px ${FONT}`;
  const w = ctx.measureText(label).width + 22;
  rr(ctx, x - w / 2, y - 14, w, 28, 14);
  ctx.fillStyle = bg; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.stroke();
  text(ctx, label, x, y + 1, size, color);
  return w;
}

// ---------- icons (drawn, no emoji, no assets) ----------

export function drawIcon(ctx, name, x, y, s, color = '#fff') {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = s * 0.14;
  ctx.lineCap = 'round';
  const u = s / 2;
  switch (name) {
    case 'beam':
      ctx.beginPath(); ctx.moveTo(-u, 0); ctx.lineTo(u, -u * 0.75); ctx.lineTo(u, u * 0.75); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(-u, 0, u * 0.34, 0, 7); ctx.fill();
      break;
    case 'shield':
      ctx.beginPath(); ctx.moveTo(0, -u); ctx.lineTo(u * 0.8, -u * 0.55); ctx.lineTo(u * 0.8, u * 0.25);
      ctx.quadraticCurveTo(u * 0.8, u * 0.85, 0, u); ctx.quadraticCurveTo(-u * 0.8, u * 0.85, -u * 0.8, u * 0.25);
      ctx.lineTo(-u * 0.8, -u * 0.55); ctx.closePath(); ctx.fill();
      break;
    case 'flame':
      ctx.beginPath(); ctx.moveTo(0, -u);
      ctx.quadraticCurveTo(u * 0.85, -u * 0.1, u * 0.55, u * 0.55);
      ctx.quadraticCurveTo(u * 0.3, u, 0, u);
      ctx.quadraticCurveTo(-u * 0.7, u, -u * 0.6, u * 0.35);
      ctx.quadraticCurveTo(-u * 0.5, -u * 0.25, 0, -u); ctx.fill();
      ctx.save(); ctx.globalAlpha = 0.35; ctx.fillStyle = '#7a2c10';
      ctx.beginPath(); ctx.moveTo(u * 0.08, -u * 0.42);
      ctx.quadraticCurveTo(u * 0.5, u * 0.05, u * 0.28, u * 0.55);
      ctx.quadraticCurveTo(u * 0.05, u * 0.82, -u * 0.22, u * 0.55);
      ctx.quadraticCurveTo(-u * 0.3, u * 0.05, u * 0.08, -u * 0.42); ctx.fill();
      ctx.restore();
      break;
    case 'hook':
      ctx.beginPath(); ctx.moveTo(-u * 0.7, u); ctx.lineTo(u * 0.45, -u * 0.5); ctx.stroke();
      ctx.beginPath(); ctx.arc(u * 0.45, -u * 0.62, u * 0.38, Math.PI * 0.9, Math.PI * 2.15); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(u * 0.45, -u * 0.5); ctx.lineTo(u * 0.95, -u * 0.95); ctx.lineTo(u * 0.62, -u * 0.28); ctx.closePath(); ctx.fill();
      break;
    case 'wave':
      for (let r = 0; r < 2; r++) {
        ctx.beginPath();
        for (let i = 0; i <= 20; i++) {
          const px = -u + (i / 20) * s;
          const py = -u * 0.35 + r * u * 0.7 + Math.sin(i / 20 * Math.PI * 2) * u * 0.22;
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.stroke();
      }
      break;
    case 'bolt':
      ctx.beginPath(); ctx.moveTo(u * 0.25, -u); ctx.lineTo(-u * 0.55, u * 0.15); ctx.lineTo(-u * 0.02, u * 0.15);
      ctx.lineTo(-u * 0.3, u); ctx.lineTo(u * 0.6, -u * 0.18); ctx.lineTo(u * 0.05, -u * 0.18); ctx.closePath(); ctx.fill();
      break;
    case 'lens':
      ctx.beginPath(); ctx.arc(0, 0, u * 0.82, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, u * 0.38, 0, 7); ctx.fill();
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + 0.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * u * 0.95, Math.sin(a) * u * 0.95);
        ctx.lineTo(Math.cos(a) * u * 1.18, Math.sin(a) * u * 1.18);
        ctx.stroke();
      }
      break;
    case 'bell':
      ctx.beginPath(); ctx.moveTo(-u * 0.7, u * 0.55);
      ctx.quadraticCurveTo(-u * 0.55, -u * 0.7, 0, -u * 0.8);
      ctx.quadraticCurveTo(u * 0.55, -u * 0.7, u * 0.7, u * 0.55);
      ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(0, u * 0.82, u * 0.22, 0, 7); ctx.fill();
      break;
    case 'anchor':
      ctx.beginPath(); ctx.arc(0, -u * 0.72, u * 0.26, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -u * 0.45); ctx.lineTo(0, u * 0.75); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-u * 0.55, -u * 0.15); ctx.lineTo(u * 0.55, -u * 0.15); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, u * 0.05, u * 0.72, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
      break;
    case 'gull':
      ctx.beginPath(); ctx.moveTo(-u, u * 0.25);
      ctx.quadraticCurveTo(-u * 0.35, -u * 0.65, 0, u * 0.05);
      ctx.quadraticCurveTo(u * 0.35, -u * 0.65, u, u * 0.25); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, u * 0.32, u * 0.2, 0, 7); ctx.fill();
      break;
    case 'salt':
      for (const [dx, dy, r] of [[-0.4, 0.35, 0.42], [0.35, 0.4, 0.36], [0, -0.35, 0.46]]) {
        ctx.beginPath();
        ctx.moveTo(dx * u, dy * u - r * u); ctx.lineTo(dx * u + r * u * 0.8, dy * u + r * u * 0.7);
        ctx.lineTo(dx * u - r * u * 0.8, dy * u + r * u * 0.7); ctx.closePath(); ctx.fill();
      }
      break;
    case 'mirror':
      ctx.beginPath(); ctx.ellipse(0, -u * 0.15, u * 0.62, u * 0.8, 0, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-u * 0.3, -u * 0.55); ctx.lineTo(u * 0.25, u * 0.25); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, u * 0.65); ctx.lineTo(0, u); ctx.stroke();
      break;
    case 'sun':
      ctx.beginPath(); ctx.arc(0, 0, u * 0.5, 0, 7); ctx.fill();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * u * 0.68, Math.sin(a) * u * 0.68);
        ctx.lineTo(Math.cos(a) * u, Math.sin(a) * u);
        ctx.stroke();
      }
      break;
    case 'key':
      ctx.beginPath(); ctx.arc(-u * 0.42, 0, u * 0.42, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(u, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(u * 0.62, 0); ctx.lineTo(u * 0.62, u * 0.45); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(u, 0); ctx.lineTo(u, u * 0.6); ctx.stroke();
      break;
    case 'sword':
      ctx.save(); ctx.rotate(Math.PI / 4);
      ctx.beginPath(); ctx.moveTo(-u * 0.16, u * 0.35); ctx.lineTo(-u * 0.16, -u * 0.62);
      ctx.lineTo(0, -u); ctx.lineTo(u * 0.16, -u * 0.62); ctx.lineTo(u * 0.16, u * 0.35); ctx.closePath(); ctx.fill();
      ctx.fillRect(-u * 0.52, u * 0.35, u * 1.04, u * 0.18);
      ctx.fillRect(-u * 0.09, u * 0.53, u * 0.18, u * 0.34);
      ctx.beginPath(); ctx.arc(0, u * 0.95, u * 0.16, 0, 7); ctx.fill();
      ctx.restore();
      break;
    case 'eye':
      ctx.beginPath(); ctx.moveTo(-u, 0);
      ctx.quadraticCurveTo(0, -u * 0.85, u, 0);
      ctx.quadraticCurveTo(0, u * 0.85, -u, 0); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, u * 0.32, 0, 7); ctx.fill();
      break;
    case 'heart':
      ctx.beginPath(); ctx.moveTo(0, u * 0.85);
      ctx.bezierCurveTo(-u * 1.15, u * 0.05, -u * 0.72, -u * 0.95, 0, -u * 0.38);
      ctx.bezierCurveTo(u * 0.72, -u * 0.95, u * 1.15, u * 0.05, 0, u * 0.85); ctx.fill();
      break;
    case 'skull':
      ctx.beginPath(); ctx.arc(0, -u * 0.18, u * 0.72, Math.PI, 0);
      ctx.lineTo(u * 0.5, u * 0.62); ctx.lineTo(-u * 0.5, u * 0.62); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#22303c';
      ctx.beginPath(); ctx.arc(-u * 0.3, -u * 0.12, u * 0.17, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(u * 0.3, -u * 0.12, u * 0.17, 0, 7); ctx.fill();
      break;
    default:
      ctx.beginPath(); ctx.arc(0, 0, u * 0.6, 0, 7); ctx.fill();
  }
  ctx.restore();
}

// ---------- scenery ----------

function sky(ctx, G, dawn = 0) {
  const grad = ctx.createLinearGradient(0, 0, 0, 540);
  if (dawn > 0.5) { grad.addColorStop(0, '#2b6ea8'); grad.addColorStop(0.55, '#f2a65a'); grad.addColorStop(1, '#ffd98a'); }
  else { grad.addColorStop(0, '#0d3a52'); grad.addColorStop(0.55, '#14607e'); grad.addColorStop(1, '#e8834f'); }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
  // moon / sun
  ctx.save();
  ctx.globalAlpha = 0.95;
  ctx.beginPath(); ctx.arc(1168, 104, dawn > 0.5 ? 52 : 40, 0, 7);
  ctx.fillStyle = dawn > 0.5 ? '#fff3c4' : '#f4ecd8'; ctx.fill();
  if (dawn <= 0.5) {
    ctx.beginPath(); ctx.arc(1146, 92, 34, 0, 7);
    ctx.fillStyle = '#0e4059'; ctx.fill();
  }
  ctx.restore();
  // stars fade near horizon
  ctx.fillStyle = 'rgba(255,255,255,.8)';
  for (let i = 0; i < 46; i++) {
    const x = (i * 271) % W; const y = (i * 53) % 190;
    ctx.globalAlpha = 0.25 + ((i * 7) % 10) / 16;
    ctx.fillRect(x, y, 2.4, 2.4);
  }
  ctx.globalAlpha = 1;
  // storm clouds
  ctx.fillStyle = 'rgba(10,38,54,.72)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 230 + G.time * (6 + i * 2)) % (W + 320)) - 160;
    const cy = 58 + (i % 3) * 34;
    for (const [dx, dy, r] of [[0, 0, 52], [48, 8, 40], [-50, 10, 38], [8, -18, 36]]) {
      ctx.beginPath(); ctx.ellipse(cx + dx, cy + dy, r * 1.5, r * 0.52, 0, 0, 7); ctx.fill();
    }
  }
  // sea
  const sea = ctx.createLinearGradient(0, 470, 0, 545);
  sea.addColorStop(0, '#0e5a72'); sea.addColorStop(1, '#08384c');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 472, W, H - 472);
  ctx.strokeStyle = 'rgba(190,240,255,.5)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    const x = ((i * 149 + G.time * 46) % (W + 120)) - 60;
    const y = 486 + (i % 4) * 15;
    ctx.beginPath(); ctx.arc(x, y, 26, Math.PI * 1.08, Math.PI * 1.62); ctx.stroke();
  }
  // rain
  ctx.strokeStyle = 'rgba(200,235,255,.34)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const drop of rainSeed) {
    const y = (drop.y + G.time * 430 * drop.s) % 530;
    const x = (drop.x + G.time * 90 * drop.s) % W;
    ctx.moveTo(x, y); ctx.lineTo(x - 7, y + 20);
  }
  ctx.stroke();
}

function lighthouse(ctx, G, beamLane = null) {
  const x = 118;
  // rock
  ctx.fillStyle = '#20313d';
  ctx.beginPath();
  ctx.moveTo(18, 512); ctx.lineTo(58, 452); ctx.lineTo(120, 436); ctx.lineTo(196, 458); ctx.lineTo(226, 512);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2c4353';
  ctx.beginPath(); ctx.moveTo(58, 452); ctx.lineTo(120, 436); ctx.lineTo(150, 512); ctx.lineTo(84, 512); ctx.closePath(); ctx.fill();
  // tower with red bands
  const top = 168; const bottom = 452;
  for (let i = 0; i < 5; i++) {
    const y0 = top + (bottom - top) * i / 5;
    const y1 = top + (bottom - top) * (i + 1) / 5;
    const w0 = 34 + i * 5; const w1 = 39 + i * 5;
    ctx.fillStyle = i % 2 ? '#f3ead8' : '#d84a35';
    ctx.beginPath();
    ctx.moveTo(x - w0, y0); ctx.lineTo(x + w0, y0); ctx.lineTo(x + w1, y1); ctx.lineTo(x - w1, y1);
    ctx.closePath(); ctx.fill();
  }
  ctx.strokeStyle = 'rgba(10,25,35,.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(x - 34, top); ctx.lineTo(x - 59, bottom); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 34, top); ctx.lineTo(x + 59, bottom); ctx.stroke();
  // door + window
  ctx.fillStyle = '#22303c';
  rr(ctx, x - 13, 408, 26, 44, 12); ctx.fill();
  ctx.fillStyle = '#ffd94d';
  rr(ctx, x - 9, 288, 18, 24, 4); ctx.fill();
  // title written down the tower
  ctx.save();
  ctx.translate(x + 47, 330); ctx.rotate(Math.PI / 2);
  text(ctx, 'LAST LIGHT', 0, 0, 21, 'rgba(255,243,214,.92)');
  ctx.restore();
  // lamp room
  ctx.fillStyle = '#22303c';
  rr(ctx, x - 40, 138, 80, 34, 6); ctx.fill();
  const glow = ctx.createRadialGradient(x, 122, 4, x, 122, 96);
  glow.addColorStop(0, 'rgba(255,236,170,.98)');
  glow.addColorStop(0.35, 'rgba(255,205,80,.55)');
  glow.addColorStop(1, 'rgba(255,190,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(x, 122, 96, 0, 7); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  rr(ctx, x - 24, 104, 48, 38, 6); ctx.fill();
  ctx.strokeStyle = '#22303c'; ctx.lineWidth = 4;
  ctx.strokeRect(x - 24, 104, 48, 38);
  ctx.beginPath(); ctx.moveTo(x, 104); ctx.lineTo(x, 142); ctx.stroke();
  ctx.fillStyle = '#22303c';
  ctx.beginPath(); ctx.moveTo(x - 34, 104); ctx.lineTo(x, 68); ctx.lineTo(x + 34, 104); ctx.closePath(); ctx.fill();
  if (beamLane !== null) drawBeam(ctx, G, beamLane);
}

function drawBeam(ctx, G, lane) {
  const y = LANE_Y[lane];
  const flicker = 0.92 + Math.sin(G.time * 7) * 0.05;
  const grad = ctx.createLinearGradient(142, 122, W, y);
  grad.addColorStop(0, `rgba(255,226,130,${0.92 * flicker})`);
  grad.addColorStop(0.55, `rgba(255,196,64,${0.58 * flicker})`);
  grad.addColorStop(1, `rgba(255,176,58,${0.5 * flicker})`);
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(142, 108);
  ctx.lineTo(372, y - 46);
  ctx.lineTo(W + 10, y - 46);
  ctx.lineTo(W + 10, y + 46);
  ctx.lineTo(372, y + 46);
  ctx.lineTo(142, 138);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,236,170,.85)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(142, 108); ctx.lineTo(372, y - 46); ctx.lineTo(W + 10, y - 46); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(142, 138); ctx.lineTo(372, y + 46); ctx.lineTo(W + 10, y + 46); ctx.stroke();
  ctx.restore();
}

function keeper(ctx, G, x = 258, y = 452, scale = 1) {
  const bob = Math.sin(G.time * 2.2) * 2.5;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(0, 52 - bob, 44, 10, 0, 0, 7); ctx.fill();
  // coat
  ctx.fillStyle = '#e8a13c';
  ctx.beginPath();
  ctx.moveTo(-24, 48); ctx.lineTo(-15, -34); ctx.quadraticCurveTo(0, -46, 15, -34);
  ctx.lineTo(24, 48); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c47d22';
  ctx.fillRect(-3, -30, 6, 78);
  // scarf
  ctx.fillStyle = '#d84a35';
  rr(ctx, -17, -42, 34, 13, 6); ctx.fill();
  ctx.beginPath(); ctx.moveTo(12, -32); ctx.lineTo(30, -6); ctx.lineTo(16, -2); ctx.lineTo(6, -28); ctx.closePath(); ctx.fill();
  // head + hat
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(0, -56, 17, 0, 7); ctx.fill();
  ctx.fillStyle = '#22303c';
  ctx.beginPath(); ctx.arc(-6, -58, 2.6, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(7, -58, 2.6, 0, 7); ctx.fill();
  ctx.strokeStyle = '#8a5a34'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(1, -50, 6, Math.PI * 0.15, Math.PI * 0.8); ctx.stroke();
  ctx.fillStyle = '#e8a13c';
  ctx.beginPath(); ctx.ellipse(0, -70, 30, 8, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(0, -70, 17, Math.PI, 0); ctx.fill();
  // lantern arm
  ctx.strokeStyle = '#c47d22'; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(14, -24); ctx.lineTo(42, 2); ctx.stroke();
  const glow = ctx.createRadialGradient(50, 16, 2, 50, 16, 46);
  glow.addColorStop(0, 'rgba(255,240,190,.95)');
  glow.addColorStop(1, 'rgba(255,200,80,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(50, 16, 46, 0, 7); ctx.fill();
  ctx.fillStyle = '#22303c';
  rr(ctx, 40, 2, 20, 28, 4); ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  rr(ctx, 44, 7, 12, 18, 3); ctx.fill();
  ctx.restore();
  posCache.set('keeper', { x, y: y - 40 });
}

function lanes(ctx, G) {
  const c = G.combat;
  for (let lane = 0; lane < 3; lane++) {
    const y = LANE_Y[lane];
    const active = c && c.beamLane === lane;
    // channel ribbon
    const grad = ctx.createLinearGradient(330, y, W, y);
    grad.addColorStop(0, active ? 'rgba(255,205,92,.52)' : 'rgba(20,96,126,.55)');
    grad.addColorStop(1, active ? 'rgba(255,180,64,.38)' : 'rgba(13,64,88,.55)');
    ctx.fillStyle = grad;
    rr(ctx, 330, y - 46, W - 342, 92, 46); ctx.fill();
    ctx.strokeStyle = active ? 'rgba(255,217,77,.95)' : 'rgba(150,220,240,.4)';
    ctx.lineWidth = active ? 4 : 2.5;
    rr(ctx, 330, y - 46, W - 342, 92, 46); ctx.stroke();
    // step pips: distance to the light
    for (let step = 1; step <= 4; step++) {
      const x = STEP_X[step];
      ctx.beginPath(); ctx.arc(x, y + 34, 7, 0, 7);
      ctx.fillStyle = step === 1 ? '#ff7a6b' : 'rgba(220,245,255,.75)';
      ctx.fill();
    }
    text(ctx, 'LIGHT', 372, y + 34, 13, '#ffb0a3');
    // lane label
    pill(ctx, 392, y - 34, LANE_NAMES[lane], active ? '#e8a13c' : 'rgba(10,44,62,.85)', active ? '#4a2c05' : '#fff', 13);
    if (active) {
      pill(ctx, 618, y - 58, 'BEAM x2 DAMAGE HERE', '#b7791f', '#fff7dd', 16);
      // sweep direction arrow on the next lane
      const next = (lane + c.beamDir + 3) % 3;
      if (!c.powers.hold) {
        const ny = LANE_Y[next];
        ctx.save();
        ctx.globalAlpha = 0.75 + Math.sin(G.time * 4) * 0.25;
        text(ctx, c.beamDir > 0 ? 'BEAM SWEEPS HERE NEXT ▼' : 'BEAM SWEEPS HERE NEXT ▲', 1095, ny + 36, 14, '#ffe9a8');
        ctx.restore();
      }
    }
  }
}

// ---------- enemies: bold silhouettes, angry eyes, readable at thumbnail size ----------

function eyes(ctx, x1, x2, y, r = 5) {
  for (const x of [x1, x2]) {
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(x, y, r * 1.7, 0, 7); ctx.fill();
    ctx.fillStyle = '#18242e';
    ctx.beginPath(); ctx.arc(x - r * 0.5, y, r, 0, 7); ctx.fill();
    ctx.strokeStyle = '#18242e'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - r * 1.7, y - r * 2.1); ctx.lineTo(x + r * 1.4, y - r * 1.1); ctx.stroke();
  }
}
function teeth(ctx, x, y, w, n = 5) {
  ctx.fillStyle = '#fff';
  for (let i = 0; i < n; i++) {
    const tx = x - w / 2 + (i + 0.5) * (w / n);
    ctx.beginPath();
    ctx.moveTo(tx - w / n * 0.32, y); ctx.lineTo(tx + w / n * 0.32, y); ctx.lineTo(tx, y + 11);
    ctx.closePath(); ctx.fill();
  }
}

function enemyShape(ctx, e, t) {
  const c = e.color; const d = e.dark;
  const sway = Math.sin(t * 2.4 + e.uid) * 3;
  ctx.translate(0, sway);
  ctx.lineJoin = 'round';
  switch (e.shape) {
    case 'hound': {
      ctx.fillStyle = d;
      for (const lx of [-34, -12, 22, 42]) ctx.fillRect(lx - 6, 22, 12, 34);
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(2, 4, 58, 34, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(-52, -14, 27, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-74, -6); ctx.lineTo(-96, 4); ctx.lineTo(-72, 12); ctx.closePath(); ctx.fill();
      ctx.fillStyle = d;
      ctx.beginPath(); ctx.moveTo(-58, -38); ctx.lineTo(-44, -58); ctx.lineTo(-34, -34); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#bfe9ff';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-24 + i * 22, -26); ctx.lineTo(-13 + i * 22, -48); ctx.lineTo(-2 + i * 22, -26);
        ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = d; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(56, -8); ctx.quadraticCurveTo(84, -34, 78, -58); ctx.stroke();
      eyes(ctx, -62, -40, -18, 4.4);
      teeth(ctx, -82, 6, 26, 3);
      break;
    }
    case 'crab': {
      ctx.strokeStyle = d; ctx.lineWidth = 8; ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(-34, 18 + i * 8); ctx.lineTo(-66, 34 + i * 12); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(34, 18 + i * 8); ctx.lineTo(66, 34 + i * 12); ctx.stroke();
      }
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(0, 2, 56, 40, 0, 0, 7); ctx.fill();
      ctx.fillStyle = d;
      ctx.beginPath(); ctx.ellipse(0, -12, 44, 24, 0, Math.PI, 0); ctx.fill();
      for (const sx of [-1, 1]) {
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.arc(sx * 66, -26, 24, 0, 7); ctx.fill();
        ctx.fillStyle = '#0d3a52';
        ctx.beginPath();
        ctx.moveTo(sx * 66, -26); ctx.lineTo(sx * 92, -44); ctx.lineTo(sx * 88, -18); ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = d; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-16, -30); ctx.lineTo(-20, -52); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(16, -30); ctx.lineTo(20, -52); ctx.stroke();
      eyes(ctx, -20, 20, -56, 5);
      teeth(ctx, 0, 18, 44, 5);
      break;
    }
    case 'gull': {
      const flap = Math.sin(t * 7 + e.uid) * 16;
      ctx.fillStyle = d;
      ctx.beginPath(); ctx.moveTo(-8, -6); ctx.quadraticCurveTo(-72, -44 - flap, -92, -6 - flap);
      ctx.quadraticCurveTo(-46, 2, -8, 12); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(10, -8); ctx.quadraticCurveTo(66, -52 - flap, 90, -16 - flap);
      ctx.quadraticCurveTo(44, -2, 12, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(0, 8, 34, 27, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(-26, -16, 19, 0, 7); ctx.fill();
      ctx.fillStyle = '#e8a13c';
      ctx.beginPath(); ctx.moveTo(-42, -18); ctx.lineTo(-72, -10); ctx.lineTo(-42, -4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#d84a35';
      ctx.beginPath(); ctx.arc(-30, -34, 8, 0, 7); ctx.fill();
      eyes(ctx, -34, -16, -20, 3.8);
      break;
    }
    case 'eel': {
      ctx.strokeStyle = c; ctx.lineWidth = 30; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(70, 26);
      ctx.bezierCurveTo(30, -34, -6, 44, -44, -8);
      ctx.stroke();
      ctx.strokeStyle = d; ctx.lineWidth = 30;
      ctx.beginPath(); ctx.moveTo(70, 26); ctx.quadraticCurveTo(88, 6, 84, -18); ctx.stroke();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(-52, -14, 30, 23, -0.3, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd94d';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(38 - i * 26, -2 + (i % 2) * 16, 5, 0, 7); ctx.fill(); }
      eyes(ctx, -64, -42, -20, 4.4);
      teeth(ctx, -66, -2, 30, 4);
      break;
    }
    case 'knight': {
      ctx.fillStyle = d;
      ctx.beginPath(); ctx.moveTo(-30, 56); ctx.lineTo(-22, -18); ctx.lineTo(22, -18); ctx.lineTo(30, 56); ctx.closePath(); ctx.fill();
      ctx.fillStyle = c;
      rr(ctx, -27, -16, 54, 48, 10); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -36, 25, Math.PI, 0); ctx.lineTo(25, -14); ctx.lineTo(-25, -14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#18242e';
      rr(ctx, -18, -38, 36, 9, 4); ctx.fill();
      ctx.fillStyle = '#7dffd4';
      ctx.beginPath(); ctx.arc(-8, -33, 3.4, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(8, -33, 3.4, 0, 7); ctx.fill();
      ctx.fillStyle = '#2fae8f';
      ctx.beginPath(); ctx.moveTo(0, -62); ctx.quadraticCurveTo(34, -66, 40, -40); ctx.quadraticCurveTo(18, -48, 4, -44); ctx.closePath(); ctx.fill();
      ctx.fillStyle = d;
      ctx.beginPath(); ctx.moveTo(34, -6); ctx.lineTo(66, 4); ctx.lineTo(60, 44); ctx.lineTo(34, 34); ctx.closePath(); ctx.fill();
      drawIcon(ctx, 'wave', 49, 18, 30, '#bfe9ff');
      ctx.strokeStyle = '#dfe9f2'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-34, 6); ctx.lineTo(-72, -34); ctx.stroke();
      break;
    }
    case 'wraith': {
      ctx.fillStyle = c;
      ctx.globalAlpha = 0.94;
      ctx.beginPath();
      ctx.moveTo(-38, 52);
      ctx.quadraticCurveTo(-48, -30, 0, -52);
      ctx.quadraticCurveTo(48, -30, 38, 52);
      for (let i = 0; i < 4; i++) ctx.lineTo(28 - i * 19, 34 + (i % 2) * 14);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = d;
      ctx.beginPath(); ctx.ellipse(0, -22, 27, 30, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#aef3ff';
      ctx.beginPath(); ctx.arc(-10, -28, 5, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(10, -28, 5, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -6, 8, 13, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = c; ctx.lineWidth = 12; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-36, 4); ctx.quadraticCurveTo(-66, 14, -72, 38); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(36, 4); ctx.quadraticCurveTo(66, 14, 72, 38); ctx.stroke();
      break;
    }
    case 'captain': {
      ctx.fillStyle = d;
      ctx.beginPath(); ctx.moveTo(-34, 58); ctx.lineTo(-24, -20); ctx.lineTo(24, -20); ctx.lineTo(34, 58); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8a13c'; ctx.fillRect(-24, 8, 48, 8);
      ctx.fillStyle = '#f2c79b';
      ctx.beginPath(); ctx.arc(0, -40, 22, 0, 7); ctx.fill();
      ctx.fillStyle = '#dfe9f2';
      ctx.beginPath(); ctx.moveTo(-18, -28); ctx.quadraticCurveTo(0, 14, 18, -28); ctx.quadraticCurveTo(0, -16, -18, -28); ctx.fill();
      ctx.fillStyle = '#18242e';
      ctx.beginPath(); ctx.moveTo(-34, -52); ctx.quadraticCurveTo(0, -78, 34, -52); ctx.lineTo(26, -44); ctx.quadraticCurveTo(0, -58, -26, -44); ctx.closePath(); ctx.fill();
      drawIcon(ctx, 'skull', 0, -60, 22, '#fff');
      eyes(ctx, -9, 9, -44, 3.6);
      ctx.strokeStyle = '#dfe9f2'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-30, -6); ctx.lineTo(-76, -48); ctx.stroke();
      ctx.fillStyle = '#e8a13c';
      ctx.beginPath(); ctx.arc(36, -2, 13, 0, 7); ctx.fill();
      ctx.fillStyle = '#18242e';
      ctx.beginPath(); ctx.arc(36, -2, 6, 0, 7); ctx.fill();
      break;
    }
    case 'brute': {
      ctx.fillStyle = d;
      for (const lx of [-30, 26]) ctx.fillRect(lx - 11, 30, 22, 30);
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.ellipse(0, 2, 52, 46, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#cdeac8';
      ctx.beginPath(); ctx.ellipse(-4, 20, 32, 27, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = c; ctx.lineWidth = 20; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-44, -14); ctx.quadraticCurveTo(-78, 8, -70, 40); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(44, -14); ctx.quadraticCurveTo(78, -2, 72, 34); ctx.stroke();
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(-6, -44, 27, 0, 7); ctx.fill();
      ctx.fillStyle = '#e8eef2';
      for (const sx of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sx * 26 - 6, -58); ctx.lineTo(sx * 48, -80); ctx.lineTo(sx * 34, -44); ctx.closePath(); ctx.fill();
      }
      eyes(ctx, -17, 6, -48, 4.6);
      ctx.fillStyle = '#5d2b20';
      ctx.beginPath(); ctx.ellipse(-6, -28, 17, 10, 0, 0, 7); ctx.fill();
      teeth(ctx, -6, -36, 30, 4);
      break;
    }
    case 'octo': {
      ctx.strokeStyle = c; ctx.lineWidth = 15; ctx.lineCap = 'round';
      for (let i = 0; i < 5; i++) {
        const x = -44 + i * 22;
        ctx.beginPath(); ctx.moveTo(x, 26);
        ctx.quadraticCurveTo(x + Math.sin(t * 3 + i) * 12, 52, x - 8 + (i % 2) * 16, 66);
        ctx.stroke();
      }
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(0, -8, 48, Math.PI, 0); ctx.lineTo(48, 30); ctx.quadraticCurveTo(0, 46, -48, 30); ctx.closePath(); ctx.fill();
      ctx.fillStyle = d;
      for (const [dx, dy, r] of [[-26, -34, 8], [18, -44, 6], [32, -18, 7]]) {
        ctx.beginPath(); ctx.arc(dx, dy, r, 0, 7); ctx.fill();
      }
      const glow = ctx.createRadialGradient(0, -66, 2, 0, -66, 34);
      glow.addColorStop(0, 'rgba(255,240,190,.95)'); glow.addColorStop(1, 'rgba(255,200,80,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(0, -66, 34, 0, 7); ctx.fill();
      ctx.strokeStyle = d; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(0, -54); ctx.lineTo(0, -64); ctx.stroke();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.arc(0, -70, 10, 0, 7); ctx.fill();
      eyes(ctx, -17, 17, -14, 5);
      ctx.fillStyle = '#5d2b20';
      ctx.beginPath(); ctx.ellipse(0, 8, 13, 9, 0, 0, 7); ctx.fill();
      teeth(ctx, 0, 1, 22, 3);
      break;
    }
    case 'mother': {
      // A storm given a face: cloud crown, wave body, lightning hair.
      ctx.fillStyle = d;
      ctx.beginPath();
      ctx.moveTo(-72, 78); ctx.quadraticCurveTo(-88, -10, -40, -52);
      ctx.quadraticCurveTo(0, -84, 44, -52);
      ctx.quadraticCurveTo(90, -8, 72, 78);
      for (let i = 0; i < 5; i++) ctx.lineTo(56 - i * 28, 58 + (i % 2) * 18);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = c;
      for (const [dx, dy, r] of [[-52, -52, 34], [0, -72, 42], [52, -52, 34], [-26, -84, 30], [28, -84, 30]]) {
        ctx.beginPath(); ctx.ellipse(dx, dy, r * 1.35, r * 0.72, 0, 0, 7); ctx.fill();
      }
      ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      for (const sx of [-58, 58]) {
        ctx.beginPath();
        ctx.moveTo(sx, -38); ctx.lineTo(sx - 14, -2); ctx.lineTo(sx + 2, -2); ctx.lineTo(sx - 12, 34);
        ctx.stroke();
      }
      ctx.fillStyle = '#bfe9ff';
      ctx.beginPath(); ctx.ellipse(0, -18, 40, 46, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#0d2c44';
      ctx.beginPath(); ctx.arc(-15, -28, 7, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(15, -28, 7, 0, 7); ctx.fill();
      ctx.strokeStyle = '#0d2c44'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(-28, -46); ctx.lineTo(-6, -36); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(28, -46); ctx.lineTo(6, -36); ctx.stroke();
      ctx.fillStyle = '#0d2c44';
      ctx.beginPath(); ctx.ellipse(0, 8, 17, 22, 0, 0, 7); ctx.fill();
      teeth(ctx, 0, -12, 30, 4);
      ctx.strokeStyle = c; ctx.lineWidth = 22;
      ctx.beginPath(); ctx.moveTo(-66, 8); ctx.quadraticCurveTo(-108, 30, -96, 72); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(66, 8); ctx.quadraticCurveTo(108, 30, 96, 72); ctx.stroke();
      break;
    }
    default: {
      ctx.fillStyle = c;
      ctx.beginPath(); ctx.arc(0, 0, 46, 0, 7); ctx.fill();
      eyes(ctx, -16, 16, -8, 5);
    }
  }
}

function drawEnemy(G, ctx, e) {
  const pos = enemyPos(e);
  const lungeX = -Math.sin(Math.min(1, e.lunge) * Math.PI) * 34;
  const x = pos.x + lungeX;
  const y = pos.y;
  posCache.set(e.uid, { x: pos.x, y });
  const c = G.combat;
  const inBeam = c && e.lane === c.beamLane;
  const targetable = G.selectedCard >= 0 || G.selectedPotion >= 0;
  ctx.save();
  if (e.dead) ctx.globalAlpha = 0.16;
  // shadow + beam ring
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  ctx.beginPath(); ctx.ellipse(x, y + 58 * e.scale, 56 * e.scale, 12, 0, 0, 7); ctx.fill();
  if (inBeam && !e.dead) {
    ctx.strokeStyle = 'rgba(255,217,77,.95)';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 8]);
    ctx.lineDashOffset = -G.time * 40;
    ctx.beginPath(); ctx.ellipse(x, y + 6, 78 * e.scale, 66 * e.scale, 0, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
  }
  if (targetable && !e.dead && hovering(G, x - 76, y - 96, 152, 190)) {
    ctx.strokeStyle = '#ff5a3c'; ctx.lineWidth = 5;
    rr(ctx, x - 78, y - 100, 156, 196, 18); ctx.stroke();
  }
  ctx.translate(x, y);
  ctx.scale(e.scale, e.scale);
  if (e.flash > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    enemyShape(ctx, e, G.time);
    ctx.restore();
    ctx.globalAlpha = e.flash * 0.55;
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(0, 0, 62, 58, 0, 0, 7); ctx.fill();
    ctx.globalAlpha = e.dead ? 0.16 : 1;
  } else {
    enemyShape(ctx, e, G.time);
  }
  ctx.restore();
  if (e.dead) return;
  // name
  text(ctx, e.name.toUpperCase(), x, y - 66 * e.scale, e.shape === 'mother' ? 25 : 19, '#fff');
  ctx.save();
  ctx.font = `19px ${FONT}`;
  const nameW = ctx.measureText(e.name.toUpperCase()).width;
  ctx.restore();
  // intent bubble
  const intent = e.pattern[e.intentIdx % e.pattern.length];
  const label = intentLabel(intent, e);
  const bx = x; const by = Math.max(96, y - 116 * e.scale);
  const danger = intent.kind === 'attack' || intent.kind === 'charge';
  rr(ctx, bx - 58, by - 25, 116, 50, 14);
  ctx.fillStyle = danger ? '#c93a26' : '#27536e'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#fff3d6'; ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(bx - 10, by + 25); ctx.lineTo(bx + 10, by + 25); ctx.lineTo(bx, by + 37); ctx.closePath();
  ctx.fillStyle = danger ? '#c93a26' : '#27536e'; ctx.fill();
  drawIcon(ctx, label.icon, bx - 34, by, 30, '#fff');
  text(ctx, label.big, bx + 16, by - 9, 25, '#fff');
  text(ctx, label.small, bx + 16, by + 15, 11.5, '#ffe9c9');
  // hp bar
  const bw = 132 * Math.min(1.5, e.scale);
  rr(ctx, x - bw / 2, y + 60 * e.scale, bw, 22, 10);
  ctx.fillStyle = 'rgba(10,25,35,.85)'; ctx.fill();
  const frac = Math.max(0, e.hp / e.maxHp);
  if (frac > 0) {
    rr(ctx, x - bw / 2 + 3, y + 60 * e.scale + 3, (bw - 6) * frac, 16, 8);
    ctx.fillStyle = frac > 0.45 ? '#e84a35' : '#ff8a3c'; ctx.fill();
  }
  text(ctx, `${Math.max(0, e.hp)} / ${e.maxHp}`, x, y + 60 * e.scale + 12, 15, '#fff');
  if (e.block > 0) pill(ctx, x - bw / 2 - 4, y + 60 * e.scale + 11, `BLOCK ${e.block}`, '#2e7fb8', '#fff', 13);
  // status chips
  const chips = [];
  if (e.str) chips.push([`STR +${e.str}`, '#b7791f']);
  if (e.vuln) chips.push([`VULN ${e.vuln}`, '#7d4fc9']);
  if (e.weak) chips.push([`WEAK ${e.weak}`, '#4d6fb8']);
  if (e.salt) chips.push([`SALT ${e.salt}`, '#c96a2e']);
  if (e.charged) chips.push(['CHARGED x2', '#c93a26']);
  let chipX = x - (chips.length - 1) * 44;
  for (const [labelText, bg] of chips) {
    pill(ctx, chipX, y + 60 * e.scale + 40, labelText, bg, '#fff', 12.5);
    chipX += 88;
  }
  hit(G, x - 80, y - 105, 160, 205, 'enemy', { uid: e.uid });
}

// ---------- cards ----------

export function drawCard(ctx, card, x, y, w, h, opts = {}) {
  const def = CARD_BY_ID[card.id];
  const rarity = RARITY_COLOR[def.rarity];
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(opts.tilt || 0);
  ctx.translate(-w / 2, -h / 2);
  ctx.shadowColor = 'rgba(0,0,0,.5)';
  ctx.shadowBlur = opts.lift ? 22 : 10;
  ctx.shadowOffsetY = opts.lift ? 12 : 5;
  rr(ctx, 0, 0, w, h, 16);
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#fff8e8'); grad.addColorStop(1, '#f3dfba');
  ctx.fillStyle = grad; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.lineWidth = opts.selected ? 6 : 3.5;
  ctx.strokeStyle = opts.selected ? '#ffd94d' : rarity;
  rr(ctx, 0, 0, w, h, 16); ctx.stroke();
  // header band
  ctx.save();
  rr(ctx, 0, 0, w, h, 16); ctx.clip();
  ctx.fillStyle = TYPE_COLOR[def.type];
  ctx.fillRect(0, 0, w, h * 0.19);
  ctx.fillStyle = rarity;
  ctx.fillRect(0, h * 0.19, w, 5);
  // art window
  const artGrad = ctx.createLinearGradient(0, h * 0.23, 0, h * 0.56);
  artGrad.addColorStop(0, '#14607e'); artGrad.addColorStop(1, '#e8834f');
  ctx.fillStyle = artGrad;
  rr(ctx, w * 0.07, h * 0.235, w * 0.86, h * 0.315, 10); ctx.fill();
  ctx.restore();
  drawIcon(ctx, def.icon, w / 2, h * 0.39, h * 0.24, '#fff3d6');
  // name (shrink to fit, never truncate)
  let nameSize = w * 0.115;
  ctx.font = `900 ${nameSize}px ${FONT}`;
  const fullName = def.name + (card.up ? '+' : '');
  while (ctx.measureText(fullName).width > w * 0.57 && nameSize > 10) {
    nameSize -= 1;
    ctx.font = `900 ${nameSize}px ${FONT}`;
  }
  text(ctx, fullName, w * 0.545, h * 0.098, nameSize, '#fff');
  // cost orb
  ctx.beginPath(); ctx.arc(w * 0.13, h * 0.095, w * 0.105, 0, 7);
  ctx.fillStyle = opts.affordable === false ? '#8a8a8a' : '#e8862e'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#fff3d6'; ctx.stroke();
  text(ctx, `${cardCost(card)}`, w * 0.13, h * 0.098, w * 0.13, '#fff');
  // body text
  wrap(ctx, cardText(card), w / 2, h * 0.63, w * 0.86, Math.max(12.5, w * 0.082), '#2b2118', h * 0.088);
  // footer
  text(ctx, `${def.type} · ${def.rarity.toUpperCase()}`, w / 2, h * 0.945, Math.max(10.5, w * 0.068), rarity === '#8fa5b3' ? '#5d7183' : rarity);
  if (opts.key) {
    ctx.beginPath(); ctx.arc(w - 15, 15, 12, 0, 7);
    ctx.fillStyle = 'rgba(10,25,35,.85)'; ctx.fill();
    text(ctx, `${opts.key}`, w - 15, 16, 14, '#ffe9a8');
  }
  if (opts.price !== undefined) {
    pill(ctx, w / 2, h + 4, opts.sold ? 'SOLD' : `${opts.price} GOLD`, opts.sold ? '#54626e' : '#b7791f', '#fff', 16);
  }
  ctx.restore();
}

// ---------- HUD ----------

function hud(G, ctx) {
  if (!G.run) return;
  ctx.fillStyle = 'rgba(6,28,40,.92)';
  ctx.fillRect(0, 0, W, 56);
  ctx.fillStyle = '#e8a13c';
  ctx.fillRect(0, 56, W, 3);
  const r = G.run;
  drawIcon(ctx, 'heart', 34, 28, 34, '#ff6b5e');
  text(ctx, `${r.hp}/${r.maxHp}`, 96, 29, 25, '#fff', 'left');
  // hp bar
  rr(ctx, 182, 18, 104, 20, 9);
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fill();
  rr(ctx, 184, 20, 100 * Math.max(0, r.hp / r.maxHp), 16, 8);
  ctx.fillStyle = r.hp / r.maxHp > 0.3 ? '#e84a35' : '#ff8a3c'; ctx.fill();
  ctx.beginPath(); ctx.arc(318, 28, 15, 0, 7);
  ctx.fillStyle = '#e8b64c'; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#fff3d6'; ctx.stroke();
  text(ctx, 'G', 318, 29, 16, '#7a5210');
  text(ctx, `${r.gold}`, 342, 29, 25, '#ffd94d', 'left');
  text(ctx, G.screen === 'combat' && G.combat ? `FLOOR ${r.floor}/15 · TURN ${G.combat.turn}` : `FLOOR ${Math.max(1, r.floor)}/15`,
    520, 29, 22, '#dff3ff');
  // relics
  let rx = 700;
  for (const id of r.relics.slice(0, 8)) {
    const relic = RELIC_BY_ID[id];
    ctx.beginPath(); ctx.arc(rx, 28, 19, 0, 7);
    ctx.fillStyle = '#14607e'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#e8b64c'; ctx.stroke();
    drawIcon(ctx, relic.icon, rx, 28, 24, '#ffe9a8');
    if (hovering(G, rx - 19, 9, 38, 38)) {
      rr(ctx, rx - 130, 62, 260, 58, 12);
      ctx.fillStyle = 'rgba(6,28,40,.96)'; ctx.fill();
      ctx.strokeStyle = '#e8b64c'; ctx.lineWidth = 2; ctx.stroke();
      text(ctx, relic.name, rx, 80, 16, '#ffd94d');
      wrap(ctx, relic.text, rx, 102, 240, 13, '#dff3ff', 16);
    }
    rx += 46;
  }
  text(ctx, `SEED ${G.seed % 100000}`, 1032, 29, 15, '#9fc6d8');
  button(G, ctx, 1108, 9, 76, 38, `DECK ${r.deck.length}`, 'deck', {}, { size: 15, bg: '#27536e' });
  button(G, ctx, 1194, 9, 76, 38, G.muted ? 'MUTED' : 'SOUND', 'mute', {}, { size: 15, bg: '#27536e' });
}

function banner(G, ctx) {
  if (!G.banner || G.time > G.banner.until) return;
  const remain = G.banner.until - G.time;
  const alpha = Math.min(1, remain / 0.5, (2.6 - remain) / 0.25 + 0.2);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  rr(ctx, 340, 72, 600, G.banner.sub ? 84 : 58, 16);
  ctx.fillStyle = 'rgba(6,28,40,.88)'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#ffd94d'; ctx.stroke();
  text(ctx, G.banner.title, 640, G.banner.sub ? 100 : 101, 30, '#ffd94d');
  if (G.banner.sub) text(ctx, G.banner.sub, 640, 132, 16.5, '#dff3ff', 'center', BODY, '600');
  ctx.restore();
}

function toast(G, ctx) {
  if (!G.message) return;
  pill(ctx, 640, 492, G.message, '#c93a26', '#fff', 17);
}

// ---------- combat screen ----------

function combatScreen(G, ctx) {
  const c = G.combat;
  sky(ctx, G);
  lighthouse(ctx, G, c.beamLane);
  lanes(ctx, G);
  keeper(ctx, G, 272, 452, 1.12);
  text(ctx, 'THE KEEPER', 272, 518, 15, '#ffe9c9');
  // keeper status chips
  const chips = [];
  if (c.block) chips.push([`BLOCK ${c.block}`, '#2e7fb8']);
  if (c.str) chips.push([`STR +${c.str}`, '#b7791f']);
  if (c.weak) chips.push([`WEAK ${c.weak}`, '#4d6fb8']);
  if (c.vuln) chips.push([`VULN ${c.vuln}`, '#7d4fc9']);
  chips.forEach(([label, bg], i) => pill(ctx, 272, 336 - i * 34, label, bg, '#fff', 14));
  for (const e of c.enemies) drawEnemy(G, ctx, e);
  // targeting hint
  if (G.selectedCard >= 0 || G.selectedPotion >= 0) {
    pill(ctx, 760, 92, 'CLICK AN ENEMY TO AIM — beam lane hits DOUBLE', '#c93a26', '#fff', 17);
  }
  // chain meter
  const threshold = G.run.relics.includes('chain-link') ? 2 : 3;
  rr(ctx, 350, 486, 288, 40, 20);
  ctx.fillStyle = 'rgba(6,28,40,.9)'; ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffd94d'; ctx.stroke();
  text(ctx, 'CHAIN', 404, 507, 17, '#ffd94d');
  for (let i = 0; i < threshold; i++) {
    ctx.beginPath(); ctx.arc(462 + i * 34, 506, 12, 0, 7);
    ctx.fillStyle = i < c.chain ? '#ffd94d' : 'rgba(255,255,255,.22)'; ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = '#fff3d6'; ctx.stroke();
  }
  text(ctx, '= +1 ENERGY', 462 + threshold * 34 + 34, 507, 13.5, '#ffe9c9');
  // potions
  G.run.potions.forEach((id, i) => {
    const def = POTION_BY_ID[id];
    const x = 650 + i * 62; const y = 486;
    const hov = hovering(G, x, y, 54, 40);
    rr(ctx, x, y - (hov ? 3 : 0), 54, 40, 12);
    ctx.fillStyle = G.selectedPotion === i ? '#c93a26' : '#27536e'; ctx.fill();
    ctx.lineWidth = 2.5; ctx.strokeStyle = '#ffe9a8'; ctx.stroke();
    drawIcon(ctx, def.icon, x + 27, y + 20 - (hov ? 3 : 0), 30, '#ffe9a8');
    if (hov) {
      rr(ctx, x - 90, y - 76, 234, 62, 12);
      ctx.fillStyle = 'rgba(6,28,40,.96)'; ctx.fill();
      ctx.strokeStyle = '#e8b64c'; ctx.stroke();
      text(ctx, def.name, x + 27, y - 58, 15, '#ffd94d');
      wrap(ctx, def.text, x + 27, y - 36, 216, 12.5, '#dff3ff', 15);
    }
    hit(G, x, y, 54, 40, 'potion', { idx: i });
  });
  // bottom table
  ctx.fillStyle = '#0a2e42';
  ctx.fillRect(0, 532, W, H - 532);
  ctx.fillStyle = '#e8a13c';
  ctx.fillRect(0, 532, W, 3);
  // energy orb
  const orbGrad = ctx.createRadialGradient(66, 596, 8, 76, 612, 52);
  orbGrad.addColorStop(0, '#ffb03a'); orbGrad.addColorStop(1, '#d84a35');
  ctx.beginPath(); ctx.arc(76, 612, 48, 0, 7);
  ctx.fillStyle = orbGrad; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#fff3d6'; ctx.stroke();
  text(ctx, `${c.energy}/${c.maxEnergy}`, 76, 608, 32, '#fff');
  text(ctx, 'ENERGY', 76, 678, 15, '#ffd94d');
  // draw + discard piles
  for (const [x, n, label] of [[136, c.drawPile.length, 'DRAW'], [1024, c.discard.length, 'DISCARD']]) {
    rr(ctx, x, 570, 56, 86, 10);
    ctx.fillStyle = '#14607e'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#9fc6d8'; ctx.stroke();
    drawIcon(ctx, 'lens', x + 28, 602, 32, '#ffe9a8');
    text(ctx, `${n}`, x + 28, 638, 23, '#fff');
    text(ctx, label, x + 28, 680, 13, '#9fc6d8');
  }
  // hand
  const n = c.hand.length;
  const cardW = 158; const cardH = 192;
  const spacing = n > 1 ? Math.min(164, 660 / (n - 1)) : 0;
  const startX = 608 - (spacing * (n - 1)) / 2 - cardW / 2;
  c.hand.forEach((card, i) => {
    const x = startX + i * spacing;
    const hov = hovering(G, x, 540, cardW, cardH);
    const lift = G.selectedCard === i ? 44 : hov ? 30 : 0;
    const affordable = cardCost(card) <= c.energy;
    ctx.save();
    if (!affordable) ctx.globalAlpha = 0.62;
    drawCard(ctx, card, x, 540 - lift, cardW, cardH, {
      tilt: (i - (n - 1) / 2) * 0.022, lift: lift > 0,
      selected: G.selectedCard === i, affordable, key: i + 1,
    });
    ctx.restore();
    hit(G, x, 540 - lift, cardW, cardH, 'card', { idx: i });
  });
  if (!n) text(ctx, 'No cards in hand — end the turn.', 640, 630, 20, '#9fc6d8');
  // end turn
  button(G, ctx, 1096, 566, 168, 72, 'END TURN ▶', 'endTurn', {}, { size: 24, bg: '#c93a26', hover: '#e25822' });
  text(ctx, 'E / Space', 1180, 660, 15, '#9fc6d8');
  toast(G, ctx);
}

// ---------- title / help ----------

function titleScreen(G, ctx) {
  sky(ctx, G);
  const beamLane = Math.floor(G.time / 2.2) % 3;
  lighthouse(ctx, G, beamLane);
  lanes(ctx, { ...G, combat: { beamLane, beamDir: 1, powers: {} } });
  keeper(ctx, G, 258, 452, 1.15);
  // sample storm silhouettes in the lanes
  const samples = [
    { uid: 9001, shape: 'gull', color: '#e8eef2', dark: '#8fa5b3', scale: 0.95, lane: 0, step: 3 },
    { uid: 9002, shape: 'captain', color: '#31597e', dark: '#1c3550', scale: 1.15, lane: 1, step: 4 },
    { uid: 9003, shape: 'crab', color: '#e2583e', dark: '#9c3520', scale: 1.05, lane: 2, step: 3 },
  ];
  for (const s of samples) {
    const pos = enemyPos(s);
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.scale(s.scale, s.scale);
    enemyShape(ctx, { ...s, flash: 0 }, G.time);
    ctx.restore();
  }
  // title block
  rr(ctx, 330, 66, 620, 196, 24);
  ctx.fillStyle = 'rgba(6,28,40,.82)'; ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#ffd94d'; ctx.stroke();
  text(ctx, 'LAST LIGHT', 640, 128, 84, '#ffd94d');
  text(ctx, 'S T O R M   D E C K', 640, 182, 30, '#dff3ff');
  pill(ctx, 640, 228, 'ATTACKS IN THE BEAM DEAL DOUBLE DAMAGE', '#c93a26', '#fff', 18);
  button(G, ctx, 470, 452, 340, 76, '▶  START THE CLIMB', 'start', {}, { size: 28 });
  button(G, ctx, 520, 544, 240, 56, 'HOW TO PLAY', 'help', {}, { size: 21, bg: '#27536e', hover: '#2e7fb8' });
  text(ctx, 'A roguelike deckbuilder · 15 floors · 36 cards · one lighthouse', 640, 640, 17, '#dff3ff', 'center', BODY, '600');
  text(ctx, 'Mouse or keys 1-5 · E ends turn · D deck · M mute', 640, 672, 15, '#9fc6d8', 'center', BODY, '600');
}

function helpScreen(G, ctx) {
  sky(ctx, G);
  lighthouse(ctx, G, 1);
  rr(ctx, 300, 44, 680, 632, 24);
  ctx.fillStyle = 'rgba(6,28,40,.94)'; ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = '#ffd94d'; ctx.stroke();
  text(ctx, 'HOW TO PLAY', 640, 92, 40, '#ffd94d');
  const lines = [
    ['THE TWIST', 'The storm climbs 3 lanes toward your lighthouse. Every enemy advances 1 step each turn. Reach the light and it smashes you, then falls back.'],
    ['THE BEAM', 'Your beam covers ONE lane and sweeps to the next lane every turn (watch the arrow). Attacks into the beam deal DOUBLE damage and build Chain: 3 Chain pays +1 Energy and a draw.'],
    ['POSITION IS POWER', 'Rotate the beam with cards, drag monsters into the light, shove them back down their lane. A card in the right lane is worth two in the wrong one.'],
    ['THE CLIMB', '15 floors: battles, elites with relics, a salvage shop, rests to heal or upgrade, strange events, and the Mother of Storms at the top. Win a fight, draft 1 of 3 cards.'],
    ['CONTROLS', 'Click a card (or 1-5), then click an enemy to aim. E or Space ends the turn. Click potions to drink them. D shows your deck, Esc pauses, M mutes.'],
  ];
  let y = 140;
  for (const [head, body] of lines) {
    text(ctx, head, 640, y, 19, '#ffb03a');
    const used = wrap(ctx, body, 640, y + 30, 590, 16.5, '#eaf6ff', 22);
    y += 44 + used * 22;
  }
  button(G, ctx, 530, 606, 220, 52, '◀ BACK', 'back', {}, { size: 21, bg: '#27536e' });
}

// ---------- map ----------

const ROOM_STYLE = {
  battle: ['sword', '#d84a35', 'BATTLE'],
  elite: ['skull', '#7d4fc9', 'ELITE'],
  rest: ['flame', '#2fae8f', 'REST'],
  shop: ['key', '#b7791f', 'SHOP'],
  event: ['eye', '#4d6fb8', 'EVENT'],
  boss: ['skull', '#8c1f1f', 'BOSS'],
};

function mapScreen(G, ctx) {
  sky(ctx, G);
  lighthouse(ctx, G, 1);
  keeper(ctx, G, 258, 452, 0.95);
  rr(ctx, 330, 74, 620, 612, 22);
  ctx.fillStyle = 'rgba(6,28,40,.9)'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#e8b64c'; ctx.stroke();
  text(ctx, 'THE CLIMB', 640, 106, 32, '#ffd94d');
  text(ctx, '15 floors to dawn', 640, 134, 15, '#9fc6d8', 'center', BODY, '600');
  const nodeXY = (node) => ({
    x: 470 + node.col * 170 + ((node.floor * 37 + node.col * 53) % 41) - 20,
    y: 652 - node.floor * 31,
  });
  // paths
  for (const node of G.map.nodes) {
    const a = nodeXY(node);
    for (const nextId of node.next) {
      const b = nodeXY(G.map.nodes.find((n) => n.id === nextId));
      const live = G.available.includes(nextId) && G.currentNode?.id === node.id;
      ctx.strokeStyle = live ? '#ffd94d' : 'rgba(180,220,240,.34)';
      ctx.lineWidth = live ? 4.5 : 2.5;
      ctx.setLineDash(live ? [] : [6, 7]);
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.setLineDash([]);
    }
  }
  for (const node of G.map.nodes) {
    const { x, y } = nodeXY(node);
    const [icon, color] = ROOM_STYLE[node.type];
    const available = G.available.includes(node.id);
    const r = node.type === 'boss' ? 30 : 21;
    if (available) {
      ctx.save();
      ctx.globalAlpha = 0.55 + Math.sin(G.time * 4.5) * 0.3;
      ctx.beginPath(); ctx.arc(x, y, r + 11, 0, 7);
      ctx.strokeStyle = '#ffd94d'; ctx.lineWidth = 5; ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
    ctx.fillStyle = node.done ? '#3d4c58' : color; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = available ? '#fff3d6' : 'rgba(255,255,255,.55)'; ctx.stroke();
    drawIcon(ctx, icon, x, y, r * 1.15, node.done ? '#9fc6d8' : '#fff');
    if (node.done) {
      ctx.strokeStyle = '#7dff9a'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x + r - 4, y - r + 2); ctx.lineTo(x + r + 3, y - r + 9); ctx.lineTo(x + r + 13, y - r - 6); ctx.stroke();
    }
    if (node.type === 'boss') pill(ctx, x + 118, y, 'MOTHER OF STORMS', '#8c1f1f', '#ffd9d2', 13);
    if (available) hit(G, x - r - 8, y - r - 8, (r + 8) * 2, (r + 8) * 2, 'node', { id: node.id });
  }
  if (G.currentNode) {
    const { x, y } = nodeXY(G.currentNode);
    text(ctx, 'YOU ▶', x - 58, y, 16, '#ffd94d');
  }
  // legend
  rr(ctx, 978, 110, 268, 478, 20);
  ctx.fillStyle = 'rgba(6,28,40,.92)'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = '#e8b64c'; ctx.stroke();
  text(ctx, 'ROOMS', 1112, 142, 24, '#ffd94d');
  Object.entries(ROOM_STYLE).forEach(([type, [icon, color, label]], i) => {
    const y = 188 + i * 48;
    ctx.beginPath(); ctx.arc(1024, y, 19, 0, 7);
    ctx.fillStyle = color; ctx.fill();
    drawIcon(ctx, icon, 1024, y, 24, '#fff');
    text(ctx, label, 1058, y + 1, 18, '#eaf6ff', 'left');
  });
  wrap(ctx, 'Click a glowing room to climb. Elites pay relics. The beam sweeps one lane each turn; attacks in its light deal DOUBLE.',
    1112, 486, 228, 14.5, '#cfe8f5', 20);
  toast(G, ctx);
}

// ---------- reward / shop / rest / event / end ----------

function panel(ctx, x, y, w, h) {
  rr(ctx, x, y, w, h, 24);
  ctx.fillStyle = 'rgba(6,28,40,.93)'; ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = '#ffd94d'; ctx.stroke();
}

function rewardScreen(G, ctx) {
  sky(ctx, G, 0.25);
  lighthouse(ctx, G, 1);
  keeper(ctx, G, 258, 452, 1.05);
  panel(ctx, 330, 78, 740, 596);
  const r = G.reward;
  text(ctx, r.kind === 'elite' ? 'ELITE DOWN!' : 'THE LANE IS CLEAR!', 700, 126, 38, '#ffd94d');
  const gains = [`+${r.gold} gold`];
  if (r.relic) gains.push(`Relic: ${RELIC_BY_ID[r.relic].name}`);
  if (r.potion) gains.push(`Potion: ${POTION_BY_ID[r.potion].name}`);
  text(ctx, gains.join('   ·   '), 700, 166, 19, '#7dff9a');
  text(ctx, 'Draft one card into your deck:', 700, 200, 19, '#dff3ff', 'center', BODY, '600');
  r.cards.forEach((card, i) => {
    const x = 392 + i * 216;
    const hov = hovering(G, x, 228, 196, 300);
    drawCard(ctx, card, x, 228 - (hov ? 14 : 0), 196, 300, { lift: hov });
    hit(G, x, 228, 196, 300, 'rewardCard', { idx: i });
  });
  button(G, ctx, 560, 572, 280, 58, 'SKIP  (+15 GOLD)', 'rewardSkip', {}, { size: 21, bg: '#27536e' });
}

function shopScreen(G, ctx) {
  sky(ctx, G);
  lighthouse(ctx, G, 2);
  keeper(ctx, G, 258, 452, 1.0);
  panel(ctx, 300, 74, 900, 612);
  text(ctx, 'SALVAGE SKIFF', 750, 116, 36, '#ffd94d');
  text(ctx, `"Everything the storm washed up, keeper. ${G.run.gold} gold in your pocket."`, 750, 150, 16.5, '#cfe8f5', 'center', BODY, '600');
  const s = G.shop;
  s.cards.forEach((item, i) => {
    const x = 344 + i * 196;
    const hov = hovering(G, x, 182, 176, 252) && !item.sold;
    ctx.save();
    if (item.sold) ctx.globalAlpha = 0.45;
    drawCard(ctx, item.card, x, 182 - (hov ? 10 : 0), 176, 252, { lift: hov, price: item.price, sold: item.sold });
    ctx.restore();
    if (!item.sold) hit(G, x, 182, 176, 252, 'shopCard', { idx: i });
  });
  // relic + potions + remove row
  const y = 486;
  if (s.relic) {
    const relic = RELIC_BY_ID[s.relic];
    rr(ctx, 344, y, 330, 96, 16);
    ctx.fillStyle = s.relicSold ? '#3d4c58' : '#14607e'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#e8b64c'; ctx.stroke();
    drawIcon(ctx, relic.icon, 392, y + 48, 52, '#ffe9a8');
    text(ctx, s.relicSold ? 'SOLD' : relic.name, 430, y + 28, 19, '#ffd94d', 'left');
    wrap(ctx, relic.text, 430, y + 58, 226, 13.5, '#eaf6ff', 17, BODY, 'left');
    if (!s.relicSold) {
      pill(ctx, 618, y + 24, `${s.relicPrice} G`, '#b7791f', '#fff', 15);
      hit(G, 344, y, 330, 96, 'shopRelic');
    }
  }
  s.potions.forEach((item, i) => {
    const x = 700 + i * 150;
    const def = POTION_BY_ID[item.id];
    rr(ctx, x, y, 134, 96, 16);
    ctx.fillStyle = item.sold ? '#3d4c58' : '#27536e'; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#9fc6d8'; ctx.stroke();
    drawIcon(ctx, def.icon, x + 67, y + 34, 44, '#ffe9a8');
    text(ctx, item.sold ? 'SOLD' : `${def.name}`, x + 67, y + 66, 13.5, '#eaf6ff');
    if (!item.sold) {
      text(ctx, `${item.price} GOLD`, x + 67, y + 84, 13, '#ffd94d');
      hit(G, x, y, 134, 96, 'shopPotion', { idx: i });
    }
  });
  button(G, ctx, 344, 606, 330, 56, s.removed ? 'CARD REMOVED' : `REMOVE A CARD · ${s.removePrice} G`,
    'shopRemove', {}, { size: 18, bg: '#7d4fc9', disabled: s.removed });
  button(G, ctx, 830, 606, 300, 56, 'LEAVE ▶', 'leave', {}, { size: 22 });
  toast(G, ctx);
}

function restScreen(G, ctx) {
  sky(ctx, G, 0.15);
  lighthouse(ctx, G, 1);
  keeper(ctx, G, 420, 452, 1.5);
  // campfire
  const flick = 1 + Math.sin(G.time * 9) * 0.12;
  ctx.save();
  ctx.translate(640, 500);
  ctx.scale(flick, flick);
  drawIcon(ctx, 'flame', 0, 0, 110, '#ff8a3c');
  drawIcon(ctx, 'flame', 0, 12, 64, '#ffd94d');
  ctx.restore();
  ctx.strokeStyle = '#5d3a22'; ctx.lineWidth = 12; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(580, 548); ctx.lineTo(700, 528); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(580, 528); ctx.lineTo(700, 548); ctx.stroke();
  panel(ctx, 700, 120, 470, 470);
  text(ctx, 'SHELTERED REST', 935, 172, 34, '#ffd94d');
  wrap(ctx, 'A lee in the rock where the wind cannot reach. The lamp burns low and steady. Dawn is still floors away.',
    935, 222, 400, 17, '#eaf6ff', 24);
  if (G.rest.result) {
    wrap(ctx, G.rest.result, 935, 318, 400, 19, '#7dff9a', 26);
    button(G, ctx, 795, 470, 280, 62, 'CLIMB ON ▶', 'leave', {}, { size: 23 });
  } else {
    const heal = Math.round(G.run.maxHp * 0.32);
    button(G, ctx, 760, 310, 350, 70, `SLEEP · HEAL ${heal} HP`, 'restHeal', {}, { size: 22, bg: '#2fae8f', hover: '#37c49c' });
    button(G, ctx, 760, 400, 350, 70, 'TUNE THE LENS · UPGRADE', 'restUpgrade', {}, { size: 20, bg: '#7d4fc9', hover: '#9668e0' });
    text(ctx, 'Choose one. The storm does not wait twice.', 935, 520, 15, '#9fc6d8', 'center', BODY, '600');
  }
}

function eventScreen(G, ctx) {
  sky(ctx, G);
  lighthouse(ctx, G, 0);
  keeper(ctx, G, 258, 452, 1.05);
  const ev = G.event;
  panel(ctx, 380, 96, 640, 540);
  ctx.beginPath(); ctx.arc(700, 196, 52, 0, 7);
  ctx.fillStyle = '#14607e'; ctx.fill();
  ctx.lineWidth = 3.5; ctx.strokeStyle = '#ffd94d'; ctx.stroke();
  drawIcon(ctx, ev.def.icon, 700, 196, 72, '#ffe9a8');
  text(ctx, ev.def.title.toUpperCase(), 700, 286, 32, '#ffd94d');
  wrap(ctx, ev.def.body, 700, 340, 540, 18, '#eaf6ff', 26);
  if (ev.result) {
    wrap(ctx, ev.result, 700, 452, 540, 20, '#7dff9a', 28);
    button(G, ctx, 560, 536, 280, 60, 'CLIMB ON ▶', 'leave', {}, { size: 23 });
  } else {
    ev.def.choices.forEach((choice, i) => {
      const y = 448 + i * 88;
      const hov = hovering(G, 450, y, 500, 74);
      rr(ctx, 450, y - (hov ? 3 : 0), 500, 74, 16);
      ctx.fillStyle = hov ? '#2e7fb8' : '#27536e'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = '#ffe9a8'; ctx.stroke();
      text(ctx, choice.label, 700, y + 24 - (hov ? 3 : 0), 21, '#fff');
      text(ctx, choice.desc, 700, y + 52 - (hov ? 3 : 0), 15.5, '#cfe8f5', 'center', BODY, '600');
      hit(G, 450, y, 500, 74, 'eventChoice', { idx: i });
    });
  }
}

function endScreen(G, ctx) {
  const won = G.end.won;
  sky(ctx, G, won ? 1 : 0);
  if (!won) {
    ctx.fillStyle = 'rgba(4,16,24,.55)';
    ctx.fillRect(0, 0, W, H);
  }
  lighthouse(ctx, G, won ? 1 : null);
  keeper(ctx, G, 258, 452, 1.15);
  panel(ctx, 400, 84, 640, 560);
  text(ctx, won ? 'DAWN BREAKS' : 'THE LIGHT GOES OUT', 720, 150, 46, won ? '#ffd94d' : '#ff9d8a');
  wrap(ctx, won
    ? 'The Mother of Storms folds into ordinary rain. Ships you will never see steer by your light tonight.'
    : `The storm took the rock on floor ${G.run.floor}. Somewhere below, a new keeper is already climbing.`,
    720, 208, 540, 18, '#eaf6ff', 26);
  // grade
  ctx.beginPath(); ctx.arc(720, 330, 62, 0, 7);
  ctx.fillStyle = won ? '#b7791f' : '#3d4c58'; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = '#ffd94d'; ctx.stroke();
  text(ctx, G.end.grade, 720, 334, 72, '#fff');
  text(ctx, `SCORE ${G.end.score}`, 720, 424, 28, '#ffd94d');
  const r = G.run;
  const stats = [
    [`Floor reached`, `${r.floor}/15`], ['Monsters down', `${r.kills}`],
    ['Elites beaten', `${r.elites}`], ['Cards played', `${r.cardsPlayed}`],
    ['Deck size', `${r.deck.length}`], ['Relics', `${r.relics.length}`],
  ];
  stats.forEach(([label, value], i) => {
    const x = 540 + (i % 3) * 180;
    const y = 472 + Math.floor(i / 3) * 52;
    text(ctx, value, x, y, 24, '#fff');
    text(ctx, label.toUpperCase(), x, y + 24, 12, '#9fc6d8');
  });
  button(G, ctx, 480, 580, 240, 58, '↻ NEW RUN (R)', 'restart', {}, { size: 21 });
  button(G, ctx, 740, 580, 240, 58, 'TITLE', 'title', {}, { size: 21, bg: '#27536e' });
}

// ---------- modals ----------

function deckModal(G, ctx) {
  ctx.fillStyle = 'rgba(4,16,24,.78)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 90, 70, 1100, 590);
  const picking = G.pickMode;
  text(ctx, picking === 'upgrade' ? 'CHOOSE A CARD TO UPGRADE'
    : picking === 'remove' ? 'CHOOSE A CARD TO REMOVE'
    : `YOUR DECK · ${G.run.deck.length} CARDS`, 640, 112, 30, '#ffd94d');
  const deck = [...G.run.deck].sort((a, b) =>
    CARD_BY_ID[a.id].name.localeCompare(CARD_BY_ID[b.id].name));
  const cols = 6;
  const cw = 158; const ch = 196;
  deck.slice(0, 24).forEach((card, i) => {
    const x = 140 + (i % cols) * 172;
    const y = 142 + Math.floor(i / cols) * 208;
    if (y + ch > 650) return;
    const realIdx = G.run.deck.indexOf(card);
    const dim = picking === 'upgrade' && card.up;
    const hov = picking && !dim && hovering(G, x, y, cw, ch);
    ctx.save();
    if (dim) ctx.globalAlpha = 0.4;
    drawCard(ctx, card, x, y - (hov ? 8 : 0), cw, ch, { lift: hov });
    ctx.restore();
    if (picking && !dim) hit(G, x, y, cw, ch, 'pickCard', { idx: realIdx });
  });
  if (deck.length > 24) text(ctx, `+ ${deck.length - 24} more cards`, 640, 632, 16, '#9fc6d8');
  button(G, ctx, 1090, 88, 64, 44, '✕', 'closeModal', {}, { size: 22, bg: '#c93a26' });
}

function pauseModal(G, ctx) {
  ctx.fillStyle = 'rgba(4,16,24,.72)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 440, 190, 400, 340);
  text(ctx, 'PAUSED', 640, 248, 40, '#ffd94d');
  text(ctx, 'The storm holds its breath.', 640, 290, 16, '#cfe8f5', 'center', BODY, '600');
  button(G, ctx, 510, 326, 260, 56, 'RESUME', 'pause', {}, { size: 22, bg: '#2fae8f' });
  button(G, ctx, 510, 396, 260, 56, 'HOW TO PLAY', 'help', {}, { size: 20, bg: '#27536e' });
  button(G, ctx, 510, 466, 260, 56, 'ABANDON RUN', 'title', {}, { size: 20, bg: '#c93a26' });
}

// ---------- dispatcher ----------

export function draw(G, ctx) {
  G.hits = [];
  ctx.save();
  if (G.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  }
  switch (G.screen) {
    case 'title': titleScreen(G, ctx); break;
    case 'help': helpScreen(G, ctx); if (G.run) hud(G, ctx); break;
    case 'map': mapScreen(G, ctx); hud(G, ctx); break;
    case 'combat': combatScreen(G, ctx); hud(G, ctx); break;
    case 'reward': rewardScreen(G, ctx); hud(G, ctx); break;
    case 'shop': shopScreen(G, ctx); hud(G, ctx); break;
    case 'rest': restScreen(G, ctx); hud(G, ctx); break;
    case 'event': eventScreen(G, ctx); hud(G, ctx); break;
    case 'end': endScreen(G, ctx); hud(G, ctx); break;
    default: titleScreen(G, ctx);
  }
  if (G.screen !== 'title') banner(G, ctx);
  if (G.modal === 'deck' || G.pickMode) deckModal(G, ctx);
  else if (G.modal === 'pause') pauseModal(G, ctx);
  // flying cards, particles, floaters on top
  for (const fly of flyCards) {
    const t = Math.min(1, fly.t);
    const x = fly.x0 + (fly.x1 - fly.x0) * t;
    const y = fly.y0 + (fly.y1 - fly.y0) * t - Math.sin(t * Math.PI) * 130;
    ctx.save();
    ctx.globalAlpha = 1 - t * 0.25;
    drawCard(ctx, { id: fly.cardId, up: fly.up }, x - 52, y - 74, 104, 148, { tilt: (t - 0.5) * 0.7 });
    ctx.restore();
  }
  for (const p of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.8));
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    ctx.restore();
  }
  for (const f of floaters) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life / (f.max * 0.55)));
    ctx.font = `900 ${f.big ? 34 : 23}px ${FONT}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(6,28,40,.9)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
  ctx.restore();
}
