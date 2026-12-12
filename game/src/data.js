// Static tables: regions, gear, quests and the ordinary foes of the pass.
export const REGION_NAMES = [
  'Gate Meadow', 'Pine Shoulder', 'Scree Steps',
  'Frozen Tarn', 'Wind Chapel', 'Goat Ledge',
  'Blue Icefall', 'Curse Hollow', 'Summit Shrine',
];

export const GEAR = {
  crampons: { glyph: 'c', name: 'Crampons', use: 'cross ice without sliding' },
  rope: { glyph: 'r', name: 'Climbing rope', use: 'ford the melt river safely' },
  lantern: { glyph: 'l', name: 'Storm lantern', use: 'read curse-marks, see in storm' },
  bell: { glyph: 'b', name: 'Bronze bell', use: 'drive beasts, scatter wolves' },
  axe: { glyph: 'a', name: 'Ice axe', use: 'break frozen gates, +1 damage' },
  cloak: { glyph: 'w', name: 'Wool cloak', use: 'halves cold drain' },
};

export const QUESTS = {
  relic: {
    title: 'Recover the Sun Relic',
    goal: 'Take the Sun Relic (*) from the Summit Shrine, then return to the Gate (G).',
    gear: 'axe',
    clue: (region) => `True clue: the Relic sleeps in Region 9, ${region}. A frozen gate bars it — carry an ice axe.`,
  },
  curse: {
    title: 'Break the Hollow Curse',
    goal: 'Reach the curse stone (%) in Curse Hollow with a storm lantern, then return to the Gate (G).',
    gear: 'lantern',
    clue: (region) => `True clue: curse-marks ring Region 8, ${region}. Only lantern light makes them safe to read.`,
  },
  beast: {
    title: 'Drive Out the Pass Beast',
    goal: 'Face the Pass Beast (B) at the Summit Shrine with a bronze bell, then return to the Gate (G).',
    gear: 'bell',
    clue: (region) => `True clue: the Beast dens in Region 9, ${region}. It fears one sound — a bronze bell.`,
  },
};

// Ordinary foes: each telegraphs an intent, so every fight is a choice.
export const FOES = [
  { kind: 'wolf', glyph: 'W', name: 'Ice wolf', hp: 4, dmg: 2, intent: 'charge' },
  { kind: 'marmot', glyph: 'm', name: 'Marmot thief', hp: 3, dmg: 1, intent: 'steal' },
  { kind: 'sprite', glyph: 's', name: 'Rock sprite', hp: 3, dmg: 2, intent: 'shove' },
  { kind: 'goat', glyph: 'g', name: 'Summit goat', hp: 5, dmg: 2, intent: 'butt' },
  { kind: 'acolyte', glyph: 'k', name: 'Hollow acolyte', hp: 4, dmg: 2, intent: 'curse' },
];

export const INTENT_TEXT = {
  charge: 'will CHARGE in a straight line — sidestep, brace, or flare it',
  steal: 'will STEAL a flare or ration — kill it, flare it, or step away',
  shove: 'will SHOVE you toward the nearest hazard — mind the ice and river',
  butt: 'will BUTT for heavy damage — brace halves it and counters',
  curse: 'will CURSE you (cold drain ×2) — break line of sight behind pines',
};
