// The climb: 15 floors of branching rooms ending at the Mother of Storms.
// Node: { id, floor, col, type, next: [ids], done }  type: battle|elite|rest|shop|event|boss
export const FLOORS = 15;

export function generateMap(rng) {
  const nodes = [];
  const byFloor = [];
  let id = 0;
  for (let floor = 1; floor <= FLOORS; floor++) {
    const row = [];
    if (floor === FLOORS) {
      row.push({ id: id++, floor, col: 1, type: 'boss', next: [], done: false });
    } else {
      const cols = floor === 1 ? [1] : [0, 1, 2].filter(() => rng.chance(0.82));
      if (!cols.length) cols.push(rng.int(0, 2));
      if (floor > 1 && cols.length === 1) cols.push((cols[0] + rng.int(1, 2)) % 3);
      for (const col of [...new Set(cols)].sort()) {
        row.push({ id: id++, floor, col, type: roomType(floor, rng), next: [], done: false });
      }
    }
    byFloor.push(row);
    nodes.push(...row);
  }
  // Guarantee the run has texture: a rest before the boss, shops and elites sprinkled in.
  forceType(byFloor[FLOORS - 2], 'rest', rng);
  forceType(byFloor[4], 'shop', rng);
  forceType(byFloor[9], 'shop', rng);
  forceType(byFloor[5], 'elite', rng);
  forceType(byFloor[10], 'elite', rng);
  forceType(byFloor[7], 'event', rng);
  for (let f = 0; f < FLOORS - 1; f++) {
    const cur = byFloor[f];
    const nxt = byFloor[f + 1];
    for (const node of cur) {
      const sorted = [...nxt].sort((a, b) => Math.abs(a.col - node.col) - Math.abs(b.col - node.col));
      node.next = [sorted[0].id];
      if (sorted[1] && rng.chance(0.55)) node.next.push(sorted[1].id);
    }
    // Every room above must be reachable from somewhere below.
    for (const target of nxt) {
      if (!cur.some((n) => n.next.includes(target.id))) {
        const nearest = [...cur].sort((a, b) => Math.abs(a.col - target.col) - Math.abs(b.col - target.col))[0];
        nearest.next.push(target.id);
      }
    }
  }
  return { nodes, byFloor };
}

function roomType(floor, rng) {
  if (floor === 1) return 'battle';
  const roll = rng.next();
  if (floor >= 4 && roll < 0.13) return 'elite';
  if (roll < 0.24) return 'event';
  if (roll < 0.34) return 'rest';
  if (roll < 0.42) return 'shop';
  return 'battle';
}

function forceType(row, type, rng) {
  if (!row || row.some((n) => n.type === type)) return;
  rng.pick(row).type = type;
}
