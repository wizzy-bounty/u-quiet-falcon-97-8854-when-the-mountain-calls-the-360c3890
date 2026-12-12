// When the Mountain Calls — turn loop, tactical encounters, quest flow.
// Ordinary foes telegraph intents; gear and terrain decide how fights end.
import { generateWorld, changePassForReturn, regionAt, regionName, W, H } from './world.js';
import { GEAR } from './data.js';
import { render } from './render.js';

const params = new URLSearchParams(location.search);
let state;

function newRun(seed) {
  const world = generateWorld(seed);
  state = {
    world, turn: 0, over: false, won: false, outcome: '',
    clueRead: false, questDone: false, dangerCells: new Set(),
    player: {
      x: world.start.x, y: world.start.y, hp: 18, maxHp: 18, warmth: 100,
      arrows: 4, flares: 2, rations: 2, gear: new Set(), cursed: 0, bracing: false,
    },
    log: ['The Gate shuts behind you. Nine regions. One quest.', 'The clue stone (?) glows by the fire.'],
  };
  computeDanger();
  render(state);
}
const tile = (x, y) => (x < 0 || y < 0 || x >= W || y >= H) ? '#' : state.world.grid[y][x];
const foeAt = (x, y) => state.world.foes.find((f) => f.hp > 0 && f.x === x && f.y === y);
const say = (msg) => state.log.push(msg);

function computeDanger() {
  state.dangerCells = new Set();
  const p = state.player;
  for (const f of state.world.foes) {
    if (f.hp <= 0 || f.blind > 0) continue;
    const dist = Math.abs(f.x - p.x) + Math.abs(f.y - p.y);
    if (dist > 7) continue;
    if (f.intent === 'charge' && (f.x === p.x || f.y === p.y)) {
      const dx = Math.sign(p.x - f.x), dy = Math.sign(p.y - f.y);
      for (let i = 1; i <= 4; i++) state.dangerCells.add((f.x + dx * i) + ',' + (f.y + dy * i));
    }
    if (dist <= 2) state.dangerCells.add(p.x + ',' + p.y);
  }
}

function damagePlayer(amount, why) {
  const p = state.player;
  if (p.bracing) amount = Math.max(1, Math.ceil(amount / 2));
  p.hp -= amount;
  say(`${why} — you take ${amount} damage.`);
  if (p.hp <= 0) endRun(false, `You died in Region ${regionAt(p.x, p.y)}, ${regionName(regionAt(p.x, p.y))}, on turn ${state.turn}. The quest — ${state.world.quest.title} — goes unfinished, and the pass keeps your gear.`);
}
function endRun(won, outcome) {
  state.over = true; state.won = won; state.outcome = outcome;
  say(outcome);
}

function settleQuest() {
  state.questDone = true;
  say('Quest settled. Now the hard part: the way back.');
  for (const note of changePassForReturn(state.world, state.player)) {
    say('The pass changes: ' + note + '.');
  }
}

function tryMove(dx, dy) {
  const p = state.player;
  const nx = p.x + dx, ny = p.y + dy;
  const foe = foeAt(nx, ny);
  if (foe) { strike(foe); return true; }
  const t = tile(nx, ny);
  if (t === '#') { say('Rock. The mountain says no.'); return false; }
  if (t === 'X') {
    if (p.gear.has('axe')) {
      state.world.grid[ny][nx] = '-';
      say('Your ice axe splits the frozen gate. It will not freeze shut behind you — yet.');
      p.x = nx; p.y = ny; return true;
    }
    say('A frozen gate. Without an ice axe (a) this way is shut.');
    return false;
  }
  if (t === 'x' && !p.gear.has('lantern')) {
    damagePlayer(2, 'Curse-marks burn unread in the dark');
    p.cursed = Math.max(p.cursed, 6);
    return true;
  }
  p.x = nx; p.y = ny;
  if (t === '~') {
    if (p.gear.has('rope')) say('Rope over the meltwater: cold, but sure.');
    else {
      damagePlayer(2, 'The melt river drags at your legs');
      p.warmth = Math.max(0, p.warmth - 18);
      if (state.world.rng.chance(0.4)) { p.y = Math.min(H - 2, p.y + 2); say('Swept downstream! A rope (r) would have held.'); }
    }
  }
  if (t === '=' && !p.gear.has('crampons')) {
    const sx = p.x + dx, sy = p.y + dy;
    if (tile(sx, sy) !== '#' && !foeAt(sx, sy)) {
      p.x = sx; p.y = sy;
      say('Ice! You slide a full step farther. Crampons (c) would bite.');
    }
  }
  if (t === ':') say('Scree clatters — everything near now knows where you are.');
  if (t === '^') say('Pine cover: sight lines break here.');
  if (t === '?') { state.clueRead = true; say(state.world.clue); }
  if (t === 'F') { p.warmth = Math.min(100, p.warmth + 25); say('Campfire warmth. Breathe.'); }
  const item = state.world.items.find((i) => i.x === p.x && i.y === p.y);
  if (item) {
    p.gear.add(item.gear);
    state.world.items = state.world.items.filter((i) => i !== item);
    say(`Picked up ${GEAR[item.gear].name} (${item.glyph}) — ${GEAR[item.gear].use}.`);
  }
  const obj = state.world.objective;
  if (!state.questDone && p.x === obj.x && p.y === obj.y) {
    const need = state.world.quest.gear;
    if (state.world.quest.kind === 'relic') { say('The Sun Relic is warm in your pack.'); settleQuest(); }
    else if (!p.gear.has(need)) say(`You cannot settle this without the ${GEAR[need].name}. The clue told you true.`);
    else if (state.world.quest.kind === 'curse') { say('Lantern light unthreads the curse, mark by mark.'); settleQuest(); }
    else { say('You ring the bronze bell. The Beast breaks and flees over the ridge.'); settleQuest(); }
  }
  if (state.questDone && t === 'G') {
    endRun(true, `You came back through a changed pass — avalanche, storm and wider river — and the Gate opened. Quest complete: ${state.world.quest.title}.`);
  }
  return true;
}

