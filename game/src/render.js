// The painter: sky, beds, crops at every stage, the gardener with a
// watering can in hand, and the HUD — seed and harvest inventories and the
// season calendar are always on screen, so every screenshot shows them.
// The game is drawn in a fixed 1280x720 logical space, scaled to the canvas.
import {
  BEDS, CROP_ORDER, CROPS, DAYS_PER_SEASON, DAY_SECONDS, FIELD, FONT,
  GOAL_COINS, PALETTE, SEASONS, TOOLS, YEAR_DAYS,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

// ---- layout shared by drawing and click handling ----
export const LAYOUT = {
  tools: [
    { tool: TOOLS.seed, label: '🌱 Seeds', key: '1-5' },
    { tool: TOOLS.water, label: '💧 Water can', key: 'Q' },
    { tool: TOOLS.harvest, label: '✋ Hand / pick', key: 'H' },
    { tool: TOOLS.compost, label: '🌱 Compost', key: 'C' },
    { tool: TOOLS.hoe, label: '⛏️ Hoe / clear', key: 'X' },
  ],
  toolBox: { x: 8, y: 132, w: 170, h: 34, gap: 4 },
  seedBox: { x: 8, y: 366, w: 170, h: 38, gap: 4 },
  sellBtn: { x: 1114, y: 322, w: 150, h: 34 },
  orderBtn: { x: 1114, y: 452, w: 150, h: 34 },
};

function clamp(v, min, max) { return Math.min(max, Math.max(min, valueClamp(v, min, max))); }
function valueClamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align, weight) {
  ctx.fillStyle = color;
  ctx.font = `${weight || ''} ${size}px ${FONT}`.trim();
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

/** Which UI button a click lands on, or null: seed select/buy, sell, fill order. */
export function hitUI(x, y, state) {
  const s = LAYOUT.seedBox;
  for (let i = 0; i < CROP_ORDER.length; i += 1) {
    const by = s.y + i * (s.h + s.gap);
    if (x >= s.x && x < s.x + s.w && y >= by && y < by + s.h) {
      const crop = CROPS[CROP_ORDER[i]];
      if (x >= s.x + s.w - 34) return { buy: crop.id };
      return { seed: crop.id };
    }
  }
  const sell = LAYOUT.sellBtn;
  if (x >= sell.x && x < sell.x + sell.w && y >= sell.y && y < sell.y + sell.h) return { sell: true };
  const ord = LAYOUT.orderBtn;
  if (x >= ord.x && x < ord.x + ord.w && y >= ord.y && y < ord.y + ord.h) return { order: true };
  return null;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const w = canvas.clientWidth || FIELD.width;
    const h = canvas.clientHeight || FIELD.height;
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    return { w, h };
  }

  function seasonIndex(state) {
    return Math.min(SEASONS.length - 1, Math.floor((state.day - 1) / DAYS_PER_SEASON));
  }

  function drawCrop(plot, cx, baseY, stage) {
    const crop = CROPS[plot.crop];
    const sway = Math.sin(baseY * 0.05 + plot.index) * 1.5;
    if (stage === 0) {
      ctx.fillStyle = '#e8dcc8';
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath(); ctx.arc(cx + i * 22 + sway, baseY - 6, 3, 0, Math.PI * 2); ctx.fill();
      }
      return;
    }
    if (stage === 1) {
      ctx.strokeStyle = crop.leaf; ctx.lineWidth = 3; ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 22, baseY);
        ctx.quadraticCurveTo(cx + i * 22 - 5, baseY - 14, cx + i * 22 - 8 + sway, baseY - 20);
        ctx.moveTo(cx + i * 22, baseY);
        ctx.quadraticCurveTo(cx + i * 22 + 5, baseY - 14, cx + i * 22 + 8 + sway, baseY - 20);
        ctx.stroke();
      }
      return;
    }
    // Growing / mature: a row of three plants, fruit on the mature one.
    const size = stage === 3 ? 1 : 0.72;
    for (let i = -1; i <= 1; i += 1) {
      const px = cx + i * 26;
      const py = baseY;
      ctx.strokeStyle = crop.leaf; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + sway, py - 26 * size); ctx.stroke();
      ctx.fillStyle = crop.leaf;
      ctx.beginPath(); ctx.ellipse(px - 9 + sway, py - 16 * size, 9 * size, 5 * size, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(px + 9 + sway, py - 16 * size, 9 * size, 5 * size, 0.5, 0, Math.PI * 2); ctx.fill();
      if (stage === 3) {
        ctx.fillStyle = crop.fruit;
        if (crop.id === 'pumpkin') {
          ctx.beginPath(); ctx.ellipse(px + sway, py - 6, 16, 12, 0, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#7a3b00'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(px + sway, py - 16); ctx.lineTo(px + sway, py - 24); ctx.stroke();
        } else if (crop.id === 'sunflower') {
          ctx.beginPath(); ctx.arc(px + sway, py - 32 * size, 11, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#7a4a00';
          ctx.beginPath(); ctx.arc(px + sway, py - 32 * size, 5, 0, Math.PI * 2); ctx.fill();
        } else if (crop.id === 'lettuce') {
          ctx.beginPath(); ctx.arc(px + sway, py - 10, 13, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#c8f169';
          ctx.beginPath(); ctx.arc(px - 3 + sway, py - 12, 6, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.beginPath(); ctx.arc(px - 6 + sway, py - 22 * size, 6, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(px + 7 + sway, py - 18 * size, 6, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }

  function drawPlot(plot, state, hover) {
    const wet = plot.water / 100;
    const soil = plot.water > 25 ? PALETTE.soilWet : PALETTE.soilDry;
    ctx.fillStyle = hover === plot ? '#a8875e' : soil;
    roundRect(ctx, plot.x, plot.y, plot.w, plot.h, 10); ctx.fill();
    ctx.strokeStyle = PALETTE.soilEdge; ctx.lineWidth = 3;
    roundRect(ctx, plot.x, plot.y, plot.w, plot.h, 10); ctx.stroke();
    // Furrows.
    ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2;
    for (let i = 1; i <= 2; i += 1) {
      ctx.beginPath(); ctx.moveTo(plot.x + 8, plot.y + (plot.h / 3) * i); ctx.lineTo(plot.x + plot.w - 8, plot.y + (plot.h / 3) * i); ctx.stroke();
    }
    if (plot.crop) {
      const stage = plot.progress >= 1 ? 3 : Math.min(2, Math.floor(plot.progress * 3));
      drawCrop(plot, plot.x + plot.w / 2, plot.y + plot.h - 18, stage);
      if (plot.progress >= 1) {
        ctx.fillStyle = '#ffd166';
        ctx.font = `bold 13px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('✓ RIPE', plot.x + plot.w / 2, plot.y + 14);
      } else {
        const pct = Math.round(plot.progress * 100);
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = `11px ${FONT}`; ctx.textAlign = 'center';
        ctx.fillText(`${CROPS[plot.crop].emoji} ${pct}%`, plot.x + plot.w / 2, plot.y + 14);
      }
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.font = `12px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('empty bed', plot.x + plot.w / 2, plot.y + plot.h / 2);
    }
    if (plot.pest) {
      ctx.fillStyle = '#ff5d5d';
      ctx.beginPath(); ctx.arc(plot.x + plot.w - 16, plot.y + 16, 12, 0, Math.PI * 2); ctx.fill();
      text(ctx, '🐛', plot.x + plot.w - 16, plot.y + 17, 14, '#fff', 'center');
    }
    if (plot.fertilized) {
      text(ctx, '✦', plot.x + 16, plot.y + 16, 14, '#ffe66d', 'center');
    }
    // Moisture bar along the bottom of the bed.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(plot.x + 8, plot.y + plot.h - 8, plot.w - 16, 4);
    ctx.fillStyle = wet > 0.5 ? PALETTE.water : wet > 0.25 ? '#ffb347' : '#e5534b';
    ctx.fillRect(plot.x + 8, plot.y + plot.h - 8, (plot.w - 16) * wet, 4);
  }

  function drawGardener(state, anim) {
    const g = state.gardener;
    const bob = Math.sin(anim * 6) * 1.5;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(g.x, g.y + 22, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
    // Body: green overalls, straw hat.
    ctx.fillStyle = '#3f7d44';
    roundRect(ctx, g.x - 13, g.y - 6 + bob, 26, 30, 8); ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath(); ctx.arc(g.x, g.y - 14 + bob, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e8b64c';
    ctx.beginPath(); ctx.ellipse(g.x, g.y - 20 + bob, 17, 6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(g.x - 9, g.y - 32 + bob, 18, 10);
    // The watering can, always in hand — tilted while watering.
    const canX = g.x + 20 * g.facing;
    const canY = g.y + 2 + bob;
    const tilt = g.watering > 0 ? -0.7 * g.facing : -0.15 * g.facing;
    ctx.save();
    ctx.translate(canX, canY); ctx.rotate(tilt);
    ctx.fillStyle = '#4a90d9';
    roundRect(ctx, -12, -8, 24, 16, 4); ctx.fill();
    ctx.fillStyle = '#3570ad';
    ctx.fillRect(10 * g.facing - (g.facing < 0 ? 10 : 0), -4, 12, 5);
    ctx.strokeStyle = '#3570ad'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(-14, 0, 7, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
    ctx.restore();
    if (g.watering > 0) {
      ctx.fillStyle = 'rgba(120,200,255,0.9)';
      for (let i = 0; i < 6; i += 1) {
        const dx = (i * 7 + anim * 90) % 46;
        ctx.beginPath(); ctx.arc(canX + 22 * g.facing + dx * g.facing * 0.4, canY + 10 + dx * 0.7, 2.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Droplets the world spawned.
    ctx.fillStyle = 'rgba(120,200,255,0.85)';
    for (const d of state.droplets) {
      ctx.beginPath(); ctx.arc(d.x, d.y, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    // Floaters.
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.min(1, f.ttl);
      ctx.font = `bold 15px ${FONT}`;
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
      ctx.globalAlpha = 1;
    }
  }

  function drawTopBar(state, score) {
    const sIdx = seasonIndex(state);
    // Title.
    ctx.fillStyle = PALETTE.panel; roundRect(ctx, 8, 8, 170, 84, 10); ctx.fill();
    text(ctx, '🌻 VERDANT', 93, 30, 19, '#ffd166', 'center', 'bold');
    text(ctx, 'SEASONS', 93, 52, 19, PALETTE.text, 'center', 'bold');
    text(ctx, `Goal ${GOAL_COINS}c · earned ${state.earned}c`, 93, 76, 12, PALETTE.muted, 'center');
    // Season calendar: all four seasons, day dots, bonus.
    ctx.fillStyle = PALETTE.panel; roundRect(ctx, 186, 8, 760, 84, 10); ctx.fill();
    text(ctx, '📅 SEASON CALENDAR', 200, 26, 12, PALETTE.muted, 'left', 'bold');
    for (let i = 0; i < SEASONS.length; i += 1) {
      const s = SEASONS[i];
      const x = 196 + i * 188;
      const current = i === sIdx;
      ctx.fillStyle = current ? 'rgba(255,201,60,0.28)' : 'rgba(255,255,255,0.06)';
      roundRect(ctx, x, 36, 178, 48, 8); ctx.fill();
      if (current) { ctx.strokeStyle = '#ffc93c'; ctx.lineWidth = 2.5; roundRect(ctx, x, 36, 178, 48, 8); ctx.stroke(); }
      text(ctx, `${s.icon} ${s.name}${current ? ' ▶' : ''}`, x + 10, 52, 14, current ? '#ffe9a8' : PALETTE.text, 'left', 'bold');
      text(ctx, s.bonusText, x + 10, 72, 11, current ? '#ffd166' : PALETTE.muted, 'left');
      for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
        const done = i < sIdx || (i === sIdx && d < (state.day - 1) % DAYS_PER_SEASON);
        const isToday = i === sIdx && d === (state.day - 1) % DAYS_PER_SEASON;
        ctx.fillStyle = isToday ? '#ffc93c' : done ? '#7ed957' : 'rgba(255,255,255,0.25)';
        ctx.beginPath(); ctx.arc(x + 132 + d * 12, 52, isToday ? 6 : 4.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Day / weather / coins.
    ctx.fillStyle = PALETTE.panel; roundRect(ctx, 954, 8, 318, 84, 10); ctx.fill();
    const weather = state.weather === 'rain' ? '🌧️ Rainy' : state.weather === 'cloudy' ? '☁️ Cloudy' : state.weather === 'heat' ? '🥵 Heatwave' : '☀️ Sunny';
    text(ctx, `Day ${state.day} / ${YEAR_DAYS}  ·  ${weather}`, 1113, 30, 15, PALETTE.text, 'center', 'bold');
    text(ctx, `💰 ${state.coins} coins`, 1040, 62, 20, '#ffd166', 'center', 'bold');
    const dayFrac = Math.min(1, state.time / DAY_SECONDS);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(1170, 52, 88, 10);
    ctx.fillStyle = '#ffc93c';
    ctx.fillRect(1170, 52, 88 * dayFrac, 10);
    text(ctx, 'daylight', 1214, 76, 10, PALETTE.muted, 'center');
  }

  function drawLeftPanel(state) {
    ctx.fillStyle = PALETTE.panel; roundRect(ctx, 8, 100, 170, 224, 10); ctx.fill();
    text(ctx, '🧰 TOOLS', 20, 118, 13, PALETTE.muted, 'left', 'bold');
    const t = LAYOUT.toolBox;
    for (let i = 0; i < LAYOUT.tools.length; i += 1) {
      const item = LAYOUT.tools[i];
      const y = t.y + i * (t.h + t.gap);
      const active = state.tool === item.tool;
      ctx.fillStyle = active ? '#ffc93c' : 'rgba(255,255,255,0.08)';
      roundRect(ctx, t.x, y, t.w, t.h, 7); ctx.fill();
      text(ctx, item.label, t.x + 10, y + 17, 13, active ? '#22301f' : PALETTE.text, 'left', active ? 'bold' : '');
      text(ctx, item.key, t.x + t.w - 10, y + 17, 11, active ? '#22301f' : PALETTE.muted, 'right');
    }
    // Seeds: click a row to plant it, + to buy one more.
    ctx.fillStyle = PALETTE.panel; roundRect(ctx, 8, 332, 170, 288, 10); ctx.fill();
    text(ctx, '🌱 SEED POUCH', 20, 350, 13, PALETTE.muted, 'left', 'bold');
    const s = LAYOUT.seedBox;
    for (let i = 0; i < CROP_ORDER.length; i += 1) {
      const crop = CROPS[CROP_ORDER[i]];
      const y = s.y + i * (s.h + s.gap);
      const selected = state.selectedCrop === crop.id && state.tool === TOOLS.seed;
      ctx.fillStyle = selected ? 'rgba(255,201,60,0.25)' : 'rgba(255,255,255,0.06)';
      roundRect(ctx, s.x, y, s.w, s.h, 7); ctx.fill();
      if (selected) { ctx.strokeStyle = '#ffc93c'; ctx.lineWidth = 2; roundRect(ctx, s.x, y, s.w, s.h, 7); ctx.stroke(); }
      text(ctx, `${crop.emoji} ${crop.name}`, s.x + 8, y + 12, 13, PALETTE.text, 'left', 'bold');
      text(ctx, `x${state.seeds[crop.id]}  ·  ${crop.days}d  ·  ${crop.price}c`, s.x + 8, y + 27, 11, PALETTE.muted, 'left');
      const afford = state.coins >= crop.seedCost;
      ctx.fillStyle = afford ? '#7ed957' : 'rgba(255,255,255,0.2)';
      roundRect(ctx, s.x + s.w - 32, y + 7, 24, 24, 6); ctx.fill();
      text(ctx, '+', s.x + s.w - 20, y + 20, 16, '#22301f', 'center', 'bold');
      text(ctx, `${crop.seedCost}c`, s.x + s.w - 20, y + 33, 8, PALETTE.muted, 'center');
    }
    text(ctx, 'Click row = plant · + = buy', 93, 606, 11, PALETTE.muted, 'center');
  }

  function drawRightPanel(state, score) {
    ctx.fillStyle = PALETTE.panel; roundRect(ctx, 1106, 100, 166, 208, 10); ctx.fill();
    text(ctx, '🧺 HARVEST', 1118, 118, 13, PALETTE.muted, 'left', 'bold');
    let y = 140;
    for (const id of CROP_ORDER) {
      const crop = CROPS[id];
      text(ctx, `${crop.emoji} ${crop.name}`, 1118, y, 13, PALETTE.text, 'left');
      text(ctx, `x${state.harvest[id]}`, 1260, y, 13, '#ffd166', 'right', 'bold');
      y += 24;
    }
    text(ctx, `Compost x${state.compost}`, 1118, y + 6, 12, PALETTE.muted, 'left');
    const sell = LAYOUT.sellBtn;
    ctx.fillStyle = '#7ed957'; roundRect(ctx, sell.x, sell.y, sell.w, sell.h, 8); ctx.fill();
    text(ctx, '💰 SELL ALL  (B)', sell.x + sell.w / 2, sell.y + 18, 14, '#22301f', 'center', 'bold');
    // Market order.
    ctx.fillStyle = PALETTE.panel; roundRect(ctx, 1106, 366, 166, 128, 10); ctx.fill();
    text(ctx, '📦 MARKET ORDER', 1118, 384, 13, PALETTE.muted, 'left', 'bold');
    if (state.order) {
      const crop = CROPS[state.order.crop];
      text(ctx, `${crop.emoji} ${state.order.qty} × ${crop.name}`, 1118, 408, 14, PALETTE.text, 'left', 'bold');
      text(ctx, `Reward ${state.order.reward}c`, 1118, 430, 12, '#ffd166', 'left');
      const ord = LAYOUT.orderBtn;
      ctx.fillStyle = state.orderDone ? 'rgba(255,255,255,0.15)' : '#ffc93c';
      roundRect(ctx, ord.x, ord.y, ord.w, ord.h, 8); ctx.fill();
      text(ctx, state.orderDone ? '✓ FILLED' : 'FILL ORDER', ord.x + ord.w / 2, ord.y + 18, 13, '#22301f', 'center', 'bold');
    }
    ctx.fillStyle = PALETTE.panel; roundRect(ctx, 1106, 502, 166, 118, 10); ctx.fill();
    text(ctx, '🌦️ TODAY', 1118, 520, 13, PALETTE.muted, 'left', 'bold');
    const tip1 = state.weather === 'rain' ? 'Rain waters' : state.weather === 'heat' ? 'Heatwave: soil' : state.weather === 'cloudy' ? 'Cloudy: soil' : 'Sunny: water';
    const tip2 = state.weather === 'rain' ? 'all beds free.' : state.weather === 'heat' ? 'dries 2× fast!' : state.weather === 'cloudy' ? 'dries slowly.' : 'before dusk.';
    text(ctx, tip1, 1118, 542, 12, PALETTE.text, 'left');
    text(ctx, tip2, 1118, 560, 12, PALETTE.text, 'left');
    text(ctx, 'Dry beds stall', 1118, 580, 12, PALETTE.text, 'left');
    text(ctx, 'growth. 2 dry', 1118, 596, 12, PALETTE.text, 'left');
    text(ctx, 'days = withered.', 1118, 612, 12, PALETTE.text, 'left');
  }

  function drawBottomBar(state) {
    ctx.fillStyle = PALETTE.panel; roundRect(ctx, 8, 634, 1264, 78, 10); ctx.fill();
    text(ctx, state.message || 'Plant seeds, water them, harvest when ripe — press N to end the day.', 24, 660, 14, PALETTE.text, 'left');
    text(ctx, 'WASD / arrows move · mouse click works a bed · 1-5 seeds · Q water · H hand · C compost · X hoe · B sell · N end day · P pause', 24, 690, 12, PALETTE.muted, 'left');
    // Toasts above the bar.
    let ty = 622;
    for (let i = state.toasts.length - 1; i >= 0; i -= 1) {
      const toast = state.toasts[i];
      ctx.globalAlpha = Math.min(1, toast.ttl);
      ctx.fillStyle = 'rgba(20,32,22,0.9)';
      const w = ctx.measureText(toast.text).width + 24;
      roundRect(ctx, 640 - w / 2, ty - 26, w, 24, 12); ctx.fill();
      text(ctx, toast.text, 640, ty - 14, 13, toast.color, 'center');
      ctx.globalAlpha = 1;
      ty -= 30;
    }
  }

  function drawField(state, anim) {
    const sIdx = seasonIndex(state);
    const season = SEASONS[sIdx];
    const grad = ctx.createLinearGradient(0, 0, 0, 720);
    grad.addColorStop(0, season.sky);
    grad.addColorStop(1, season.sky2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sun / moon arc across the day.
    const frac = Math.min(1, state.time / DAY_SECONDS);
    const sunX = 220 + frac * 840;
    const sunY = 108 - Math.sin(frac * Math.PI) * 40;
    ctx.fillStyle = state.weather === 'rain' ? '#cfd8dc' : '#fff3b0';
    ctx.beginPath(); ctx.arc(sunX, sunY, 22, 0, Math.PI * 2); ctx.fill();
    // Grass.
    ctx.fillStyle = season.ground;
    ctx.fillRect(0, 100, FIELD.width, 620);
    // Fence along the top of the garden.
    ctx.fillStyle = '#7a5230';
    for (let x = 190; x < 1100; x += 46) ctx.fillRect(x, 102, 8, 14);
    ctx.fillRect(186, 104, 916, 5);
    for (const plot of state.plots) drawPlot(plot, state, state.hover);
    drawGardener(state, anim);
    // Winter snow.
    if (sIdx === 3) {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 60; i += 1) {
        const sx = ((i * 97 + anim * 30) % 1280);
        const sy = ((i * 53 + anim * 55) % 720);
        ctx.beginPath(); ctx.arc(sx, sy, 2, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Dusk darkens the field as the day runs out.
    const dusk = Math.max(0, frac - 0.75) * 1.6;
    if (dusk > 0) {
      ctx.fillStyle = `rgba(20, 24, 60, ${Math.min(0.35, dusk)})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
  }

  function overlay(title, lines, best, accent) {
    ctx.fillStyle = 'rgba(10, 18, 12, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.panelLight;
    roundRect(ctx, 340, 150, 600, 420, 16); ctx.fill();
    text(ctx, title, 640, 200, 34, '#22301f', 'center', 'bold');
    let y = 250;
    for (const line of lines) {
      text(ctx, line, 640, y, 16, '#3c4a38', 'center');
      y += 30;
    }
    if (best > 0) text(ctx, `Best score: ${best}`, 640, y + 10, 15, '#7a6a2f', 'center', 'bold');
    text(ctx, accent, 640, 520, 15, '#2f7d32', 'center', 'bold');
  }

  function draw(state, screen, best, daylight, score, anim) {
    const view = resize();
    ctx.setTransform(view.w / FIELD.width, 0, 0, view.h / FIELD.height, 0, 0);
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    if (screen === SCREEN_TITLE) {
      drawField(state, anim || 0);
      overlay('🌻 VERDANT SEASONS', [
        'A year in the garden: 4 seasons, 16 days.',
        'Sow seeds, water the beds, chase the season bonus,',
        'fill the market order — and don’t let a crop wither.',
        '',
        'Click a bed to work it · WASD / arrows to walk',
        '1-5 pick a seed · Q water · H pick · C compost · B sell · N end day',
      ], best, 'Press Space or click to start');
      return;
    }
    drawField(state, anim || 0);
    drawTopBar(state, score);
    drawLeftPanel(state);
    drawRightPanel(state, score);
    drawBottomBar(state);
    if (screen === SCREEN_PAUSED) {
      overlay('⏸ PAUSED', ['The garden waits for you.', ''], best, 'Press P or Space to keep gardening');
    } else if (screen === SCREEN_OVER) {
      overlay(state.won ? '🎉 A BOUNTIFUL YEAR!' : '🍂 THE YEAR IS DONE', [
        state.overReason,
        `Crops harvested: ${state.harvested} · beds planted: ${state.planted} · waterings: ${state.watered}`,
        `Coins earned: ${state.earned} · final score: ${score}`,
        '',
        'Season favourites pay +50% — plant them in their season.',
      ], best, 'Press Space or click to plant a new year');
    }
  }

  return { draw };
}
