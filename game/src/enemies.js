// Enemy definitions and encounter tables. Intents cycle through `pattern`.
// kind: attack (dmg x hits), block, buff (+Strength), hex (Weak/Vulnerable on you),
// surge (extra advance), charge (telegraphs the next attack, doubled).
const E = (id, name, hp, shape, color, dark, scale, pattern) =>
  ({ id, name, hp, shape, color, dark, scale, pattern });

export const ENEMIES = [
  E('gale-hound', 'Gale Hound', 28, 'hound', '#5b7fa6', '#33506e', 1.0,
    [{ kind: 'attack', dmg: 5, hits: 2 }, { kind: 'attack', dmg: 6, hits: 1 }, { kind: 'surge', steps: 1 }]),
  E('reef-crab', 'Reef Crab', 36, 'crab', '#e2583e', '#9c3520', 1.05,
    [{ kind: 'block', amt: 10 }, { kind: 'attack', dmg: 8, hits: 1 }, { kind: 'attack', dmg: 5, hits: 2 }]),
  E('storm-gull', 'Storm Gull', 22, 'gull', '#e8eef2', '#8fa5b3', 0.9,
    [{ kind: 'attack', dmg: 5, hits: 1 }, { kind: 'hex', weak: 1 }, { kind: 'attack', dmg: 4, hits: 2 }]),
  E('tide-eel', 'Tide Eel', 32, 'eel', '#2fae8f', '#17705a', 1.0,
    [{ kind: 'attack', dmg: 6, hits: 1 }, { kind: 'surge', steps: 1 }, { kind: 'attack', dmg: 9, hits: 1 }]),
  E('drowned-knight', 'Drowned Knight', 48, 'knight', '#7d8aa0', '#47536a', 1.15,
    [{ kind: 'attack', dmg: 9, hits: 1 }, { kind: 'block', amt: 14 }, { kind: 'buff', str: 2 }]),
  E('fog-wraith', 'Fog Wraith', 34, 'wraith', '#9b8fd4', '#5d4f9e', 1.05,
    [{ kind: 'hex', vuln: 2 }, { kind: 'attack', dmg: 8, hits: 1 }, { kind: 'attack', dmg: 5, hits: 2 }]),
  E('captain-squall', 'Captain Squall', 60, 'captain', '#31597e', '#1c3550', 1.2,
    [{ kind: 'attack', dmg: 10, hits: 1 }, { kind: 'buff', str: 2 }, { kind: 'attack', dmg: 6, hits: 2 }, { kind: 'block', amt: 12 }]),
  E('brine-brute', 'Brine Brute', 70, 'brute', '#4e9e6a', '#2c6b44', 1.3,
    [{ kind: 'charge' }, { kind: 'attack', dmg: 16, hits: 1 }, { kind: 'attack', dmg: 9, hits: 1 }]),
  E('lantern-octo', 'Lantern Octopus', 44, 'octo', '#c95f9e', '#8c3a6c', 1.1,
    [{ kind: 'attack', dmg: 5, hits: 3 }, { kind: 'hex', weak: 2 }, { kind: 'block', amt: 10 }]),
  E('widow-of-waves', 'Widow of Waves', 54, 'wraith', '#3e6fb0', '#24497a', 1.2,
    [{ kind: 'attack', dmg: 8, hits: 2 }, { kind: 'hex', vuln: 1, weak: 1 }, { kind: 'surge', steps: 2 }]),
];
export const ENEMY_BY_ID = Object.fromEntries(ENEMIES.map((e) => [e.id, e]));

export const BOSS = E('mother-of-storms', 'MOTHER OF STORMS', 165, 'mother', '#274b73', '#12283f', 1.9,
  [{ kind: 'attack', dmg: 12, hits: 1 }, { kind: 'hex', vuln: 2 }, { kind: 'attack', dmg: 7, hits: 2 },
   { kind: 'buff', str: 2 }, { kind: 'charge' }, { kind: 'attack', dmg: 20, hits: 1 }]);

// Encounter pools by run depth. Each entry is a list of enemy ids, one per lane at most.
export function encounterFor(floor, kind, rng) {
  if (kind === 'boss') return ['mother-of-storms'];
  if (kind === 'elite') {
    return rng.pick([
      ['captain-squall', 'storm-gull'],
      ['brine-brute', 'tide-eel'],
      ['widow-of-waves', 'reef-crab'],
      ['drowned-knight', 'fog-wraith', 'storm-gull'],
    ]);
  }
  if (floor <= 4) return rng.pick([
    ['gale-hound'], ['reef-crab'], ['storm-gull', 'storm-gull'], ['tide-eel'], ['gale-hound', 'storm-gull'],
  ]);
  if (floor <= 8) return rng.pick([
    ['gale-hound', 'reef-crab'], ['tide-eel', 'fog-wraith'], ['drowned-knight'],
    ['storm-gull', 'lantern-octo'], ['reef-crab', 'tide-eel', 'storm-gull'],
  ]);
  if (floor <= 12) return rng.pick([
    ['captain-squall', 'gale-hound'], ['lantern-octo', 'fog-wraith'], ['brine-brute'],
    ['drowned-knight', 'tide-eel'], ['widow-of-waves', 'storm-gull'],
  ]);
  return rng.pick([
    ['captain-squall', 'fog-wraith', 'gale-hound'], ['brine-brute', 'lantern-octo'],
    ['widow-of-waves', 'drowned-knight'], ['lantern-octo', 'lantern-octo', 'storm-gull'],
  ]);
}

export function intentLabel(intent, enemy) {
  const str = enemy.str || 0;
  switch (intent.kind) {
    case 'attack': {
      const d = Math.max(0, intent.dmg + str) * (enemy.charged ? 2 : 1);
      return { big: intent.hits > 1 ? `${d}x${intent.hits}` : `${d}`, small: 'ATTACK', icon: 'sword' };
    }
    case 'block': return { big: `${intent.amt}`, small: 'BLOCK', icon: 'shield' };
    case 'buff': return { big: `+${intent.str}`, small: 'STRENGTH', icon: 'bolt' };
    case 'hex': return { big: 'HEX', small: intent.vuln ? 'VULNERABLE' : 'WEAK', icon: 'eye' };
    case 'surge': return { big: `+${intent.steps}`, small: 'ADVANCE', icon: 'wave' };
    case 'charge': return { big: '!!', small: 'CHARGING', icon: 'bolt' };
    default: return { big: '?', small: '', icon: 'eye' };
  }
}
