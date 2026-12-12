// Rendering: the ASCII map plus side panels that make quest, gear and
// enemy intents readable at a glance (and in a shrunken screenshot).
import { W, H, regionAt, regionName } from './world.js';
import { GEAR, INTENT_TEXT } from './data.js';

const TILE_CLASS = {
  '#': 'c-rock', '.': 'c-snow', '^': 'c-pine', ':': 'c-scree', '=': 'c-ice',
  '~': 'c-river', '-': 'c-path', G: 'c-gate', '?': 'c-clue', F: 'c-camp',
  X: 'c-ice', x: 'c-quest', '*': 'c-quest', '%': 'c-quest', B: 'c-foe',
};
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

export function render(state) {
  const { world, player } = state;
  const foeAt = new Map(world.foes.filter((f) => f.hp > 0).map((f) => [f.x + ',' + f.y, f]));
  const itemAt = new Map(world.items.map((i) => [i.x + ',' + i.y, i]));
  const danger = state.dangerCells;
  let html = '';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const k = x + ',' + y;
      if (player.x === x && player.y === y) { html += '<span class="c-player">@</span>'; continue; }
      if (foeAt.has(k)) { html += `<span class="c-foe">${foeAt.get(k).glyph}</span>`; continue; }
      if (itemAt.has(k)) { html += `<span class="c-item">${itemAt.get(k).glyph}</span>`; continue; }
      const ch = world.grid[y][x];
      const cls = danger.has(k) ? 'c-danger' : (TILE_CLASS[ch] || 'c-snow');
      html += `<span class="${cls}">${esc(ch)}</span>`;
    }
    html += '\n';
  }
  document.getElementById('map').innerHTML = html;
  const region = regionAt(player.x, player.y);
  document.getElementById('seedbox').innerHTML =
    `SEED <b>${esc(world.seed)}</b><br>Region <b>${region}/9 · ${regionName(region)}</b>` +
    `<br>Turn ${state.turn}${world.returnChanged ? ' · <b>STORM RETURN</b>' : ''}`;
  document.getElementById('quest').innerHTML =
    `<h3>QUEST — ${world.quest.title.toUpperCase()}</h3><div class="big">${state.questDone ? 'Return to the Gate (G) and live.' : world.quest.goal}</div>` +
    `<div>${state.clueRead ? esc(world.clue) : 'Read the clue stone (?) by the Gate.'}</div>`;
  document.getElementById('vitals').innerHTML =
    `<h3>ADVENTURER @</h3>HP ${player.hp}/${player.maxHp}<div class="bar"><i style="width:${100 * player.hp / player.maxHp}%"></i></div>` +
    `Warmth ${player.warmth}/100<div class="bar warm"><i style="width:${player.warmth}%"></i></div>` +
    `Arrows ${player.arrows} · Flares ${player.flares} · Rations ${player.rations}` +
    (player.cursed ? ' · <span class="intent">CURSED</span>' : '') +
    (player.bracing ? ' · <span class="choice">BRACING</span>' : '');
  document.getElementById('gear').innerHTML =
    `<h3>GEAR — IT GATES THE DANGER</h3><div class="gearlist">` +
    Object.entries(GEAR).map(([id, g]) =>
      `<span class="${player.gear.has(id) ? 'have' : 'lack'}">${g.glyph} ${g.name}${player.gear.has(id) ? ' ✓' : ''}</span>`).join('') +
    `</div><div>${[...player.gear].map((id) => GEAR[id].use).join(' · ') || 'No gear yet — the pass provides.'}</div>`;
  const near = world.foes.filter((f) => f.hp > 0 && Math.abs(f.x - player.x) + Math.abs(f.y - player.y) <= 7);
  document.getElementById('threat').innerHTML =
    `<h3>ENCOUNTER — READ THE INTENT, CHOOSE</h3>` +
    (near.length
      ? near.map((f) => `<div><span class="c-foe">${f.glyph}</span> <b>${f.name}</b> HP ${f.hp}/${f.maxHp}` +
          (f.blind > 0 ? ' — <span class="choice">BLINDED by flare</span>'
            : ` — <span class="intent">${INTENT_TEXT[f.intent]}</span>`) + `</div>`).join('') +
        `<div class="choice">Bump to strike · B brace+counter · F flare (blind/attract) · R arrow · use ice, pines, scree, fire.</div>`
      : '<div>No foe near. Pines (^) break sight, scree (:) is loud, ice (=) slides, river (~) sweeps, fire (F) warms.</div>');
  document.getElementById('log').innerHTML =
    `<h3>LOG</h3>` + state.log.slice(-6).map((l) => `<div>${esc(l)}</div>`).join('');
  const banner = document.getElementById('banner');
  if (state.over) {
    banner.style.display = 'block';
    banner.innerHTML = `<h2>${state.won ? 'THE MOUNTAIN LETS YOU GO' : 'THE MOUNTAIN KEEPS YOU'}</h2>` +
      `<p>${esc(state.outcome)}</p><p>Seed ${esc(world.seed)} · ${state.turn} turns · quest: ${world.quest.title}</p>` +
      `<p><b>N</b> — a new seed, a new pass.</p>`;
  } else {
    banner.style.display = 'none';
  }
}