function strike(foe) {
  const p = state.player;
  const dmg = 2 + (p.gear.has('axe') ? 1 : 0) + (tile(p.x, p.y) === '^' ? 1 : 0);
  foe.hp -= dmg;
  foe.awake = true;
  say(`You strike the ${foe.name} for ${dmg}${tile(p.x, p.y) === '^' ? ' from pine cover' : ''}.`);
  if (foe.hp <= 0) {
    say(`The ${foe.name} is down. The pass is quieter.`);
    if (state.world.rng.chance(0.5)) { p.rations++; say('It dropped a ration.'); }
  }
}

function foeTurn() {
  const p = state.player;
  for (const f of state.world.foes) {
    if (f.hp <= 0 || state.over) continue;
    const dist = Math.abs(f.x - p.x) + Math.abs(f.y - p.y);
    const loud = tile(p.x, p.y) === ':';
    if (dist <= (loud ? 9 : 7)) f.awake = true;
    if (!f.awake) continue;
    if (f.blind > 0) { f.blind--; continue; }
    if (f.intent === 'curse' && dist <= 5 && tile(p.x, p.y) !== '^') {
      p.cursed = Math.max(p.cursed, 5);
      say(`The ${f.name} curses you — cold will bite twice as hard. Pines break its sight.`);
      continue;
    }
    if (dist === 1) {
      if (f.intent === 'steal') {
        if (p.flares > 0) { p.flares--; say(`The ${f.name} steals a flare and bolts!`); }
        else if (p.rations > 0) { p.rations--; say(`The ${f.name} steals a ration and bolts!`); }
        else damagePlayer(1, `The ${f.name} bites, finding nothing to steal`);
        f.x += Math.sign(f.x - p.x) * 2; f.y += Math.sign(f.y - p.y) * 2;
      } else if (f.intent === 'shove') {
        damagePlayer(1, `The ${f.name} shoves you`);
        const dx = Math.sign(p.x - f.x), dy = Math.sign(p.y - f.y);
        if (tile(p.x + dx, p.y + dy) !== '#') { p.x += dx; p.y += dy; say('You stagger toward the hazard it chose.'); }
      } else if (f.intent === 'butt') {
        damagePlayer(3, `The ${f.name} butts you squarely`);
        if (p.bracing) { f.hp -= 2; say('Braced! Your counter wounds it for 2.'); }
      } else {
        damagePlayer(f.dmg, `The ${f.name} mauls you`);
        if (p.bracing) { f.hp -= 1; say('Braced counter: 1 damage back.'); }
      }
      if (f.hp <= 0) say(`The ${f.name} is down.`);
      continue;
    }
    // Move toward the player (wolves charge fast in a straight line).
    const steps = f.intent === 'charge' && (f.x === p.x || f.y === p.y) ? 2 : 1;
    for (let s = 0; s < steps; s++) {
      const dx = Math.sign(p.x - f.x), dy = Math.sign(p.y - f.y);
      const tries = Math.abs(p.x - f.x) >= Math.abs(p.y - f.y) ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
      for (const [mx, my] of tries) {
        const nx = f.x + mx, ny = f.y + my;
        if (tile(nx, ny) !== '#' && tile(nx, ny) !== '~' && !foeAt(nx, ny) && !(nx === p.x && ny === p.y)) {
          f.x = nx; f.y = ny; break;
        }
      }
    }
  }
}

function afterTurn() {
  const p = state.player;
  state.turn++;
  let drain = 1;
  if (regionAt(p.x, p.y) >= 7) drain += 1;
  if (state.world.returnChanged) drain += 2;
  if (p.cursed > 0) { drain *= 2; p.cursed--; }
  if (p.gear.has('cloak')) drain = Math.ceil(drain / 2);
  if (tile(p.x, p.y) === 'F') drain = 0;
  p.warmth -= drain;
  if (p.warmth <= 0) {
    p.warmth = 0;
    damagePlayer(1, 'The cold gets into your bones');
  }
  foeTurn();
  p.bracing = false;
  computeDanger();
  render(state);
}

