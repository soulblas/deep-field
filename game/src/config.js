// Every tuning number, colour and control in DEEP FIELD, in one place: the survey run's map and
// physics, the economy at the relay, the storm's clock, and the ship's own handling. The view is a
// fixed 1280x720 logical canvas that the renderer scales to the window, so no rule below depends on
// the screen size.

export const VIEW = { width: 1280, height: 720 };

export const MAP = { width: 2600, height: 1700 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const FONT = 'ui-monospace, SFMono-Regular, Menlo, monospace';

export const PALETTE = {
  space: '#070a18',
  deep: '#0a1026',
  dust: '#1b2140',
  star: '#d6e0ff',
  starDim: '#6d7aa8',
  hud: '#63e2ff',
  hudDim: '#2a5d78',
  amber: '#ffb347',
  amberDim: '#6d4a1c',
  hazard: '#ff5f6d',
  hazardDim: '#5c2028',
  hull: '#8ef0c1',
  text: '#e9eeff',
  muted: '#7d88ab',
  relay: '#a9dcff',
  beam: '#7ff0ff',
  panel: 'rgba(11,18,40,0.9)',
  panelEdge: 'rgba(99,226,255,0.28)',
};

/** The ship: a survey skiff with inertia, drag and a boost that drinks fuel. */
export const SHIP = {
  radius: 12,
  accel: 430,
  maxSpeed: 315,
  drag: 0.5,
  boostAccel: 300,
  boostMaxSpeed: 470,
  thrustFuel: 1.45,
  boostFuel: 6.2,
  brakeDrag: 5.2,
  trailLife: 0.85,
};

/** The survey beam: a 290-unit reach, a narrow cone, and a 1.2 s hold that answers with a roll. */
export const SURVEY = {
  range: 290,
  holdSeconds: 1.2,
  halfAngle: 0.62,
  beamWidth: 3,
  beaconFuel: 4,
};

export const ECONOMY = {
  fuelMax: 100,
  hullMax: 100,
  fuelPack: 45,
  fuelPrice: 28,
  hullPack: 30,
  hullPrice: 22,
  dockRange: 150,
};

export const STORM = {
  startRadius: 1900,
  ringStep: 210,
  daySeconds: 42,
  bandWidth: 220,
  minRadius: 0,
};

/** How long a site's yield runs above its distance base, and how hard a high hazard bites. */
export const YIELD = { spread: 14, hazardChance: 0.24, hazardBase: 4, hazardSpread: 11 };

export const SITE_KINDS = [
  { id: 'ringed', label: 'ringed world', yieldBonus: 4 },
  { id: 'banded', label: 'gas giant', yieldBonus: 6 },
  { id: 'cratered', label: 'cratered moon', yieldBonus: 0 },
  { id: 'hulk', label: 'derelict hulk', yieldBonus: 3 },
  { id: 'comet', label: 'comet', yieldBonus: 2 },
  { id: 'anomaly', label: 'anomaly', yieldBonus: 9 },
  { id: 'ice', label: 'ice world', yieldBonus: 1 },
];

/** Original place names for the Kestrel Reach; each run draws fourteen without repeating one. */
export const SITE_NAMES = [
  'Cinder Moon', 'Hollow Crown', 'Vesper Drift', 'The Quiet Anvil', 'Pale Orchard',
  'Salt Giant', 'Lumen Well', 'The Widow Ring', 'Grey Harbour', 'Nine Bells',
  'Thornlight', 'Marrow Ice', 'Ember Reach', 'Ashfall', 'The Long Kite',
  'Copper Hush', 'Wick and Bone', 'The Low Choir', 'Rill of Glass', 'Drowned Lantern',
  'The Weeping Kiln', 'Far Meridian', 'Sable Tide', 'The Broken Nave', 'Harrow Field',
  'The Last Orchard', 'Tin Sparrow', 'Cold Verge', 'The Sunken Bell', "Moth's Rest",
];

export const CONTROLS = [
  ['W A S D  /  ARROWS', 'thrust, with drift'],
  ['SPACE', 'boost burn (costs fuel)'],
  ['SHIFT', 'brake'],
  ['MOUSE', 'aim the survey beam'],
  ['E  /  LEFT CLICK', 'hold 1.2 s to survey'],
  ['Q', 'drop a beacon (costs fuel)'],
  ['D', 'dock at the Kestrel Relay'],
  ['P  /  M', 'pause  /  mute'],
];

export const STORAGE_KEY = 'deep-field.best-run';
