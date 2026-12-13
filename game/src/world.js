// Game state and rules. No DOM here: render.js draws state, input.js forwards
// actions, and world pushes events (floaters, sounds, shake) for render to consume.
//
// The twist: the storm climbs three lanes toward your lighthouse. Every enemy
// advances one step each turn; reach the light and it smashes you. Your beam
// covers ONE lane and sweeps to the next every turn. Attacks into the beam
// deal DOUBLE damage and build Chain. Rotate the beam, drag monsters into
// the light, shove them back down their lane. That positioning fight is the game.
import { makeRng } from './random.js';
import { CARDS, CARD_BY_ID, STARTER_DECK, REWARD_POOL, RELICS, POTIONS, cardFx, cardCost } from './cards.js';
import { ENEMY_BY_ID, BOSS, encounterFor } from './enemies.js';
import { generateMap, FLOORS } from './mapgen.js';

let uidCounter = 1;
const inst = (id, up = false) => ({ uid: uidCounter++, id, up });

export function newGame(seed = Math.floor(Math.random() * 1e9)) {
  const G = {
    screen: 'title', seed, rng: makeRng(seed), events: [], hits: [],
    hover: null, modal: null, pickMode: null, message: '', banner: null,
    run: null, map: null, combat: null, reward: null, shop: null,
    event: null, rest: null, end: null, available: [], currentNode: null,
    selectedCard: -1, selectedPotion: -1, time: 0, shake: 0,
  };
  return G;
}

export function startRun(G, seed = G.seed) {
  G.seed = seed;
  G.rng = makeRng(seed);
  G.run = {
    hp: 80, maxHp: 80, gold: 99, deck: STARTER_DECK.map((id) => inst(id)),
    relics: [], potions: ['ember-flask'], floor: 0, kills: 0,
    cardsPlayed: 0, turns: 0, damageDealt: 0, elites: 0,
  };
  G.map = generateMap(G.rng);
  G.available = G.map.byFloor[0].map((n) => n.id);
  G.currentNode = null;
  G.combat = null; G.reward = null; G.shop = null; G.event = null; G.end = null;
  G.modal = null; G.pickMode = null; G.selectedCard = -1; G.selectedPotion = -1;
  G.screen = 'map';
  setBanner(G, 'THE STORM IS CLIMBING', 'Pick a glowing room. Reach the top before dawn.');
  return G;
}

function setBanner(G, title, sub = '') {
  G.banner = { title, sub, until: G.time + 2.6 };
  G.events.push({ type: 'banner' });
}
function floater(G, uid, text, color = '#fff', big = false) {
  G.events.push({ type: 'floater', uid, text, color, big });
}
function sfx(G, name) { G.events.push({ type: 'sfx', name }); }
function hasRelic(G, id) { return G.run.relics.includes(id); }

export function nodeById(G, id) { return G.map.nodes.find((n) => n.id === id); }

function enterNode(G, node) {
  G.currentNode = node;
  G.run.floor = node.floor;
  G.selectedCard = -1; G.selectedPotion = -1;
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    startCombat(G, node.type);
  } else if (node.type === 'shop') {
    G.shop = makeShop(G);
    G.screen = 'shop';
    sfx(G, 'gold');
  } else if (node.type === 'rest') {
    G.rest = { used: false };
    G.screen = 'rest';
  } else if (node.type === 'event') {
    G.event = makeEvent(G);
    G.screen = 'event';
  }
}

function completeNode(G) {
  const node = G.currentNode;
  if (node) {
    node.done = true;
    G.available = node.next.filter((id) => !nodeById(G, id).done);
  }
  G.combat = null; G.reward = null; G.shop = null; G.event = null; G.rest = null;
  G.selectedCard = -1; G.selectedPotion = -1; G.pickMode = null;
  G.screen = 'map';
}

// ---------- combat ----------

function makeEnemy(G, id, lane, floor, kind) {
  const def = id === BOSS.id ? BOSS : ENEMY_BY_ID[id];
  const scale = 1 + Math.max(0, floor - 1) * 0.032 + (kind === 'elite' ? 0.22 : 0);
  const hp = Math.round(def.hp * scale * G.rng.next() * 0.12 + def.hp * scale * 0.94);
  return {
    uid: uidCounter++, id, name: def.name, shape: def.shape, color: def.color, dark: def.dark,
    scale: def.scale, lane, step: id === BOSS.id ? 3 : G.rng.int(3, 4),
    hp, maxHp: hp, block: 0, str: kind === 'elite' ? 1 : 0,
    vuln: 0, weak: hasRelic(G, 'fog-lamp') ? 1 : 0, salt: 0,
    pattern: def.pattern, intentIdx: G.rng.int(0, def.pattern.length - 1),
    charged: false, phase2: false, flash: 0, lunge: 0, dead: false, elite: kind === 'elite',
  };
}

