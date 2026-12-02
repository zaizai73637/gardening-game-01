// The screenshot scenes behind ?shot=cover|water|harvest|winter. Each one
// stages a lived-in moment directly from a fresh seeded world — mixed growth
// stages on the beds, the gardener mid-water with the can in hand, full seed
// and harvest pouches and the season calendar on screen — so the frame is
// what the game really looks like and the same seed always gives the same frame.
import { CROP_ORDER } from './config.js';
import { SCREEN_PLAY } from './render.js';

const SEED = 7;

/** Put one bed at a growth stage: progress 0 = sown, 0.4 = sprout, 0.7 = growing, 1 = ripe. */
function plant(world, index, crop, progress, water) {
  const p = world.state.plots[index];
  p.crop = crop; p.progress = progress; p.water = water ?? 70; p.pest = false; p.fertilized = false;
}

function base(world, day, weather) {
  const state = world.reset(SEED);
  state.day = day;
  state.weather = weather || 'sunny';
  state.time = 30;
  state.gardener.x = 640;
  state.gardener.y = 640;
  return state;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show. Any other name stages the cover scene.
 */
export function stageShot(name, world) {
  if (name === 'water') {
    const state = base(world, 3, 'sunny');
    state.time = 18;
    // Spring morning, beds thirsty: moisture bars low, gardener watering.
    const crops = ['lettuce', 'carrot', 'tomato', 'sunflower', 'pumpkin', 'lettuce'];
    for (let i = 0; i < 12; i += 1) plant(world, i, crops[i % crops.length], [0, 0.4, 0.7][i % 3], 12 + (i % 4) * 6);
    state.gardener.x = 560; state.gardener.y = 300; state.gardener.watering = 0.5;
    state.droplets = [];
    for (let i = 0; i < 8; i += 1) state.droplets.push({ x: 520 + i * 12, y: 250 + (i % 3) * 14, vy: 90, ttl: 0.7 });
    state.seeds = { lettuce: 5, carrot: 3, tomato: 2, sunflower: 2, pumpkin: 1 };
    state.harvest = { lettuce: 1, carrot: 0, tomato: 0, sunflower: 0, pumpkin: 0 };
    state.coins = 24; state.earned = 8;
    state.message = 'Dry beds stall growth — water before dusk.';
    return { screen: SCREEN_PLAY, best: world.score() };
  }
  if (name === 'harvest') {
    const state = base(world, 11, 'sunny');
    state.time = 42;
    // Autumn: pumpkins and tomatoes ripe, basket full, order about to fill.
    for (let i = 0; i < 6; i += 1) plant(world, i, 'pumpkin', 1, 60);
    for (let i = 6; i < 12; i += 1) plant(world, i, 'tomato', 1, 55);
    for (let i = 12; i < 18; i += 1) plant(world, i, 'carrot', 0.7, 60);
    for (let i = 18; i < 24; i += 1) plant(world, i, 'lettuce', 0.4, 65);
    state.gardener.x = 700; state.gardener.y = 300; state.gardener.swing = 0.2;
    state.seeds = { lettuce: 4, carrot: 3, tomato: 2, sunflower: 2, pumpkin: 1 };
    state.harvest = { lettuce: 3, carrot: 4, tomato: 5, sunflower: 2, pumpkin: 3 };
    state.harvested = 17; state.planted = 22; state.watered = 31;
    state.coins = 86; state.earned = 96;
    state.order = { crop: 'tomato', qty: 3, reward: 36 }; state.orderDone = false;
    state.message = 'Ripe pumpkins! Pick them, fill the order, sell the rest.';
    return { screen: SCREEN_PLAY, best: world.score() };
  }
  if (name === 'winter') {
    const state = base(world, 14, 'cloudy');
    state.time = 24;
    // Winter: snow on the beds, carrots (the winter favourite) growing, calendar on Winter.
    for (let i = 0; i < 8; i += 1) plant(world, i, 'carrot', [0.4, 0.7, 1][i % 3], 55);
    for (let i = 12; i < 16; i += 1) plant(world, i, 'lettuce', 0.7, 50);
    state.gardener.x = 480; state.gardener.y = 340; state.gardener.watering = 0.4;
    state.seeds = { lettuce: 2, carrot: 5, tomato: 1, sunflower: 1, pumpkin: 0 };
    state.harvest = { lettuce: 2, carrot: 3, tomato: 1, sunflower: 1, pumpkin: 2 };
    state.harvested = 24; state.planted = 30; state.watered = 44;
    state.coins = 118; state.earned = 128;
    state.message = 'Winter loves carrots (+50%) — snow only slows the gardener, never the garden.';
    return { screen: SCREEN_PLAY, best: world.score() };
  }
  // Cover: Summer day 6, every stage on the beds at once, can in hand.
  const state = base(world, 6, 'sunny');
  state.time = 26;
  const plan = [
    ['lettuce', 0], ['carrot', 0.4], ['tomato', 0.7], ['sunflower', 1], ['pumpkin', 0.4], ['lettuce', 0.7],
    ['tomato', 1], ['pumpkin', 0.7], ['carrot', 1], ['lettuce', 0.4], ['sunflower', 0.7], ['tomato', 0.4],
    ['carrot', 0], ['lettuce', 1], ['pumpkin', 1], ['sunflower', 0.4], ['tomato', 0.7], ['carrot', 0.7],
    ['sunflower', 0], ['pumpkin', 0.4], ['lettuce', 0.7], ['tomato', 1], ['carrot', 0.4], ['sunflower', 1],
  ];
  for (let i = 0; i < 24; i += 1) plant(world, i, plan[i][0], plan[i][1], 55 + (i % 5) * 8);
  state.plots[7].pest = true;
  state.gardener.x = 620; state.gardener.y = 320; state.gardener.watering = 0.5;
  state.droplets = [];
  for (let i = 0; i < 8; i += 1) state.droplets.push({ x: 600 + i * 12, y: 270 + (i % 3) * 14, vy: 90, ttl: 0.7 });
  state.seeds = { lettuce: 6, carrot: 4, tomato: 3, sunflower: 3, pumpkin: 2 };
  state.harvest = { lettuce: 2, carrot: 3, tomato: 2, sunflower: 1, pumpkin: 1 };
  state.harvested = 9; state.planted = 14; state.watered = 19;
  state.coins = 48; state.earned = 42;
  state.order = { crop: 'tomato', qty: 3, reward: 36 }; state.orderDone = false;
  state.message = 'Summer loves tomatoes (+50%) — water, pick the ripe ones, fill the order!';
  return { screen: SCREEN_PLAY, best: world.score() };
}
