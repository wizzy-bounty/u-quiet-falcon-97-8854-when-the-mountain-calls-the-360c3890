// World generation: a seeded pass of nine connected regions (3x3).
import { makeRng } from './rng.js';
import { REGION_NAMES, GEAR, QUESTS, FOES } from './data.js';

export const REGION_W = 19;
export const REGION_H = 11;
export const W = REGION_W * 3;
export const H = REGION_H * 3;
export const key = (x, y) => x + ',' + y;

export function regionAt(x, y) {
  const col = Math.min(2, Math.floor(x / REGION_W));
  const row = 2 - Math.min(2, Math.floor(y / REGION_H));
  return row * 3 + col + 1;
}
export const regionName = (id) => REGION_NAMES[id - 1];
export function regionCenter(id) {
  const col = (id - 1) % 3;
  const rowFromBottom = Math.floor((id - 1) / 3);
  return { x: col * REGION_W + 9, y: (2 - rowFromBottom) * REGION_H + 5 };
}

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const grid = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      if (x === 0 || y === 0 || x === W - 1 || y === H - 1) row.push('#');
      else if (rng.chance(0.05)) row.push('#');
      else if (rng.chance(0.09)) row.push('^');
      else if (rng.chance(0.08)) row.push(':');
      else row.push('.');
    }
    grid.push(row);
  }
  const set = (x, y, ch) => { if (x > 0 && y > 0 && x < W - 1 && y < H - 1) grid[y][x] = ch; };
  const carvePath = (a, b) => {
    let { x, y } = a;
    while (x !== b.x) { set(x, y, '-'); x += Math.sign(b.x - x); }
    while (y !== b.y) { set(x, y, '-'); y += Math.sign(b.y - y); }
    set(x, y, '-');
  };
  // Connect all nine region centers: rows across, columns up.
  for (let r = 0; r < 3; r++) {
    carvePath(regionCenter(r * 3 + 1), regionCenter(r * 3 + 2));
    carvePath(regionCenter(r * 3 + 2), regionCenter(r * 3 + 3));
  }
  for (let c = 1; c <= 3; c++) {
    carvePath(regionCenter(c), regionCenter(c + 3));
    carvePath(regionCenter(c + 3), regionCenter(c + 6));
  }
  // Melt river down the east side, with two plank bridges on the paths.
  for (let y = 2; y < H - 2; y++) if (grid[y][38] !== '-') grid[y][38] = '~';
  set(38, regionCenter(3).y, '=');
  set(38, regionCenter(6).y, '=');
  // Ice: the Frozen Tarn (4) and the Blue Icefall (7) are slick without crampons.
  for (const id of [4, 7]) {
    const c = regionCenter(id);
    for (let i = 0; i < 46; i++) {
      const x = c.x + rng.int(-8, 8);
      const y = c.y + rng.int(-4, 4);
      if (grid[y] && grid[y][x] !== '-' && grid[y][x] !== '#') grid[y][x] = '=';
    }
  }
  // Quest for this seed, its true clue stone, and the gear that gates it.
  const questKind = rng.pick(Object.keys(QUESTS));
  const quest = { kind: questKind, ...QUESTS[questKind] };
  const start = { x: 3, y: H - 4 };
  set(start.x, start.y, 'G');
  set(start.x + 2, start.y, '?');
  set(start.x + 1, start.y - 1, 'F');
  const shrine = regionCenter(9);
  const hollow = regionCenter(8);
  let objective;
  if (questKind === 'relic') {
    objective = { x: shrine.x + 3, y: shrine.y - 2, glyph: '*', label: 'Sun Relic' };
    set(shrine.x + 1, shrine.y - 1, 'X'); // frozen gate: needs the ice axe
  } else if (questKind === 'curse') {
    objective = { x: hollow.x, y: hollow.y - 2, glyph: '%', label: 'Curse stone' };
    for (let i = 0; i < 14; i++) {
      const x = hollow.x + rng.int(-7, 7);
      const y = hollow.y + rng.int(-4, 4);
      if (grid[y][x] === '.') grid[y][x] = 'x';
    }
  } else {
    objective = { x: shrine.x + 3, y: shrine.y - 2, glyph: 'B', label: 'Pass Beast' };
  }
  set(objective.x, objective.y, objective.glyph);
  // Gear: the quest gear waits early; the rest rewards exploring side regions.
  const items = [];
  const placeGear = (gearId, regionId) => {
    const c = regionCenter(regionId);
    for (let tries = 0; tries < 80; tries++) {
      const x = c.x + rng.int(-7, 7);
      const y = c.y + rng.int(-4, 4);
      if (['.', '-', ':', '^'].includes(grid[y][x]) && !items.some((i) => i.x === x && i.y === y)) {
        items.push({ x, y, gear: gearId, glyph: GEAR[gearId].glyph });
        return;
      }
    }
  };
  placeGear(quest.gear, rng.pick([2, 4, 5]));
  const rest = rng.shuffle(Object.keys(GEAR).filter((g) => g !== quest.gear));
  rest.forEach((g, i) => placeGear(g, [2, 3, 5, 6, 7][i % 5]));
  // Camps: warmth and a breath, mid-pass and at the gate.
  const chapel = regionCenter(5);
  set(chapel.x - 3, chapel.y + 2, 'F');
  // Ordinary foes patrol regions 2-9; none camps the start.
  const foes = [];
  for (let region = 2; region <= 9; region++) {
    const c = regionCenter(region);
    const base = FOES[(region + rng.int(0, 4)) % FOES.length];
    foes.push({
      ...base, id: region, x: c.x + rng.int(-5, 5), y: c.y + rng.int(-3, 3),
      maxHp: base.hp, awake: false, blind: 0,
    });
  }
  return {
    seed, rng, grid, quest, objective, start, items, foes,
    clue: quest.clue(regionName(questKind === 'curse' ? 8 : 9)),
    returnChanged: false,
  };
}

// The pass changes behind you once the quest is settled.
export function changePassForReturn(world, player) {
  if (world.returnChanged) return [];
  world.returnChanged = true;
  const notes = [];
  const spots = [
    { x: 19, y: regionCenter(5).y, note: 'an avalanche buries the west path' },
    { x: 38, y: regionCenter(6).y, note: 'meltwater tears out the east bridge' },
    { x: 28, y: regionCenter(2).y - 5, note: 'the scree slope slumps into a slide' },
  ];
  for (const s of spots) {
    if (Math.abs(s.x - player.x) + Math.abs(s.y - player.y) > 3) {
      world.grid[s.y][s.x] = s.x === 38 ? '~' : '#';
      notes.push(s.note);
    }
  }
  for (let y = 2; y < H - 2; y++) {
    if (world.grid[y][39] === '.') world.grid[y][39] = '~';
  }
  notes.push('the melt river runs wider and faster');
  notes.push('a storm rolls in — cold bites twice as hard');
  return notes;
}