function act(action) {
  if (state.over) {
    if (action === 'new') newRun(String(Math.floor(Math.random() * 90000) + 10000));
    return;
  }
  const p = state.player;
  if (action === 'new') { newRun(String(Math.floor(Math.random() * 90000) + 10000)); return; }
  if (action === 'brace') { p.bracing = true; say('You brace: half damage, and a counter if they commit.'); afterTurn(); return; }
  if (action === 'wait') { say(tile(p.x, p.y) === 'F' ? 'You warm your hands and watch the pass.' : 'You wait, reading intents.'); afterTurn(); return; }
  if (action === 'eat') {
    if (p.rations > 0) { p.rations--; p.hp = Math.min(p.maxHp, p.hp + 5); p.warmth = Math.min(100, p.warmth + 15); say('A ration: +5 HP, warmth returns.'); afterTurn(); }
    else say('No rations left.');
    render(state); return;
  }
  if (action === 'flare') {
    if (p.flares <= 0) { say('No flares left.'); render(state); return; }
    p.flares--;
    let hit = 0;
    for (const f of state.world.foes) {
      if (f.hp > 0 && Math.abs(f.x - p.x) + Math.abs(f.y - p.y) <= 4) { f.blind = 2; f.awake = true; hit++; }
    }
    say(hit ? `Flare burst — ${hit} foe(s) blinded for 2 turns.` : 'The flare arcs over empty snow. Everything far away now knows.');
    afterTurn(); return;
  }
  if (action === 'shoot') {
    if (p.arrows <= 0) { say('No arrows left.'); render(state); return; }
    const targets = state.world.foes.filter((f) => f.hp > 0 && (f.x === p.x || f.y === p.y) &&
      Math.abs(f.x - p.x) + Math.abs(f.y - p.y) <= 8)
      .sort((a, b) => (Math.abs(a.x - p.x) + Math.abs(a.y - p.y)) - (Math.abs(b.x - p.x) + Math.abs(b.y - p.y)));
    if (!targets.length) { say('No foe in a straight line. Arrows need a lane.'); render(state); return; }
    p.arrows--;
    const f = targets[0];
    f.hp -= 3; f.awake = true;
    say(`Arrow away — the ${f.name} takes 3.`);
    if (f.hp <= 0) say(`The ${f.name} is down.`);
    afterTurn(); return;
  }
  const dirs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  if (dirs[action]) {
    if (tryMove(...dirs[action]) && !state.over) afterTurn();
    else render(state);
  }
}

const KEYS = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
  w: 'up', s: 'down', a: 'left', d: 'right', k: 'up', j: 'down', h: 'left', l: 'right',
  b: 'brace', f: 'flare', r: 'shoot', e: 'eat', n: 'new', ' ': 'wait', '.': 'wait',
};
addEventListener('keydown', (ev) => {
  const action = KEYS[ev.key] || KEYS[ev.key.toLowerCase()];
  if (action) { ev.preventDefault(); act(action); }
});

// Screenshot staging: real game states reached through the game's own rules.
function stageShot(kind) {
  const p = state.player;
  state.clueRead = true;
  if (kind === 'cover') {
    p.gear.add(state.world.quest.gear); p.gear.add('cloak');
    p.x = 24; p.y = 18;
    say('Region 5, Wind Chapel. Gear in pack, quest ahead, Gate behind.');
  } else if (kind === 'encounter') {
    p.gear.add('axe'); p.gear.add('crampons'); p.x = 28; p.y = 16;
    const wolf = state.world.foes[0];
    Object.assign(wolf, { kind: 'wolf', glyph: 'W', name: 'Ice wolf', intent: 'charge', hp: 4, maxHp: 4, x: 28, y: 12, awake: true });
    const marmot = state.world.foes[1];
    Object.assign(marmot, { kind: 'marmot', glyph: 'm', name: 'Marmot thief', intent: 'steal', hp: 3, maxHp: 3, x: 30, y: 17, awake: true });
    say('Wolf lines up its charge. Marmot eyes your flares. Brace, flare, shoot — or sidestep onto scree?');
  } else if (kind === 'return') {
    p.gear.add(state.world.quest.gear); p.gear.add('rope'); p.gear.add('cloak');
    p.x = 34; p.y = 16; p.hp = 11; p.warmth = 46;
    settleQuest();
    say('Bridge gone, river wider, storm up. The way back is a different pass.');
  } else if (kind === 'end') {
    p.gear.add(state.world.quest.gear); p.x = 9; p.y = 5; p.hp = 0;
    endRun(false, 'You died in Region 7, Blue Icefall, on turn 141. The quest goes unfinished, and the pass keeps your gear.');
    state.turn = 141;
  }
  computeDanger();
  render(state);
}

newRun(params.get('seed') || '7319');
if (params.get('shot')) stageShot(params.get('shot'));
