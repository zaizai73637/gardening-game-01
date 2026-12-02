// Verdant Seasons — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Seconds of real play in one garden day before dusk; N ends the day early. */
export const DAY_SECONDS = 75;

/** Days in a season, seasons in a year: 4 seasons x 4 days = a 16-day year. */
export const DAYS_PER_SEASON = 4;
export const SEASON_COUNT = 4;
export const YEAR_DAYS = 16;

/** Coins the garden starts with, and the season goal shown on the final screen. */
export const START_COINS = 20;
export const GOAL_COINS = 250;

export const SEASONS = [
  { name: 'Spring', short: 'SPR', icon: '🌱', sky: '#bfe8c9', sky2: '#7fc98f', ground: '#5d8a4a', bonus: 'lettuce', bonusText: 'Lettuce +50%' },
  { name: 'Summer', short: 'SUM', icon: '☀️', sky: '#ffe9a8', sky2: '#ffb347', ground: '#7a9a4d', bonus: 'tomato', bonusText: 'Tomato +50%' },
  { name: 'Autumn', short: 'AUT', icon: '🍂', sky: '#ffd9a0', sky2: '#e08a4c', ground: '#8a6a3f', bonus: 'pumpkin', bonusText: 'Pumpkin +50%' },
  { name: 'Winter', short: 'WIN', icon: '❄️', sky: '#dfe9f5', sky2: '#9db8d6', ground: '#6d7d8a', bonus: 'carrot', bonusText: 'Carrot +50%' },
];

/** Crops: days to mature, sell price, seed price, and the season that loves them. */
export const CROPS = {
  lettuce:   { id: 'lettuce',   name: 'Lettuce',   days: 1, price: 3,  seedCost: 2, season: 'Spring', leaf: '#7ed957', fruit: '#a8e063', emoji: '🥬' },
  carrot:    { id: 'carrot',    name: 'Carrot',    days: 2, price: 6,  seedCost: 3, season: 'Winter', leaf: '#4caf50', fruit: '#ff8c42', emoji: '🥕' },
  tomato:    { id: 'tomato',    name: 'Tomato',    days: 3, price: 10, seedCost: 4, season: 'Summer', leaf: '#3e9b4f', fruit: '#e63946', emoji: '🍅' },
  sunflower: { id: 'sunflower', name: 'Sunflower', days: 3, price: 12, seedCost: 5, season: 'Spring', leaf: '#4caf50', fruit: '#ffc300', emoji: '🌻' },
  pumpkin:   { id: 'pumpkin',   name: 'Pumpkin',   days: 4, price: 16, seedCost: 6, season: 'Autumn', leaf: '#2f7d32', fruit: '#ff7b00', emoji: '🎃' },
};
export const CROP_ORDER = ['lettuce', 'carrot', 'tomato', 'sunflower', 'pumpkin'];

export const WEATHERS = {
  sunny:  { name: 'Sunny',   icon: '☀️', dry: 1.0 },
  rain:   { name: 'Rainy',   icon: '🌧️', dry: 0.0 },
  cloudy: { name: 'Cloudy',  icon: '☁️', dry: 0.6 },
  heat:   { name: 'Heatwave', icon: '🥵', dry: 2.0 },
};

export const TOOLS = {
  seed: 'seed',
  water: 'water',
  harvest: 'harvest',
  compost: 'compost',
  hoe: 'hoe',
};

/** The garden beds: 6 columns x 4 rows of plots. */
export const BEDS = {
  cols: 6,
  rows: 4,
  x: 196,
  y: 118,
  plotW: 142,
  plotH: 112,
  gapX: 10,
  gapY: 12,
};

export const GARDENER = { speed: 340, radius: 20 };

export const PALETTE = {
  panel: 'rgba(20, 32, 22, 0.88)',
  panelLight: 'rgba(255, 255, 255, 0.92)',
  text: '#f4f1e6',
  darkText: '#22301f',
  muted: '#b9c4ae',
  gold: '#ffc93c',
  soilDry: '#8a6a4a',
  soilWet: '#5d4128',
  soilEdge: '#4a3220',
  water: '#4fc3f7',
  danger: '#e5534b',
  good: '#7ed957',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'verdant-seasons.best';
