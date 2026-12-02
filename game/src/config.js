// Magneta — every tuning number and colour lives here. The playfield is a fixed
// 1280x720 logical area; the renderer letterboxes it to the window, so no rule
// below depends on the real screen size.

export const FIELD = { width: 1280, height: 720 };

/** Fixed simulation step: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 14,
  speed: 300,
  focusSpeed: 170,      // slower while aiming (hold Shift)
  dashSpeed: 820,
  dashTime: 0.16,
  dashCooldown: 1.1,
  dashGhosts: 5,        // after-images left behind a dash
  fireInterval: 0.14,
  boltSpeed: 640,
  boltRadius: 4,
  invulnAfterHit: 1.6,
  startLives: 3,
};

export const ENEMY = {
  radius: 15,
  speedBase: 95,
  speedPerWave: 9,
  weaverTurn: 2.6,      // radians per second a weaver can steer
  bruteRadius: 26,
  bruteSpeed: 62,
  bruteHits: 4,
  splitterRadius: 18,
  splitterChildRadius: 11,
  splitterChildSpeed: 150,
};

export const BOLT = { radius: 4, life: 1.2 };

export const SPARK = {
  radius: 7,
  life: 7.5,            // seconds before a spark fades
  pullRadius: 150,      // the core's magnet drags sparks inside this ring
  pullSpeed: 340,
  baseValue: 10,
  chainWindow: 2.2,     // seconds to grab the next spark before the chain cools
  chainStep: 0.5,       // multiplier gained per link (x1.0, x1.5, x2.0, ...)
  chainMax: 8,
};

export const WAVE = {
  rest: 2.6,            // calm seconds between waves
  count(v) { return 4 + Math.floor(v * 2.2); },        // enemies per wave
  spawnGap(v) { return Math.max(0.22, 0.95 - v * 0.05); },
  bruteAt: 3,           // first wave that can carry a brute
  splitterAt: 5,        // first wave that can carry a splitter
};

export const PALETTE = {
  void: '#0b0e17',
  grid: '#141a2b',
  rim: '#232b45',
  core: '#ffde59',
  coreHot: '#fff4c2',
  bolt: '#6ef2ff',
  drifter: '#ff5d73',
  weaver: '#c084fc',
  brute: '#ff8a3d',
  splitter: '#41d98d',
  spark: '#ffe66d',
  hud: '#dfe6ff',
  hudDim: '#7c87ad',
  danger: '#ff4553',
};

/** Starting portrait for the title screen and the ?shot modes. */
export const DEFAULT_SEED = 7;
