// Verdant Seasons — the game's rules and state, with no drawing and no
// browser in it: beds, crops, water and soil, seasons and weather, pests,
// the market order, coins and the 16-day year. step() advances one fixed
// step and returns what happened as bit flags, so the caller can react
// without the world knowing about screens or sound. Nothing here allocates
// after createWorld returns, except the small floater/toast lists it reuses.
import {
  BEDS, CROP_ORDER, CROPS, DAYS_PER_SEASON, DAY_SECONDS, GARDENER,
  GOAL_COINS, SEASONS, START_COINS, TOOLS, WEATHERS, YEAR_DAYS,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_DAY = 8;
export const EVENT_OVER = 16;
export const EVENT_ERROR = 32;
export const EVENT_SELL = 64;

function plotAt(state, x, y) {
  for (let i = 0; i < state.plots.length; i += 1) {
    const p = state.plots[i];
    if (x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h) return p;
  }
  return null;
}

function seasonOf(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

function seasonPrice(crop, day) {
  const s = SEASONS[seasonOf(day)];
  return s.bonus === crop.id ? Math.round(crop.price * 1.5) : crop.price;
}

function pickWeather(random) {
  const r = random();
  if (r < 0.2) return 'rain';
  if (r < 0.45) return 'cloudy';
  if (r < 0.58) return 'heat';
  return 'sunny';
}

export function createWorld(random) {
  const plots = [];
  for (let row = 0; row < BEDS.rows; row += 1) {
    for (let col = 0; col < BEDS.cols; col += 1) {
      plots.push({
        index: plots.length, row, col,
        x: BEDS.x + col * (BEDS.plotW + BEDS.gapX),
        y: BEDS.y + row * (BEDS.plotH + BEDS.gapY),
        w: BEDS.plotW, h: BEDS.plotH,
        crop: null, progress: 0, water: 45, pest: false,
        fertilized: false, dryDays: 0, justWatered: 0,
      });
    }
  }

  const state = {
    day: 1, time: 0, weather: 'sunny',
    coins: START_COINS, earned: 0, harvested: 0, planted: 0, watered: 0,
    seeds: { lettuce: 6, carrot: 4, tomato: 3, sunflower: 3, pumpkin: 2 },
    harvest: { lettuce: 0, carrot: 0, tomato: 0, sunflower: 0, pumpkin: 0 },
    compost: 2, tool: TOOLS.seed, selectedCrop: 'lettuce',
    gardener: { x: 640, y: 660, facing: 1, watering: 0, swing: 0 },
    hover: null, plots, order: null, orderDone: false,
    floaters: [], toasts: [], droplets: [],
    message: '', gameOver: false, overReason: '', won: false,
  };

  function toast(text, color) {
    state.toasts.push({ text, color: color || '#f4f1e6', ttl: 3.2 });
    if (state.toasts.length > 3) state.toasts.shift();
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, color, ttl: 1.6 });
  }

  function newOrder() {
    const cropId = CROP_ORDER[Math.floor(random() * CROP_ORDER.length)];
    const qty = 2 + Math.floor(random() * 3);
    state.order = { crop: cropId, qty, reward: seasonPrice(CROPS[cropId], state.day) * qty + 6 };
    state.orderDone = false;
  }

  function startDay() {
    state.time = 0;
    state.weather = pickWeather(random);
    if (state.weather === 'rain') {
      for (const p of plots) p.water = 100;
      toast('🌧️ Rain! Every bed is watered.', '#7ec8f7');
    }
    newOrder();
    // Aphids move in on a random planted bed some mornings.
    if (random() < 0.35) {
      const planted = plots.filter((p) => p.crop && !p.pest);
      if (planted.length > 0) {
        const p = planted[Math.floor(random() * planted.length)];
        p.pest = true;
        toast(`🐛 Aphids on the ${CROPS[p.crop].name}! Click with the hand tool.`, '#ffb347');
      }
    }
  }

  function reset(seed) {
    for (const p of plots) {
      p.crop = null; p.progress = 0; p.water = 45; p.pest = false;
      p.fertilized = false; p.dryDays = 0; p.justWatered = 0;
    }
    state.day = 1; state.time = 0; state.weather = 'sunny';
    state.coins = START_COINS; state.earned = 0; state.harvested = 0;
    state.planted = 0; state.watered = 0;
    state.seeds = { lettuce: 6, carrot: 4, tomato: 3, sunflower: 3, pumpkin: 2 };
    state.harvest = { lettuce: 0, carrot: 0, tomato: 0, sunflower: 0, pumpkin: 0 };
    state.compost = 2; state.tool = TOOLS.seed; state.selectedCrop = 'lettuce';
    state.gardener = { x: 640, y: 660, facing: 1, watering: 0, swing: 0 };
    state.hover = null; state.floaters = []; state.toasts = []; state.droplets = [];
    state.message = ''; state.gameOver = false; state.overReason = ''; state.won = false;
    startDay();
    return state;
  }

  function stageOf(plot) {
    if (!plot.crop) return -1;
    if (plot.progress >= 1) return 3;
    return Math.min(2, Math.floor(plot.progress * 3));
  }

  function mature(plot) {
    return plot.crop !== null && plot.progress >= 1;
  }

  function useToolAt(x, y) {
    const plot = plotAt(state, x, y);
    if (!plot) { state.message = 'Click a garden bed to work it.'; return EVENT_ERROR; }
    const g = state.gardener;
    g.facing = x >= g.x ? 1 : -1;
    const cx = plot.x + plot.w / 2;
    const cy = plot.y + plot.h / 2;

    if (state.tool === TOOLS.seed) {
      const crop = CROPS[state.selectedCrop];
      if (plot.crop) { state.message = 'That bed is already planted.'; return EVENT_ERROR; }
      if (state.seeds[crop.id] <= 0) {
        state.message = `${crop.name} seeds are out — buy more in the shop (B sells, shop below).`;
        return EVENT_ERROR;
      }
      state.seeds[crop.id] -= 1;
      plot.crop = crop.id; plot.progress = 0; plot.pest = false; plot.fertilized = false;
      state.planted += 1; g.swing = 0.25;
      floater(cx, plot.y + 8, `${crop.emoji} ${crop.name} sown`, '#cfe8a8');
      state.message = `${crop.name} sown — water it so it grows.`;
      return EVENT_PLANT;
    }
    if (state.tool === TOOLS.water) {
      if (!plot.crop) { state.message = 'Nothing planted here to water.'; return EVENT_ERROR; }
      plot.water = 100; plot.justWatered = 1.2; plot.dryDays = 0;
      state.watered += 1; g.watering = 0.5;
      for (let i = 0; i < 7; i += 1) {
        state.droplets.push({ x: cx - 30 + random() * 60, y: plot.y + 6, vy: 90 + random() * 60, ttl: 0.7 });
      }
      floater(cx, plot.y + 8, '💧 Watered', '#7ec8f7');
      state.message = 'Watered — growth tonight needs damp soil.';
      return EVENT_WATER;
    }
    if (state.tool === TOOLS.harvest) {
      if (plot.pest) {
        plot.pest = false; g.swing = 0.25;
        floater(cx, plot.y + 8, '🐛 Aphids cleared!', '#ffc93c');
        state.message = 'Aphids cleared — that crop can grow again.';
        return EVENT_HARVEST;
      }
      if (!mature(plot)) {
        state.message = plot.crop ? 'Not ripe yet — wait for tonight’s growth.' : 'Nothing to pick here.';
        return EVENT_ERROR;
      }
      const crop = CROPS[plot.crop];
      state.harvest[crop.id] += 1; state.harvested += 1;
      floater(cx, plot.y + 8, `+1 ${crop.emoji} ${crop.name}`, '#ffd166');
      plot.crop = null; plot.progress = 0; plot.water = 45; plot.fertilized = false;
      g.swing = 0.25;
      state.message = `${crop.name} harvested! Sell it (B) or fill today’s order.`;
      return EVENT_HARVEST;
    }
    if (state.tool === TOOLS.compost) {
      if (!plot.crop) { state.message = 'Compost goes on a planted bed.'; return EVENT_ERROR; }
      if (state.compost <= 0) { state.message = 'Out of compost — harvests earn compost.'; return EVENT_ERROR; }
      if (plot.fertilized) { state.message = 'Already fed with compost.'; return EVENT_ERROR; }
      state.compost -= 1; plot.fertilized = true; plot.progress = Math.min(1, plot.progress + 0.25);
      floater(cx, plot.y + 8, '🌱 +growth', '#a8e063');
      state.message = 'Compost fed — a quarter of a day’s growth at once.';
      return EVENT_PLANT;
    }
    // hoe: clear a withered or unwanted crop
    if (!plot.crop && !plot.pest) { state.message = 'That bed is already clear.'; return EVENT_ERROR; }
    plot.crop = null; plot.progress = 0; plot.pest = false; plot.fertilized = false; plot.water = 45;
    g.swing = 0.25;
    state.message = 'Bed cleared and ready for seed.';
    return EVENT_HARVEST;
  }

  function buySeed(cropId) {
    const crop = CROPS[cropId];
    if (state.coins < crop.seedCost) {
      state.message = `Not enough coins for ${crop.name} seeds (${crop.seedCost}c).`;
      return false;
    }
    state.coins -= crop.seedCost;
    state.seeds[cropId] += 1;
    state.message = `Bought 1 ${crop.name} seed for ${crop.seedCost}c.`;
    return true;
  }

  function sellAll() {
    let total = 0;
    let count = 0;
    for (const id of CROP_ORDER) {
      const n = state.harvest[id];
      if (n > 0) {
        total += n * seasonPrice(CROPS[id], state.day);
        count += n;
        state.harvest[id] = 0;
      }
    }
    if (count === 0) { state.message = 'Harvest basket is empty — pick ripe crops first.'; return 0; }
    state.coins += total; state.earned += total;
    state.compost += Math.floor(count / 3);
    toast(`💰 Sold ${count} crops for ${total} coins${Math.floor(count / 3) ? ` (+${Math.floor(count / 3)} compost)` : ''}!`, '#ffd166');
    state.message = `Sold ${count} crops for ${total} coins.`;
    return total;
  }

  function fillOrder() {
    const o = state.order;
    if (!o || state.orderDone) return false;
    if (state.harvest[o.crop] < o.qty) {
      state.message = `Order needs ${o.qty} ${CROPS[o.crop].name} — you have ${state.harvest[o.crop]}.`;
      return false;
    }
    state.harvest[o.crop] -= o.qty;
    state.coins += o.reward; state.earned += o.reward;
    state.orderDone = true;
    toast(`📦 Order filled! +${o.reward} coins`, '#ffd166');
    state.message = `Order filled — ${o.reward} coins earned!`;
    return true;
  }

  function endDay() {
    // Overnight growth: damp soil grows, dry soil stalls, two dry days wither.
    for (const p of plots) {
      if (!p.crop) continue;
      if (p.pest) { p.progress = Math.max(0, p.progress - 0.1); continue; }
      if (p.water >= 25) {
        const crop = CROPS[p.crop];
        let gain = 1 / crop.days;
        if (SEASONS[seasonOf(state.day)].bonus === p.crop) gain *= 1.5;
        if (p.fertilized) gain *= 1.25;
        p.progress = Math.min(1, p.progress + gain);
        p.dryDays = 0;
      } else {
        p.dryDays += 1;
        if (p.dryDays >= 2) {
          p.crop = null; p.progress = 0; p.pest = false; p.fertilized = false;
          toast('🥀 A crop withered from thirst!', '#e5534b');
        }
      }
      p.water = Math.max(0, p.water - 30);
      p.fertilized = false;
    }
    state.day += 1;
    if (state.day > YEAR_DAYS) {
      state.gameOver = true;
      state.won = state.earned >= GOAL_COINS;
      state.overReason = state.won
        ? `Year complete — ${state.earned} coins earned, past the ${GOAL_COINS}-coin goal!`
        : `Year complete — ${state.earned} coins earned (goal ${GOAL_COINS}). Plant season favourites next year!`;
      return EVENT_OVER;
    }
    startDay();
    return EVENT_DAY;
  }

  function step(dt, move, actions, click) {
    if (state.gameOver) return 0;
    let events = 0;
    state.time += dt;
    const g = state.gardener;
    if (g.watering > 0) g.watering = Math.max(0, g.watering - dt);
    if (g.swing > 0) g.swing = Math.max(0, g.swing - dt);
    const len = Math.hypot(move.x, move.y);
    if (len > 0) {
      g.x += (move.x / len) * GARDENER.speed * dt;
      g.y += (move.y / len) * GARDENER.speed * dt;
      g.facing = move.x !== 0 ? Math.sign(move.x) : g.facing;
    }
    g.x = Math.max(BEDS.x - 40, Math.min(BEDS.x + BEDS.cols * (BEDS.plotW + BEDS.gapX) + 40, g.x));
    g.y = Math.max(BEDS.y - 30, Math.min(668, g.y));
    // Droplets fall and fade.
    for (const d of state.droplets) { d.y += d.vy * dt; d.ttl -= dt; }
    state.droplets = state.droplets.filter((d) => d.ttl > 0);
    for (const f of state.floaters) { f.y -= 24 * dt; f.ttl -= dt; }
    state.floaters = state.floaters.filter((f) => f.ttl > 0);
    for (const t of state.toasts) t.ttl -= dt;
    state.toasts = state.toasts.filter((t) => t.ttl > 0);
    for (const p of plots) if (p.justWatered > 0) p.justWatered = Math.max(0, p.justWatered - dt);
    // Day dries the soil out, faster in a heatwave (sunny: a full bed lasts about a day).
    const dryRate = WEATHERS[state.weather].dry * 1.2 * dt;
    for (const p of plots) p.water = Math.max(0, p.water - dryRate);

    if (click) {
      state.hover = plotAt(state, click.x, click.y);
      events |= useToolAt(click.x, click.y);
    } else if (actions & 1) { // use tool on the nearest plot to the gardener (keyboard Space)
      let best = null; let bestD = Infinity;
      for (const p of plots) {
        const d = Math.hypot(p.x + p.w / 2 - g.x, p.y + p.h / 2 - g.y);
        if (d < bestD) { bestD = d; best = p; }
      }
      if (best && bestD < 130) events |= useToolAt(best.x + best.w / 2, best.y + best.h / 2);
      else state.message = 'Walk up to a bed first (WASD / arrows / mouse).';
    }
    if (actions & 2) { // end day
      events |= endDay();
    }
    return events;
  }

  function score() {
    let harvestValue = 0;
    for (const id of CROP_ORDER) harvestValue += state.harvest[id] * seasonPrice(CROPS[id], state.day);
    return state.earned + harvestValue + state.coins - START_COINS + state.harvested * 2;
  }

  reset();
  return {
    state, reset, step, useToolAt, buySeed, sellAll, fillOrder, endDay,
    stageOf, mature, seasonOf, seasonPrice, plotAt,
    daylight() { return 1 - Math.min(1, state.time / DAY_SECONDS) * 0.35; },
    score,
  };
}
