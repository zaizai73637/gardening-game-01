// Boot and the one loop: input is taken once per frame and handed to the
// step, the world advances in fixed 1/60 s steps (several in a slow frame,
// none in a fast one), and the renderer paints what is there. The game moves
// between four screens: title, play, paused and game over.
//
// ?seed=N fixes the world. ?shot=cover|water|harvest|winter (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, CROP_ORDER, DAY_SECONDS, STEP, TOOLS } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DAY, EVENT_ERROR, EVENT_HARVEST, EVENT_OVER, EVENT_PLANT, EVENT_SELL, EVENT_WATER } from './world.js';
import {
  ACTION_CONFIRM, ACTION_END_DAY, ACTION_PAUSE, ACTION_SELL_ALL,
  ACTION_TOOL_COMPOST, ACTION_TOOL_HARVEST, ACTION_TOOL_HOE, ACTION_TOOL_WATER,
  createInput,
} from './input.js';
import { createRenderer, hitUI, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
if (params.get('debug') !== null) window.__world = world;

// Tiny synthesized sounds, made on user gestures only; silence if audio is unavailable.
let audioCtx = null;
function blip(freq, dur) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.value = freq;
    osc.connect(gain); gain.connect(audioCtx.destination);
    gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    osc.start(); osc.stop(audioCtx.currentTime + dur);
  } catch { /* sound is decoration, never a blocker */ }
}

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* best lasts this visit only */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.daylight(), world.score(), 1.2);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let anim = 0;

  function announce(message) { status.textContent = message; }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Sow seeds, water the beds, harvest when ripe.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.score() > best) { best = world.score(); saveBest(best); }
    announce(`Year over. ${world.state.overReason} Best ${best}.`);
  }

  /** A click first hits the HUD (seed rows, buy, sell, order), else a bed. Returns the bed click, if any. */
  function handleClicks(clicks) {
    for (const c of clicks) {
      const ui = hitUI(c.x, c.y, world.state);
      if (!ui) return c;
      if (ui.seed) {
        world.state.selectedCrop = ui.seed;
        world.state.tool = TOOLS.seed;
        world.state.message = `Planting ${ui.seed} — click an empty bed.`;
        blip(520, 0.08);
      } else if (ui.buy) {
        if (world.buySeed(ui.buy)) blip(660, 0.08);
      } else if (ui.sell) {
        if (world.sellAll() > 0) blip(880, 0.12);
      } else if (ui.order) {
        if (world.fillOrder()) blip(880, 0.12);
      }
    }
    return null;
  }

  /** One fixed step. `actions`/`click` are this frame's input, applied once. */
  function step(actions, click) {
    if (screen !== SCREEN_PLAY) return;
    const events = world.step(STEP, input.axis(), actions, click);
    if (events & EVENT_PLANT) blip(520, 0.08);
    if (events & EVENT_WATER) blip(340, 0.1);
    if (events & EVENT_HARVEST) blip(700, 0.1);
    if (events & EVENT_SELL) blip(880, 0.12);
    if (events & EVENT_DAY) announce(`Day ${world.state.day}. ${world.state.weather === 'rain' ? 'Rain waters every bed.' : 'A new day in the garden.'}`);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_ERROR) announce(world.state.message);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    anim += dt;

    // Input is taken exactly once per frame, here.
    const raw = input.takeActions();
    const clicks = input.takeClicks();
    const seedKey = input.takeSeedKey();

    if (raw & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    } else if (raw & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (raw & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }

    if (screen === SCREEN_PLAY) {
      // Tool switches and seed picks apply once per frame, before the steps.
      if (seedKey >= 0) {
        world.state.selectedCrop = CROP_ORDER[seedKey];
        world.state.tool = TOOLS.seed;
        world.state.message = `Planting ${CROP_ORDER[seedKey]} — click an empty bed.`;
      }
      if (raw & ACTION_TOOL_WATER) world.state.tool = TOOLS.water;
      if (raw & ACTION_TOOL_HARVEST) world.state.tool = TOOLS.harvest;
      if (raw & ACTION_TOOL_COMPOST) world.state.tool = TOOLS.compost;
      if (raw & ACTION_TOOL_HOE) world.state.tool = TOOLS.hoe;
      if (raw & ACTION_SELL_ALL) world.sellAll();
      let worldActions = 0;
      if (raw & ACTION_CONFIRM) worldActions |= 1; // use tool on the nearest bed
      if (raw & ACTION_END_DAY) worldActions |= 2; // end the day
      const click = handleClicks(clicks);
      accumulator += dt;
      let first = true;
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step(first ? worldActions : 0, first ? click : null);
        first = false;
        accumulator -= STEP;
      }
      // Daylight runs out on its own: the day ends when the timer does.
      if (screen === SCREEN_PLAY && world.state.time >= DAY_SECONDS && !world.state.gameOver) {
        const events = world.endDay();
        if (events & EVENT_OVER) endGame();
        else announce(`Day ${world.state.day} begins.`);
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world.daylight(), world.score(), anim);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Verdant Seasons. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
