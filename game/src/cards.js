// Card, relic and potion definitions. Effects are plain data; world.js interprets them.
// fx keys: dmg, hits, block, draw, energy, vuln, weak, salt, str, push (steps back),
// drag (into the beam lane), rotate (+1/-1 lanes), flip (reverse sweep), heal, gold,
// selfDmg, chain, beamMult, lane (hit the target's whole lane), exhaust, power (id).
const C = (id, name, cost, type, rarity, icon, target, text, fx, upText, upFx) =>
  ({ id, name, cost, type, rarity, icon, target, text, fx, upText, upFx });

export const CARDS = [
  C('lamp-jab', 'Lamp Jab', 1, 'ATTACK', 'starter', 'beam', 'enemy',
    'Deal 8 damage.', { dmg: 8 }, 'Deal 11 damage.', { dmg: 11 }),
  C('shutter-guard', 'Shutter Guard', 1, 'SKILL', 'starter', 'shield', 'none',
    'Gain 9 Block.', { block: 9 }, 'Gain 13 Block.', { block: 13 }),
  C('slew-beam', 'Slew the Beam', 0, 'SKILL', 'starter', 'lens', 'none',
    'Rotate the BEAM to the next lane. Draw 1.', { rotate: 1, draw: 1 },
    'Rotate the BEAM. Draw 2.', { rotate: 1, draw: 2 }),
  C('oil-flare', 'Oil Flare', 1, 'ATTACK', 'common', 'flame', 'enemy',
    'Deal 6 damage. Apply 2 Vulnerable.', { dmg: 6, vuln: 2 },
    'Deal 9 damage. Apply 3 Vulnerable.', { dmg: 9, vuln: 3 }),
  C('storm-hook', 'Storm Hook', 1, 'ATTACK', 'common', 'hook', 'enemy',
    'Drag the enemy INTO the beam lane. Deal 5 damage.', { dmg: 5, drag: true },
    'Drag into the beam. Deal 8 damage.', { dmg: 8, drag: true }),
  C('breaker-push', 'Breaker Shove', 1, 'ATTACK', 'common', 'wave', 'enemy',
    'Deal 5 damage. Push it 2 steps back.', { dmg: 5, push: 2 },
    'Deal 8 damage. Push 3 steps back.', { dmg: 8, push: 3 }),
  C('sandbag-wall', 'Sandbag Wall', 2, 'SKILL', 'common', 'shield', 'none',
    'Gain 15 Block.', { block: 15 }, 'Gain 21 Block.', { block: 21 }),
  C('flare-shot', 'Twin Flares', 1, 'ATTACK', 'common', 'flame', 'enemy',
    'Deal 4 damage twice.', { dmg: 4, hits: 2 },
    'Deal 6 damage twice.', { dmg: 6, hits: 2 }),
  C('salt-bomb', 'Salt Bomb', 1, 'ATTACK', 'common', 'salt', 'enemy',
    'Deal 4 damage. Apply 3 Salt (burns each turn).', { dmg: 4, salt: 3 },
    'Deal 6 damage. Apply 5 Salt.', { dmg: 6, salt: 5 }),
  C('gull-screech', 'Gull Screech', 1, 'SKILL', 'common', 'gull', 'all',
    'ALL enemies gain 2 Weak.', { weak: 2 },
    'ALL enemies gain 3 Weak.', { weak: 3 }),
  C('gull-strike', 'Gull Strike', 0, 'ATTACK', 'common', 'gull', 'enemy',
    'Deal 5 damage.', { dmg: 5 }, 'Deal 8 damage.', { dmg: 8 }),
  C('mirror-flash', 'Mirror Flash', 1, 'SKILL', 'common', 'mirror', 'none',
    'Gain 7 Block. Rotate the BEAM back one lane.', { block: 7, rotate: -1 },
    'Gain 11 Block. Rotate the BEAM back.', { block: 11, rotate: -1 }),
  C('reverse-sweep', 'Reverse the Sweep', 0, 'SKILL', 'common', 'lens', 'none',
    'Flip the beam sweep direction. Draw 1.', { flip: true, draw: 1 },
    'Flip the sweep. Draw 2.', { flip: true, draw: 2 }),
  C('foghorn', 'Foghorn Blast', 1, 'SKILL', 'common', 'bell', 'all',
    'Gain 5 Block. ALL enemies gain 2 Weak.', { block: 5, weak: 2 },
    'Gain 8 Block. ALL gain 3 Weak.', { block: 8, weak: 3 }),
  C('harpoon-reel', 'Harpoon Reel', 1, 'ATTACK', 'common', 'hook', 'enemy',
    'Deal 7 damage. Push 1 step back.', { dmg: 7, push: 1 },
    'Deal 11 damage. Push 1 step back.', { dmg: 11, push: 1 }),
  C('glass-shutters', 'Glass Shutters', 1, 'SKILL', 'common', 'shield', 'none',
    'Gain 12 Block. Exhaust.', { block: 12, exhaust: true },
    'Gain 17 Block. Exhaust.', { block: 17, exhaust: true }),
  C('overcharge', 'Overcharge Lamp', 0, 'SKILL', 'common', 'bolt', 'none',
    'Gain 1 Energy. Lose 3 HP.', { energy: 1, selfDmg: 3 },
    'Gain 2 Energy. Lose 3 HP.', { energy: 2, selfDmg: 3 }),
  C('tide-step', 'Tide Step', 1, 'SKILL', 'uncommon', 'wave', 'none',
    'Draw 2 cards.', { draw: 2 }, 'Draw 3 cards.', { draw: 3 }),
  C('focus-lens', 'Focus Lens', 1, 'SKILL', 'uncommon', 'lens', 'none',
    'Gain 2 Chain. Draw 1.', { chain: 2, draw: 1 },
    'Gain 3 Chain. Draw 1.', { chain: 3, draw: 1 }),
  C('bell-toll', 'Bell Toll', 2, 'ATTACK', 'uncommon', 'bell', 'all',
    'Deal 8 damage to ALL. Push ALL 1 step back.', { dmg: 8, push: 1 },
    'Deal 12 damage to ALL. Push ALL 1 back.', { dmg: 12, push: 1 }),
  C('anchor-drop', 'Anchor Drop', 2, 'ATTACK', 'uncommon', 'anchor', 'enemy',
    'Deal 15 damage. Push 1 step back.', { dmg: 15, push: 1 },
    'Deal 21 damage. Push 2 steps back.', { dmg: 21, push: 2 }),
  C('beam-lance', 'Beam Lance', 2, 'ATTACK', 'uncommon', 'beam', 'enemy',
    'Deal 13 damage. TRIPLE in the beam.', { dmg: 13, beamMult: 3 },
    'Deal 17 damage. TRIPLE in the beam.', { dmg: 17, beamMult: 3 }),
  C('wave-slam', 'Wave Slam', 2, 'ATTACK', 'uncommon', 'wave', 'enemy',
    'Deal 11 damage to its WHOLE LANE. Push that lane 1 back.', { dmg: 11, push: 1, lane: true },
    'Deal 15 to its WHOLE LANE. Push 1 back.', { dmg: 15, push: 1, lane: true }),
  C('oil-slick', 'Oil Slick', 1, 'SKILL', 'uncommon', 'flame', 'all',
    'ALL enemies gain 2 Salt and 1 Weak.', { salt: 2, weak: 1 },
    'ALL gain 3 Salt and 2 Weak.', { salt: 3, weak: 2 }),
  C('second-wind', 'Second Wind', 1, 'SKILL', 'uncommon', 'bolt', 'none',
    'Gain 2 Energy. Exhaust.', { energy: 2, exhaust: true },
    'Gain 3 Energy. Exhaust.', { energy: 3, exhaust: true }),
  C('keeper-stand', "Keeper's Stand", 2, 'SKILL', 'uncommon', 'shield', 'none',
    'Gain 12 Block and 1 Strength.', { block: 12, str: 1 },
    'Gain 16 Block and 2 Strength.', { block: 16, str: 2 }),
  C('hold-beam', 'Lock the Lens', 1, 'POWER', 'uncommon', 'lens', 'none',
    'The beam stops sweeping. It stays where you point it.', { power: 'hold' },
    'Lock the Lens. Gain 8 Block.', { power: 'hold', block: 8 }),
  C('storm-temper', 'Storm Temper', 1, 'POWER', 'uncommon', 'bolt', 'none',
    'Gain 2 Strength.', { power: 'temper', str: 2 },
    'Gain 3 Strength.', { power: 'temper', str: 3 }),
  C('reef-spikes', 'Reef Spikes', 2, 'POWER', 'uncommon', 'anchor', 'none',
    'Enemies take 5 damage whenever they advance.', { power: 'spikes' },
    'Advancing enemies take 8 damage.', { power: 'spikes', spikes: 8 }),
  C('chain-storm', 'Chain Storm', 2, 'ATTACK', 'uncommon', 'bolt', 'enemy',
    'Deal 10 damage. If Chain is 2+, hit ALL enemies instead.', { dmg: 10, chainStorm: true },
    'Deal 14 damage. Chain 2+ hits ALL.', { dmg: 14, chainStorm: true }),
  C('wide-beam', 'Wide Beam', 2, 'POWER', 'rare', 'beam', 'none',
    'Beam hits splash half damage into neighbouring lanes.', { power: 'splash' },
    'Wide Beam. Draw 2.', { power: 'splash', draw: 2 }),
  C('prism-heart', 'Prism Heart', 1, 'POWER', 'rare', 'mirror', 'none',
    'Chain builds twice as fast.', { power: 'prism' },
    'Prism Heart. Gain 1 Energy.', { power: 'prism', energy: 1 }),
  C('sunburst', 'Sunburst', 3, 'ATTACK', 'rare', 'sun', 'all',
    'Deal 17 damage to ALL. Apply 2 Vulnerable. Exhaust.', { dmg: 17, vuln: 2, exhaust: true },
    'Deal 23 damage to ALL. 3 Vulnerable. Exhaust.', { dmg: 23, vuln: 3, exhaust: true }),
  C('dawn-promise', 'Dawn Promise', 2, 'SKILL', 'rare', 'sun', 'none',
    'Heal 7 HP. Gain 11 Block. Exhaust.', { heal: 7, block: 11, exhaust: true },
    'Heal 11 HP. Gain 15 Block. Exhaust.', { heal: 11, block: 15, exhaust: true }),
  C('key-to-dawn', 'Key to Dawn', 3, 'POWER', 'rare', 'key', 'none',
    'Gain 1 extra Energy every turn.', { power: 'dawnkey' },
    'Key to Dawn. Costs 2.', { power: 'dawnkey', costDown: 1 }),
  C('last-ember', 'The Last Ember', 2, 'ATTACK', 'rare', 'flame', 'enemy',
    'Deal 21 damage. Exhaust. Heal 4 if it kills.', { dmg: 21, exhaust: true, killHeal: 4 },
    'Deal 28 damage. Exhaust. Heal 6 on kill.', { dmg: 28, exhaust: true, killHeal: 6 }),
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));
export const STARTER_DECK = [
  'lamp-jab', 'lamp-jab', 'lamp-jab', 'lamp-jab',
  'shutter-guard', 'shutter-guard', 'shutter-guard',
  'slew-beam', 'slew-beam', 'oil-flare',
];
export const REWARD_POOL = CARDS.filter((c) => c.rarity !== 'starter').map((c) => c.id);