export function startCombat(G, kind) {
  const floor = G.run.floor;
  const ids = encounterFor(floor, kind, G.rng);
  const lanes = G.rng.shuffle([0, 1, 2]);
  const enemies = ids.map((id, i) => makeEnemy(G, id, kind === 'boss' ? 1 : lanes[i % 3], floor, kind));
  const drawPile = G.rng.shuffle(G.run.deck.map((c) => ({ ...c })));
  G.combat = {
    kind, enemies, drawPile, discard: [], exhaustPile: [], hand: [],
    energy: 3, maxEnergy: 3, block: hasRelic(G, 'iron-shutter') ? 9 : 0,
    str: 0, weak: 0, vuln: 0, beamLane: 1, beamDir: 1, chain: 0,
    turn: 0, powers: {}, spikes: 0, firstBeamUsed: false, over: false,
  };
  G.screen = 'combat';
  if (kind === 'boss') setBanner(G, 'MOTHER OF STORMS', 'She fills the middle lane. Keep her in the light.');
  else if (kind === 'elite') setBanner(G, 'ELITE!', 'It guards a relic. Drag it into the beam.');
  startTurn(G, true);
}

function drawCards(G, n) {
  const c = G.combat;
  for (let i = 0; i < n; i++) {
    if (!c.drawPile.length) {
      if (!c.discard.length) return;
      c.drawPile = G.rng.shuffle(c.discard);
      c.discard = [];
    }
    if (c.hand.length >= 10) return;
    c.hand.push(c.drawPile.pop());
  }
}

function startTurn(G, first = false) {
  const c = G.combat;
  c.turn++;
  G.run.turns++;
  c.block = first ? c.block : 0;
  c.maxEnergy = 3 + (c.powers.dawnkey ? 1 : 0);
  c.energy = c.maxEnergy + (first && hasRelic(G, 'storm-bell') ? 1 : 0);
  c.firstBeamUsed = false;
  drawCards(G, 5 + (first && hasRelic(G, 'gull-feather') ? 1 : 0));
  G.selectedCard = -1; G.selectedPotion = -1;
}

function livingEnemies(G) { return G.combat.enemies.filter((e) => !e.dead); }

