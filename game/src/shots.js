// Staged scenes for screenshots (?shot=cover|map|reward|end&seed=7).
// Every shot is the real game in a real state, arranged at its best moment.
import { startRun, startCombat, nodeById } from './world.js';

let uid = 5000;
const card = (id, up = false) => ({ uid: uid++, id, up });
function foe(id, name, shape, color, dark, scale, lane, step, hp, maxHp, pattern, extra = {}) {
  return {
    uid: uid++, id, name, shape, color, dark, scale, lane, step, hp, maxHp,
    block: 0, str: 0, vuln: 0, weak: 0, salt: 0, pattern, intentIdx: 0,
    charged: false, phase2: false, flash: 0, lunge: 0, dead: false, elite: false, ...extra,
  };
}

function richRun(G, seed) {
  startRun(G, seed);
  G.run.hp = 62; G.run.maxHp = 80; G.run.gold = 143;
  G.run.relics = ['brass-lens', 'storm-bell', 'gull-feather'];
  G.run.potions = ['ember-flask', 'beam-oil'];
  G.run.deck.push(
    card('beam-lance'), card('storm-hook'), card('anchor-drop', true),
    card('bell-toll'), card('focus-lens'), card('oil-flare'), card('sandbag-wall'), card('gull-screech'),
  );
  G.time = 12.4;
}

export function stageShot(G, name, seed = 7) {
  richRun(G, seed);
  if (name === 'cover' || name === 'boss') {
    G.run.floor = name === 'boss' ? 15 : 6;
    startCombat(G, name === 'boss' ? 'boss' : 'elite');
    const c = G.combat;
    if (name === 'boss') {
      c.enemies = [foe('mother-of-storms', 'MOTHER OF STORMS', 'mother', '#274b73', '#12283f', 1.55, 1, 3, 96, 165,
        [{ kind: 'charge' }], { str: 2, vuln: 2 })];
      c.enemies[0].charged = true;
    } else {
      c.enemies = [
        foe('storm-gull', 'Storm Gull', 'gull', '#e8eef2', '#8fa5b3', 0.9, 0, 4, 15, 22,
          [{ kind: 'attack', dmg: 5, hits: 1 }]),
        foe('captain-squall', 'Captain Squall', 'captain', '#31597e', '#1c3550', 1.14, 1, 3, 82, 86,
          [{ kind: 'attack', dmg: 13, hits: 1 }], { vuln: 2, elite: true }),
        foe('reef-crab', 'Reef Crab', 'crab', '#e2583e', '#9c3520', 1.0, 2, 2, 24, 36,
          [{ kind: 'attack', dmg: 6, hits: 2 }], { salt: 3, weak: 1 }),
      ];
    }
    c.hand = [card('beam-lance'), card('storm-hook'), card('sandbag-wall'), card('oil-flare'), card('slew-beam')];
    c.drawPile = Array.from({ length: 8 }, () => card('lamp-jab'));
    c.discard = Array.from({ length: 5 }, () => card('shutter-guard'));
    c.energy = 3; c.maxEnergy = 3; c.block = 9; c.str = 1; c.chain = 2;
    c.beamLane = 1; c.beamDir = 1; c.turn = 3;
    G.banner = null;
    G.shotFloaters = [
      { type: 'floater', uid: c.enemies[name === 'boss' ? 0 : 1].uid, text: '-70 BEAM!', color: '#ffd94d', big: true, dx: -152, dy: -36 },
    ];
  } else if (name === 'map') {
    // Walk a plausible path to floor 6 so the chart shows progress and choices.
    let node = G.map.byFloor[0][0];
    for (let f = 0; f < 5; f++) {
      node.done = true;
      G.currentNode = node;
      G.available = node.next;
      node = nodeById(G, node.next[0]);
    }
    G.run.floor = 6;
    G.banner = null;
  } else if (name === 'reward') {
    G.run.floor = 7;
    G.screen = 'reward';
    G.reward = {
      kind: 'elite', gold: 68, relic: 'chain-link', potion: 'tide-tonic',
      cards: [card('beam-lance', true), card('wide-beam'), card('chain-storm')],
    };
    G.banner = null;
  } else if (name === 'end') {
    G.run.floor = 15; G.run.kills = 23; G.run.elites = 3;
    G.run.cardsPlayed = 118; G.run.hp = 41; G.run.gold = 212;
    G.screen = 'end';
    G.end = { won: true, score: 4386, grade: 'S' };
    G.banner = null;
  } else if (name === 'shop' || name === 'rest' || name === 'event') {
    G.run.floor = 8;
    const type = name;
    const node = G.map.nodes.find((n) => n.type === type) || G.map.byFloor[7][0];
    G.available = [node.id];
    G.currentNode = null;
    // Enter through the real action path in main via this marker.
    G.shotEnterNode = node.id;
  } else if (name === 'title' || name === 'help') {
    G.run = null;
    G.time = 2.6;
    G.screen = name;
    G.banner = null;
  }
  G.events.length = 0;
  return G;
}