export const RELICS = [
  { id: 'brass-lens', name: 'Brass Lens', icon: 'lens', text: 'Your first beam hit each turn deals +5 damage.' },
  { id: 'storm-bell', name: 'Storm Bell', icon: 'bell', text: 'Gain 1 Energy on turn 1 of every fight.' },
  { id: 'salt-cellar', name: 'Salt Cellar', icon: 'salt', text: 'Salt you apply is +1 stronger.' },
  { id: 'gull-feather', name: 'Gull Feather', icon: 'gull', text: 'Draw 1 extra card on turn 1.' },
  { id: 'iron-shutter', name: 'Iron Shutter', icon: 'shield', text: 'Start every fight with 9 Block.' },
  { id: 'oil-can', name: 'Oil Can', icon: 'flame', text: 'Heal 3 HP after every fight.' },
  { id: 'tide-chart', name: 'Tide Chart', icon: 'wave', text: 'Gain 30% more gold.' },
  { id: 'keeper-key', name: "Keeper's Key", icon: 'key', text: 'Shop prices are 25% lower.' },
  { id: 'ember-heart', name: 'Ember Heart', icon: 'sun', text: '+12 Max HP. Heal 12 now.' },
  { id: 'chain-link', name: 'Chain Link', icon: 'bolt', text: 'Chain pays out at 2 instead of 3.' },
  { id: 'fog-lamp', name: 'Fog Lamp', icon: 'mirror', text: 'Enemies start every fight with 1 Weak.' },
  { id: 'dawn-coin', name: 'Dawn Coin', icon: 'key', text: 'Elites pay double gold.' },
];
export const RELIC_BY_ID = Object.fromEntries(RELICS.map((r) => [r.id, r]));

export const POTIONS = [
  { id: 'ember-flask', name: 'Ember Flask', icon: 'flame', target: 'enemy', text: 'Deal 15 damage to an enemy.' },
  { id: 'tide-tonic', name: 'Tide Tonic', icon: 'wave', target: 'none', text: 'Heal 14 HP.' },
  { id: 'beam-oil', name: 'Beam Oil', icon: 'bolt', target: 'none', text: 'Gain 2 Energy. Draw 2.' },
];
export const POTION_BY_ID = Object.fromEntries(POTIONS.map((p) => [p.id, p]));

export function cardFx(inst) {
  const def = CARD_BY_ID[inst.id];
  return inst.up ? { ...def.fx, ...def.upFx } : def.fx;
}
export function cardCost(inst) {
  const def = CARD_BY_ID[inst.id];
  const fx = cardFx(inst);
  return Math.max(0, def.cost - (fx.costDown || 0));
}
export function cardText(inst) {
  const def = CARD_BY_ID[inst.id];
  return inst.up ? def.upText : def.text;
}