function damageEnemy(G, enemy, raw, opts = {}) {
  if (enemy.dead) return 0;
  let dmg = Math.max(0, Math.round(raw));
  if (enemy.vuln > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(enemy.block, dmg);
  enemy.block -= blocked;
  dmg -= blocked;
  enemy.hp -= dmg;
  enemy.flash = 1;
  G.run.damageDealt += dmg;
  floater(G, enemy.uid, dmg > 0 ? `-${dmg}${opts.beam ? ' BEAM!' : ''}` : 'BLOCKED',
    opts.beam ? '#ffd94d' : '#ffffff', !!opts.beam || dmg >= 18);
  G.events.push({ type: 'burst', uid: enemy.uid, color: opts.beam ? '#ffd94d' : enemy.color, n: opts.beam ? 26 : 12 });
  if (opts.beam) G.shake = Math.max(G.shake, 5);
  if (enemy.hp <= 0 && !enemy.dead) {
    enemy.dead = true;
    G.run.kills++;
    floater(G, enemy.uid, 'DOWN!', '#7dff9a', true);
    sfx(G, 'die');
    G.events.push({ type: 'burst', uid: enemy.uid, color: '#ffffff', n: 40 });
  } else if (enemy.id === BOSS.id && !enemy.phase2 && enemy.hp <= enemy.maxHp / 2) {
    enemy.phase2 = true;
    enemy.str += 3;
    enemy.block += 20;
    setBanner(G, 'SHE SCREAMS', 'The Mother of Storms gains Strength and Block!');
    sfx(G, 'hurt');
    G.shake = 10;
  }
  return dmg;
}

function damagePlayer(G, raw, label = '') {
  const c = G.combat;
  let dmg = Math.max(0, Math.round(raw));
  if (c && c.vuln > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = c ? Math.min(c.block, dmg) : 0;
  if (c) c.block -= blocked;
  dmg -= blocked;
  G.run.hp -= dmg;
  floater(G, 'keeper', dmg > 0 ? `-${dmg}${label}` : 'BLOCKED', dmg > 0 ? '#ff7a6b' : '#bfe9ff', dmg >= 14);
  if (dmg > 0) { sfx(G, 'hurt'); G.shake = Math.max(G.shake, 7); }
  else sfx(G, 'block');
  if (G.run.hp <= 0) {
    G.run.hp = 0;
    endRun(G, false);
  }
  return dmg;
}

function gainChain(G, n) {
  const c = G.combat;
  c.chain += n * (c.powers.prism ? 2 : 1);
  const threshold = hasRelic(G, 'chain-link') ? 2 : 3;
  if (c.chain >= threshold) {
    c.chain -= threshold;
    c.energy += 1;
    drawCards(G, 1);
    floater(G, 'keeper', 'CHAIN! +1 ENERGY, DRAW 1', '#ffd94d', true);
    sfx(G, 'chain');
  }
}

function attackEnemy(G, enemy, baseDmg, fx) {
  const c = G.combat;
  const inBeam = enemy.lane === c.beamLane;
  let dmg = baseDmg + c.str;
  if (c.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (inBeam) {
    dmg *= fx.beamMult || 2;
    if (hasRelic(G, 'brass-lens') && !c.firstBeamUsed) { dmg += 5; c.firstBeamUsed = true; }
    gainChain(G, 1);
  }
  const dealt = damageEnemy(G, enemy, dmg, { beam: inBeam });
  if (inBeam && c.powers.splash) {
    for (const other of livingEnemies(G)) {
      if (other !== enemy && Math.abs(other.lane - enemy.lane) === 1) {
        damageEnemy(G, other, Math.floor(dmg / 2), {});
      }
    }
  }
  sfx(G, inBeam ? 'beamHit' : 'hit');
  return dealt;
}

function applyToEnemy(G, enemy, fx, isAttack) {
  if (enemy.dead) return;
  const saltBonus = hasRelic(G, 'salt-cellar') ? 1 : 0;
  if (fx.vuln) enemy.vuln += fx.vuln;
  if (fx.weak) enemy.weak += fx.weak;
  if (fx.salt) enemy.salt += fx.salt + saltBonus;
  if (fx.drag) {
    enemy.lane = G.combat.beamLane;
    floater(G, enemy.uid, 'INTO THE LIGHT!', '#ffd94d', true);
  }
  if (fx.push && !enemy.dead) {
    enemy.step = Math.min(4, enemy.step + fx.push);
    floater(G, enemy.uid, `PUSHED ${fx.push}`, '#bfe9ff');
  }
  if (fx.dmg && !isAttack) damageEnemy(G, enemy, fx.dmg, {});
}

export function playCard(G, handIdx, targetUid = null) {
  const c = G.combat;
  if (!c || c.over || G.screen !== 'combat') return false;
  const card = c.hand[handIdx];
  if (!card) return false;
  const def = CARD_BY_ID[card.id];
  const fx = cardFx(card);
  const cost = cardCost(card);
  if (cost > c.energy) { G.message = 'Not enough Energy!'; sfx(G, 'click'); return false; }
  let targets = [];
  if (def.target === 'enemy') {
    const t = livingEnemies(G).find((e) => e.uid === targetUid) || livingEnemies(G)[0];
    if (!t) return false;
    targets = fx.lane ? livingEnemies(G).filter((e) => e.lane === t.lane) : [t];
    if (fx.chainStorm && c.chain >= 2) targets = livingEnemies(G);
  } else if (def.target === 'all') {
    targets = livingEnemies(G);
  }
  c.energy -= cost;
  c.hand.splice(handIdx, 1);
  G.run.cardsPlayed++;
  G.selectedCard = -1;
  sfx(G, 'card');
  G.events.push({ type: 'cardFly', cardId: card.id, up: card.up, uid: targets[0]?.uid ?? 'keeper' });

  if (fx.power) {
    c.powers[fx.power] = true;
    if (fx.power === 'spikes') c.spikes = fx.spikes || 5;
    floater(G, 'keeper', def.name.toUpperCase() + '!', '#c9a7ff', true);
  }
  if (fx.block) { c.block += fx.block; floater(G, 'keeper', `+${fx.block} BLOCK`, '#bfe9ff'); sfx(G, 'block'); }
  if (fx.str) c.str += fx.str;
  if (fx.energy) c.energy += fx.energy;
  if (fx.heal) { G.run.hp = Math.min(G.run.maxHp, G.run.hp + fx.heal); floater(G, 'keeper', `+${fx.heal} HP`, '#7dff9a'); sfx(G, 'heal'); }
  if (fx.selfDmg) damagePlayer(G, fx.selfDmg);
  if (fx.rotate) { c.beamLane = (c.beamLane + fx.rotate + 3) % 3; sfx(G, 'rotate'); floater(G, 'beam', 'BEAM MOVES', '#ffd94d', true); }
  if (fx.flip) { c.beamDir *= -1; sfx(G, 'rotate'); floater(G, 'beam', 'SWEEP FLIPPED', '#ffd94d', true); }
  if (fx.chain) gainChain(G, fx.chain);

  const isAttack = def.type === 'ATTACK';
  for (const enemy of [...targets]) {
    if (isAttack && fx.dmg) {
      const hits = fx.hits || 1;
      for (let h = 0; h < hits && !enemy.dead; h++) attackEnemy(G, enemy, fx.dmg, fx);
      applyToEnemy(G, enemy, { ...fx, dmg: 0 }, true);
      if (fx.killHeal && enemy.dead) {
        G.run.hp = Math.min(G.run.maxHp, G.run.hp + fx.killHeal);
        floater(G, 'keeper', `+${fx.killHeal} HP`, '#7dff9a');
      }
    } else {
      applyToEnemy(G, enemy, fx, false);
    }
  }
  if (fx.draw) drawCards(G, fx.draw);
  if (def.type === 'POWER' || fx.exhaust) c.exhaustPile.push(card);
  else c.discard.push(card);
  checkCombatEnd(G);
  return true;
}

export function usePotion(G, idx, targetUid = null) {
  const c = G.combat;
  const id = G.run.potions[idx];
  if (!id || G.screen !== 'combat' || !c) return false;
  if (id === 'ember-flask') {
    const t = livingEnemies(G).find((e) => e.uid === targetUid) || livingEnemies(G)[0];
    if (!t) return false;
    damageEnemy(G, t, 15, { beam: t.lane === c.beamLane });
    sfx(G, 'beamHit');
  } else if (id === 'tide-tonic') {
    G.run.hp = Math.min(G.run.maxHp, G.run.hp + 14);
    floater(G, 'keeper', '+14 HP', '#7dff9a', true);
    sfx(G, 'heal');
  } else if (id === 'beam-oil') {
    c.energy += 2;
    drawCards(G, 2);
    floater(G, 'keeper', '+2 ENERGY', '#ffd94d', true);
    sfx(G, 'chain');
  }
  G.run.potions.splice(idx, 1);
  G.selectedPotion = -1;
  sfx(G, 'potion');
  checkCombatEnd(G);
  return true;
}

export function endTurn(G) {
  const c = G.combat;
  if (!c || c.over || G.screen !== 'combat') return;
  sfx(G, 'endTurn');
  c.discard.push(...c.hand);
  c.hand = [];
  G.selectedCard = -1; G.selectedPotion = -1;

  // Salt burns, then intents resolve top lane to bottom lane.
  for (const enemy of livingEnemies(G)) {
    if (enemy.salt > 0) {
      damageEnemy(G, enemy, enemy.salt, {});
      floater(G, enemy.uid, 'SALT', '#ffb36b');
      enemy.salt = Math.max(0, enemy.salt - 1);
    }
  }
  if (checkCombatEnd(G)) return;
  for (const enemy of [...livingEnemies(G)].sort((a, b) => a.lane - b.lane)) {
    if (enemy.dead || G.screen !== 'combat') continue;
    const intent = enemy.pattern[enemy.intentIdx % enemy.pattern.length];
    enemy.intentIdx++;
    enemy.lunge = 1;
    if (intent.kind === 'attack') {
      let dmg = Math.max(0, intent.dmg + enemy.str) * (enemy.charged ? 2 : 1);
      if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
      enemy.charged = false;
      for (let h = 0; h < (intent.hits || 1); h++) {
        damagePlayer(G, dmg);
        if (G.screen !== 'combat') return;
      }
    } else if (intent.kind === 'block') {
      enemy.block += intent.amt;
      floater(G, enemy.uid, `+${intent.amt} BLOCK`, '#bfe9ff');
    } else if (intent.kind === 'buff') {
      enemy.str += intent.str;
      floater(G, enemy.uid, `STR +${intent.str}`, '#ff9d5c', true);
    } else if (intent.kind === 'hex') {
      if (intent.weak) c.weak += intent.weak;
      if (intent.vuln) c.vuln += intent.vuln;
      floater(G, 'keeper', intent.vuln ? 'VULNERABLE!' : 'WEAK!', '#c9a7ff', true);
      sfx(G, 'hurt');
    } else if (intent.kind === 'surge') {
      advanceEnemy(G, enemy, intent.steps);
    } else if (intent.kind === 'charge') {
      enemy.charged = true;
      floater(G, enemy.uid, 'CHARGING!!', '#ff7a6b', true);
    }
  }
  if (G.screen !== 'combat') return;
  // The whole storm climbs one step. The boss climbs every other turn.
  for (const enemy of [...livingEnemies(G)]) {
    if (enemy.id === BOSS.id && c.turn % 2 === 1) continue;
    advanceEnemy(G, enemy, 1);
    if (G.screen !== 'combat') return;
  }
  if (checkCombatEnd(G)) return;
  for (const enemy of livingEnemies(G)) {
    enemy.vuln = Math.max(0, enemy.vuln - 1);
    enemy.weak = Math.max(0, enemy.weak - 1);
  }
  c.weak = Math.max(0, c.weak - 1);
  c.vuln = Math.max(0, c.vuln - 1);
  if (!c.powers.hold) {
    c.beamLane = (c.beamLane + c.beamDir + 3) % 3;
    floater(G, 'beam', 'BEAM SWEEPS', '#ffd94d');
    sfx(G, 'rotate');
  }
  startTurn(G);
}

function advanceEnemy(G, enemy, steps) {
  const c = G.combat;
  for (let i = 0; i < steps && !enemy.dead; i++) {
    enemy.step -= 1;
    if (c.spikes) damageEnemy(G, enemy, c.spikes, {});
    if (enemy.step <= 0 && !enemy.dead) {
      const smash = enemy.id === BOSS.id ? 18 : 8 + Math.floor(G.run.floor / 3);
      floater(G, enemy.uid, 'SMASHES THE LIGHT!', '#ff7a6b', true);
      G.shake = 12;
      damagePlayer(G, smash, ' SMASH');
      enemy.step = 3;
      c.block = 0;
    }
  }
}

function checkCombatEnd(G) {
  const c = G.combat;
  if (!c || c.over) return true;
  if (livingEnemies(G).length > 0) return false;
  c.over = true;
  G.run.hp = Math.min(G.run.maxHp, G.run.hp + 2 + (hasRelic(G, 'oil-can') ? 3 : 0));
  if (c.kind === 'boss') {
    endRun(G, true);
    return true;
  }
  let gold = c.kind === 'elite' ? G.rng.int(55, 80) : G.rng.int(18, 34);
  if (c.kind === 'elite') {
    G.run.elites++;
    if (hasRelic(G, 'dawn-coin')) gold *= 2;
  }
  if (hasRelic(G, 'tide-chart')) gold = Math.round(gold * 1.3);
  G.run.gold += gold;
  const relic = c.kind === 'elite' ? rollRelic(G) : null;
  if (relic) gainRelic(G, relic);
  const potion = G.run.potions.length < 3 && G.rng.chance(0.4) ? G.rng.pick(POTIONS).id : null;
  if (potion) G.run.potions.push(potion);
  G.reward = { cards: rollRewardCards(G), gold, relic, potion, kind: c.kind };
  G.screen = 'reward';
  sfx(G, 'gold');
  return true;
}

function rollRewardCards(G) {
  const picks = [];
  const seen = new Set();
  while (picks.length < 3) {
    const roll = G.rng.next();
    const rarity = roll < 0.12 ? 'rare' : roll < 0.45 ? 'uncommon' : 'common';
    const pool = REWARD_POOL.filter((id) => CARD_BY_ID[id].rarity === rarity && !seen.has(id));
    const id = G.rng.pick(pool.length ? pool : REWARD_POOL);
    seen.add(id);
    picks.push(inst(id));
  }
  return picks;
}

function rollRelic(G) {
  const pool = RELICS.filter((r) => !G.run.relics.includes(r.id));
  return pool.length ? G.rng.pick(pool).id : null;
}

function gainRelic(G, id) {
  if (!id || G.run.relics.includes(id)) return;
  G.run.relics.push(id);
  if (id === 'ember-heart') {
    G.run.maxHp += 12;
    G.run.hp = Math.min(G.run.maxHp, G.run.hp + 12);
  }
}

function endRun(G, won) {
  const r = G.run;
  const score = Math.max(0,
    r.floor * 120 + r.kills * 30 + r.elites * 150 + r.gold + r.damageDealt +
    (won ? 1500 + r.hp * 12 : 0));
  const grade = score >= 4200 ? 'S' : score >= 3200 ? 'A' : score >= 2300 ? 'B' : score >= 1400 ? 'C' : 'D';
  G.end = { won, score, grade };
  G.screen = 'end';
  sfx(G, won ? 'win' : 'lose');
}

// ---------- shop / rest / event ----------

function priceFor(G, base) {
  return Math.round(base * (hasRelic(G, 'keeper-key') ? 0.75 : 1));
}

function makeShop(G) {
  const cards = rollRewardCards(G).concat(rollRewardCards(G)[0]).map((card) => ({
    card, sold: false,
    price: priceFor(G, { common: 48, uncommon: 78, rare: 135 }[CARD_BY_ID[card.id].rarity] + G.rng.int(-6, 10)),
  }));
  return {
    cards,
    relic: rollRelic(G), relicPrice: priceFor(G, 155), relicSold: false,
    potions: G.rng.sample(POTIONS, 2).map((p) => ({ id: p.id, price: priceFor(G, 52), sold: false })),
    removePrice: priceFor(G, 75), removed: false,
  };
}

const EVENTS = [
  {
    id: 'gull-key', icon: 'gull', title: 'A Gull With a Key',
    body: 'A storm gull lands on the rail, a brass key in its beak. It watches your lunch. It watches the key. A trade, clearly.',
    choices: [
      { label: 'Trade your lunch', desc: 'Lose 6 HP. Gain a random relic.', fx: { hurt: 6, relic: true } },
      { label: 'Shoo it off', desc: 'Gain 35 gold from the nest it drops.', fx: { gold: 35 } },
    ],
  },
  {
    id: 'mail-boat', icon: 'wave', title: 'The Mail Boat',
    body: 'A mail boat rows out of the fog, impossibly dry. The postman holds two parcels. "One is yours. One is also yours, from later."',
    choices: [
      { label: 'Open the dry parcel', desc: 'Gain a rare card.', fx: { card: 'rare' } },
      { label: 'Open the wet parcel', desc: 'Heal 16 HP. Gain a potion.', fx: { heal: 16, potion: true } },
    ],
  },
  {
    id: 'own-hand', icon: 'key', title: 'Your Own Handwriting',
    body: 'A note pinned inside the lamp room, in your hand: "DO NOT TRUST THE THIRD LANE." You do not remember writing it. The ink is fresh.',
    choices: [
      { label: 'Burn it for fuel', desc: 'Upgrade a random card.', fx: { upgradeRandom: true } },
      { label: 'Pocket it and climb', desc: 'Gain 60 gold. Lose 4 HP.', fx: { gold: 60, hurt: 4 } },
    ],
  },
  {
    id: 'drowned-chapel', icon: 'bell', title: 'The Drowned Chapel',
    body: 'At low tide a chapel bell breaks the surface. Something down there is still ringing it, slowly, in time with your heartbeat.',
    choices: [
      { label: 'Ring it back', desc: 'Lose 8 HP. Remove a random card.', fx: { hurt: 8, removeRandom: true } },
      { label: 'Leave an offering', desc: 'Pay 50 gold. Heal 20 HP.', fx: { gold: -50, heal: 20 } },
    ],
  },
  {
    id: 'oil-cache', icon: 'flame', title: 'A Cache of Lamp Oil',
    body: 'Crates wedged in the rocks, stencilled with your lighthouse number. The oil inside glows faintly, all on its own.',
    choices: [
      { label: 'Drink in the glow', desc: '+6 Max HP. Heal 6.', fx: { maxHp: 6, heal: 6 } },
      { label: 'Sell it to the skiff', desc: 'Gain 85 gold.', fx: { gold: 85 } },
    ],
  },
  {
    id: 'keeper-before', icon: 'mirror', title: 'The Keeper Before You',
    body: 'Her portrait hangs crooked. Behind it, a hollow in the wall: her deck, her notes, and a space exactly your size.',
    choices: [
      { label: 'Take her best card', desc: 'Gain an upgraded uncommon card.', fx: { card: 'uncommon', upgraded: true } },
      { label: 'Take her savings', desc: 'Gain 70 gold and a potion.', fx: { gold: 70, potion: true } },
    ],
  },
];

function makeEvent(G) {
  return { def: G.rng.pick(EVENTS), result: null };
}

function applyEventFx(G, fx) {
  const notes = [];
  if (fx.gold) {
    if (fx.gold < 0 && G.run.gold < -fx.gold) return 'You cannot afford that.';
    G.run.gold += fx.gold;
    notes.push(`${fx.gold > 0 ? '+' : ''}${fx.gold} gold`);
  }
  if (fx.hurt) { G.run.hp -= fx.hurt; notes.push(`-${fx.hurt} HP`); }
  if (fx.maxHp) { G.run.maxHp += fx.maxHp; notes.push(`+${fx.maxHp} Max HP`); }
  if (fx.heal) { G.run.hp = Math.min(G.run.maxHp, G.run.hp + fx.heal); notes.push(`+${fx.heal} HP`); }
  if (fx.relic) {
    const relic = rollRelic(G);
    if (relic) { gainRelic(G, relic); notes.push(`Relic: ${relic}`); G.event.relicGained = relic; }
    else { G.run.gold += 60; notes.push('+60 gold (no relics left)'); }
  }
  if (fx.potion && G.run.potions.length < 3) {
    const p = G.rng.pick(POTIONS).id;
    G.run.potions.push(p);
    notes.push(`Potion: ${p}`);
  }
  if (fx.card) {
    const pool = REWARD_POOL.filter((id) => CARD_BY_ID[id].rarity === fx.card);
    const card = inst(G.rng.pick(pool), !!fx.upgraded);
    G.run.deck.push(card);
    notes.push(`Card added: ${CARD_BY_ID[card.id].name}${card.up ? '+' : ''}`);
  }
  if (fx.upgradeRandom) {
    const pool = G.run.deck.filter((c) => !c.up);
    if (pool.length) { const c = G.rng.pick(pool); c.up = true; notes.push(`Upgraded: ${CARD_BY_ID[c.id].name}+`); }
  }
  if (fx.removeRandom && G.run.deck.length > 5) {
    const idx = G.rng.int(0, G.run.deck.length - 1);
    notes.push(`Removed: ${CARD_BY_ID[G.run.deck[idx].id].name}`);
    G.run.deck.splice(idx, 1);
  }
  if (G.run.hp <= 0) { G.run.hp = 0; endRun(G, false); }
  return notes.join('  ·  ') || 'Nothing happens. The storm waits.';
}

// ---------- action dispatch (input.js and tests call this) ----------

export function doAction(G, action, data = {}) {
  G.message = '';
  switch (action) {
    case 'start': startRun(G, data.seed ?? Math.floor(Math.random() * 1e9)); sfx(G, 'click'); break;
    case 'restart': startRun(G, Math.floor(Math.random() * 1e9)); break;
    case 'title': G.screen = 'title'; G.modal = null; break;
    case 'help': G.helpFrom = G.screen; G.screen = 'help'; break;
    case 'back': G.screen = G.helpFrom || 'title'; break;
    case 'node': {
      const node = nodeById(G, data.id);
      if (node && G.available.includes(node.id)) enterNode(G, node);
      break;
    }
    case 'card': {
      const c = G.combat;
      const card = c?.hand[data.idx];
      if (!card) break;
      const def = CARD_BY_ID[card.id];
      if (def.target === 'enemy' && livingEnemies(G).length > 1) {
        G.selectedCard = G.selectedCard === data.idx ? -1 : data.idx;
        G.selectedPotion = -1;
        sfx(G, 'click');
      } else {
        playCard(G, data.idx, livingEnemies(G)[0]?.uid);
      }
      break;
    }
    case 'enemy': {
      if (G.selectedCard >= 0) playCard(G, G.selectedCard, data.uid);
      else if (G.selectedPotion >= 0) usePotion(G, G.selectedPotion, data.uid);
      break;
    }
    case 'potion': {
      const id = G.run.potions[data.idx];
      if (!id) break;
      const def = POTIONS.find((p) => p.id === id);
      if (def.target === 'enemy' && livingEnemies(G).length > 1) {
        G.selectedPotion = G.selectedPotion === data.idx ? -1 : data.idx;
        G.selectedCard = -1;
      } else usePotion(G, data.idx, livingEnemies(G)[0]?.uid);
      break;
    }
    case 'endTurn': endTurn(G); break;
    case 'rewardCard': {
      const card = G.reward?.cards[data.idx];
      if (card) { G.run.deck.push(card); sfx(G, 'card'); completeNode(G); }
      break;
    }
    case 'rewardSkip': G.run.gold += 15; sfx(G, 'gold'); completeNode(G); break;
    case 'shopCard': {
      const item = G.shop?.cards[data.idx];
      if (item && !item.sold && G.run.gold >= item.price) {
        G.run.gold -= item.price; item.sold = true; G.run.deck.push(item.card); sfx(G, 'gold');
      } else G.message = 'Not enough gold.';
      break;
    }
    case 'shopRelic': {
      const s = G.shop;
      if (s?.relic && !s.relicSold && G.run.gold >= s.relicPrice) {
        G.run.gold -= s.relicPrice; s.relicSold = true; gainRelic(G, s.relic); sfx(G, 'gold');
      } else G.message = 'Not enough gold.';
      break;
    }
    case 'shopPotion': {
      const item = G.shop?.potions[data.idx];
      if (item && !item.sold && G.run.potions.length < 3 && G.run.gold >= item.price) {
        G.run.gold -= item.price; item.sold = true; G.run.potions.push(item.id); sfx(G, 'potion');
      } else G.message = G.run.potions.length >= 3 ? 'Potion belt full.' : 'Not enough gold.';
      break;
    }
    case 'shopRemove':
      if (G.shop && !G.shop.removed && G.run.gold >= G.shop.removePrice) G.pickMode = 'remove';
      else G.message = 'Not enough gold.';
      break;
    case 'restHeal':
      if (G.rest && !G.rest.used) {
        const heal = Math.round(G.run.maxHp * 0.32);
        G.run.hp = Math.min(G.run.maxHp, G.run.hp + heal);
        G.rest.used = true; G.rest.result = `You sleep with the lamp lit. +${heal} HP.`;
        sfx(G, 'heal');
      }
      break;
    case 'restUpgrade':
      if (G.rest && !G.rest.used) G.pickMode = 'upgrade';
      break;
    case 'pickCard': {
      const card = G.run.deck[data.idx];
      if (!card) break;
      if (G.pickMode === 'upgrade' && !card.up) {
        card.up = true;
        if (G.rest) { G.rest.used = true; G.rest.result = `${CARD_BY_ID[card.id].name} is now ${CARD_BY_ID[card.id].name}+.`; }
        sfx(G, 'chain');
      } else if (G.pickMode === 'remove') {
        G.run.gold -= G.shop.removePrice;
        G.shop.removed = true;
        G.run.deck.splice(data.idx, 1);
        sfx(G, 'click');
      }
      G.pickMode = null;
      break;
    }
    case 'eventChoice': {
      const choice = G.event?.def.choices[data.idx];
      if (choice && !G.event.result) {
        const result = applyEventFx(G, choice.fx);
        if (G.screen === 'event') G.event.result = result;
        sfx(G, 'gold');
      }
      break;
    }
    case 'leave': completeNode(G); break;
    case 'deck': G.modal = G.modal === 'deck' ? null : 'deck'; break;
    case 'pause': G.modal = G.modal === 'pause' ? null : 'pause'; break;
    case 'closeModal': G.modal = null; G.pickMode = null; break;
    default: break;
  }
}

// Greedy auto-player used by headless balance tests. Returns false when stuck.
export function autoStep(G) {
  if (G.screen === 'title') { doAction(G, 'start', { seed: G.seed }); return true; }
  if (G.screen === 'map') {
    const opts = G.available.map((id) => nodeById(G, id));
    if (!opts.length) return false;
    const pref = ['rest', 'shop', 'event', 'battle', 'elite', 'boss'];
    const hpFrac = G.run.hp / G.run.maxHp;
    const order = hpFrac < 0.45 ? pref : ['battle', 'event', 'shop', 'elite', 'rest', 'boss'];
    opts.sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
    doAction(G, 'node', { id: opts[0].id });
    return true;
  }
  if (G.screen === 'combat') {
    const c = G.combat;
    if (G.run.hp < 18 && G.run.potions.includes('tide-tonic')) {
      usePotion(G, G.run.potions.indexOf('tide-tonic'));
      return true;
    }
    const beamEmpty = !livingEnemies(G).some((e) => e.lane === c.beamLane);
    if (beamEmpty) {
      const posIdx = c.hand.findIndex((card) => {
        const fx = cardFx(card);
        return cardCost(card) <= c.energy && (fx.rotate || fx.flip || fx.drag);
      });
      if (posIdx >= 0) {
        const foes0 = livingEnemies(G);
        return playCard(G, posIdx, foes0.sort((a, b) => a.hp - b.hp)[0]?.uid);
      }
    }
    let best = -1; let bestScore = -1;
    c.hand.forEach((card, i) => {
      if (cardCost(card) > c.energy) return;
      const fx = cardFx(card);
      const incoming = c.enemies.filter((e) => !e.dead).reduce((s, e) => {
        const it = e.pattern[e.intentIdx % e.pattern.length];
        return s + (it.kind === 'attack' ? (it.dmg + e.str) * (it.hits || 1) : 0);
      }, 0);
      const score = (fx.dmg || 0) * (fx.hits || 1) + (fx.block || 0) * (incoming > 9 ? 1.5 : 0.7) + (fx.draw || 0) * 4 +
        (fx.rotate || fx.drag || fx.flip ? 7 : 0) + (fx.power ? 9 : 0) + (fx.energy || 0) * 5;
      if (score > bestScore) { bestScore = score; best = i; }
    });
    if (best < 0) { endTurn(G); return true; }
    const foes = livingEnemies(G);
    const inBeam = foes.filter((e) => e.lane === c.beamLane);
    const target = (inBeam.length ? inBeam : foes).sort((a, b) => a.hp - b.hp)[0];
    return playCard(G, best, target?.uid);
  }
  if (G.screen === 'reward') {
    let bi = 0; let bs = -1;
    G.reward.cards.forEach((card, i) => {
      const fx = cardFx(card);
      const s = (fx.dmg || 0) * (fx.hits || 1) + (fx.block || 0) + (fx.power ? 12 : 0) + (fx.draw || 0) * 4;
      if (s > bs) { bs = s; bi = i; }
    });
    doAction(G, 'rewardCard', { idx: bi });
    return true;
  }
  if (G.screen === 'shop') {
    const s = G.shop;
    const idx = s.cards.findIndex((i) => !i.sold && G.run.gold >= i.price + 40);
    if (idx >= 0) { doAction(G, 'shopCard', { idx }); return true; }
    doAction(G, 'leave');
    return true;
  }
  if (G.screen === 'rest') {
    if (!G.rest.used) doAction(G, G.run.hp < G.run.maxHp * 0.7 ? 'restHeal' : 'restUpgrade');
    else doAction(G, 'leave');
    if (G.pickMode === 'upgrade') {
      const idx = G.run.deck.findIndex((c) => !c.up);
      if (idx >= 0) doAction(G, 'pickCard', { idx });
      else { G.pickMode = null; doAction(G, 'restHeal'); }
    }
    return true;
  }
  if (G.screen === 'event') {
    if (!G.event.result) doAction(G, 'eventChoice', { idx: G.run.hp > 30 ? 0 : 1 });
    else doAction(G, 'leave');
    return true;
  }
  return false;
}

export { FLOORS, CARDS };
