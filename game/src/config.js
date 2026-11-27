// Gobble Run — tuning constants and the three stages of the escape.
// One file, one job: every number the world and the renderer agree on lives here.
export const FIELD = { width: 960, height: 600 };
export const STEP = 1 / 60;
export const LIVES = 3;
export const BEST_KEY = 'gobble-run-best';

export const TURKEY = {
  radius: 16,
  walk: 205,
  sprint: 305,
  dashSpeed: 540,
  dashTime: 0.18,
  staminaMax: 100,
  staminaDrain: 18,
  staminaRegen: 26,
  dashCooldown: 0.9,
  invulnTime: 1.5,
};

export const FARMER = {
  radius: 18,
  patrolSpeed: 120,
  chaseSpeed: 208,
  windedSpeed: 120,
  sight: 210,
  hearing: 160,
  alertFill: 1.8,
  alertDecay: 1.0,
  loseSightTime: 2.0,
  throwInterval: 3.4,
  throwWindup: 0.5,
  knifeSpeed: 340,
  // The farmer is not a marathon runner: a chase tires him out, and a
  // winded farmer walks — that is the turkey's window to slip away.
  energyMax: 100,
  energyDrain: 22,
  energyRegen: 30,
  windedUntil: 60,
};

export const DOG = {
  radius: 12,
  patrolSpeed: 175,
  chaseSpeed: 240,
  sight: 185,
  loseSightTime: 1.5,
};

export const KNIFE = { radius: 9, life: 4 };
export const CORN_SCORE = 50;
export const GOLDEN_CORN_SCORE = 150;
export const STAGE_CLEAR_SCORE = 800;
export const ESCAPE_LIFE_BONUS = 300;

// A stage is a place on the escape route. The gate is the way out of it;
// fences and haystacks are solid; ovens burn; the dog only shows up from the barn on.
export const STAGES = [
  {
    name: 'The Farmyard',
    subtitle: 'Dawn. The farmer is out — slip past him to the forest gate.',
    ground: '#7da65c',
    groundAlt: '#71995a',
    path: '#c9a86a',
    gate: { x: 872, y: 64, w: 64, h: 76, label: 'FOREST GATE' },
    start: { x: 70, y: 520 },
    fences: [
      { x: 180, y: 120, w: 220, h: 18 },
      { x: 180, y: 420, w: 220, h: 18 },
      { x: 560, y: 200, w: 18, h: 200 },
      { x: 700, y: 420, w: 180, h: 18 },
    ],
    haystacks: [
      { x: 300, y: 300, r: 42 },
      { x: 640, y: 110, r: 38 },
      { x: 820, y: 300, r: 40 },
    ],
    ovens: [],
    dog: false,
    corn: 8,
    goldenCorn: 1,
    farmerThrow: 4.0,
  },
  {
    name: 'The Barn',
    subtitle: 'Inside the barn — and the farm dog is loose.',
    ground: '#a9804f',
    groundAlt: '#9c7448',
    path: '#8a5f36',
    gate: { x: 872, y: 64, w: 64, h: 76, label: 'BARN DOOR' },
    start: { x: 70, y: 520 },
    fences: [
      { x: 150, y: 180, w: 18, h: 240 },
      { x: 380, y: 90, w: 240, h: 18 },
      { x: 380, y: 470, w: 240, h: 18 },
      { x: 700, y: 180, w: 18, h: 240 },
    ],
    haystacks: [
      { x: 260, y: 300, r: 44 },
      { x: 520, y: 300, r: 40 },
      { x: 800, y: 480, r: 38 },
    ],
    ovens: [],
    dog: true,
    corn: 9,
    goldenCorn: 1,
    farmerThrow: 3.6,
  },
  {
    name: 'The Kitchen',
    subtitle: 'The oven is hot and the knife is out. The back door is freedom.',
    ground: '#b8a88f',
    groundAlt: '#ac9c84',
    path: '#7d6b52',
    gate: { x: 872, y: 64, w: 64, h: 76, label: 'BACK DOOR' },
    start: { x: 70, y: 520 },
    fences: [
      { x: 200, y: 150, w: 260, h: 18 },
      { x: 200, y: 430, w: 260, h: 18 },
      { x: 620, y: 150, w: 18, h: 180 },
    ],
    haystacks: [
      { x: 320, y: 300, r: 40 },
      { x: 760, y: 480, r: 38 },
    ],
    ovens: [
      { x: 540, y: 60, w: 130, h: 80 },
      { x: 120, y: 300, w: 90, h: 120 },
    ],
    dog: false,
    corn: 8,
    goldenCorn: 2,
    farmerThrow: 3.0,
  },
];
