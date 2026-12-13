// Boot, fixed-stage scaling, the frame loop, and screenshot staging.
import { newGame, doAction } from './world.js';
import { draw, updateFx, W, H } from './render.js';
import { attachInput } from './input.js';
import { initAudio, setMuted, isMuted } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed')) || 7;

const G = newGame(seed);
G.muted = false;
const view = { scale: 1, ox: 0, oy: 0 };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  view.scale = Math.min(canvas.width / W, canvas.height / H);
  view.ox = (canvas.width - W * view.scale) / 2;
  view.oy = (canvas.height - H * view.scale) / 2;
}
window.addEventListener('resize', resize);
resize();

function onAction(action, data = {}) {
  initAudio();
  if (action === 'mute') {
    setMuted(!isMuted());
    G.muted = isMuted();
    return;
  }
  if (action === 'help' && G.modal === 'pause') G.modal = null;
  doAction(G, action, data);
  announce();
}

function announce() {
  if (!G.run) { status.textContent = 'LAST LIGHT title screen.'; return; }
  const c = G.combat;
  status.textContent = G.screen === 'combat' && c
    ? `Floor ${G.run.floor}, turn ${c.turn}. HP ${G.run.hp}, energy ${c.energy}. ` +
      `${c.enemies.filter((e) => !e.dead).length} enemies. Beam on lane ${c.beamLane + 1}.`
    : `Floor ${G.run.floor}. HP ${G.run.hp} of ${G.run.maxHp}. Gold ${G.run.gold}. Screen: ${G.screen}.`;
}

attachInput(canvas, G, view, onAction);

if (shot) {
  stageShot(G, shot, seed);
  if (G.shotEnterNode !== undefined) {
    doAction(G, 'node', { id: G.shotEnterNode });
    G.banner = null;
    G.events.length = 0;
  }
  // One draw fills enemy positions, then staged floaters land on them.
  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  draw(G, ctx);
  if (G.shotFloaters) {
    G.events.push(...G.shotFloaters);
    updateFx(G, 0.01);
  }
}

window.__game = G;
window.__doAction = (action, data) => onAction(action, data);
announce();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) {
    G.time += dt;
    updateFx(G, dt);
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#06222e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
  draw(G, ctx);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
