// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between five screens: title, chart (play), docked at the relay, paused, and the run's end.
//
// ?seed=N fixes the reach. ?shot=start|play|log|end stages that scene instead of running the loop,
// paints it twice and sets window.__shotReady for a screenshot.
import { PALETTE, STEP, STORAGE_KEY, VIEW } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createWorld, EVENT_END, EVENT_HULL, EVENT_STORM, EVENT_SURVEY } from './world.js';
import { createRenderer, SCREEN_END, SCREEN_PLAY, SCREEN_RELAY, SCREEN_TITLE } from './render.js';
import { drawEnd, drawPause, drawRelay, drawTitle } from './overlays.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const fixedSeed = Number.isInteger(seedParam) ? seedParam : null;

const canvas = document.getElementById('game');
const status = document.getElementById('status');

const input = createInput(canvas);
const audio = createAudio();
const world = createWorld();
const renderer = createRenderer(canvas);
const { ctx } = renderer;

world.reset(fixedSeed ?? Math.floor(Math.random() * 4294967296));

let screen = SCREEN_TITLE;
let paused = false;
let time = 0;
let aim = { x: VIEW.width / 2, y: VIEW.height / 2 };
let best = readBest();
let showControls = true;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(STORAGE_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best run then lasts this visit only.
  }
}

function announce(value) {
  if (status) status.textContent = value;
}

function aimPoint() {
  const cam = renderer.cameraOf(world.state);
  return {
    x: cam.x + (input.mouse.x - VIEW.width / 2),
    y: cam.y + (input.mouse.y - VIEW.height / 2),
  };
}

function startRun(seed) {
  world.reset(seed >>> 0);
  world.start();
  screen = SCREEN_PLAY;
  paused = false;
  aim = { x: world.state.ship.x, y: world.state.ship.y - 120 };
  announce(`Day 1. Fuel ${world.state.fuel}. Hull ${world.state.hull}. Fourteen sites to survey, and the storm closing in.`);
}

function newReach() {
  startRun(Math.floor(Math.random() * 4294967296));
}

function finishRun() {
  screen = SCREEN_END;
  if (world.state.lumen > best) {
    best = world.state.lumen;
    saveBest(best);
  }
  announce(`Run over: ${world.state.lumen} lumen banked, ${world.state.surveyed} of ${world.state.total} sites surveyed in ${world.state.day} days. Press R to chart a new reach.`);
}

function handlePlayKeys() {
  const state = world.state;
  if (input.takePressed('KeyD') && state.dockPrompt) {
    const events = world.dock();
    if (events & EVENT_END) {
      finishRun();
    } else if (state.phase === 'relay') {
      screen = SCREEN_RELAY;
      audio.blip(520);
      announce(`Docked at the Kestrel Relay. ${state.lumen} lumen banked.`);
    }
    return;
  }
  if (input.takePressed('KeyQ')) {
    world.dropBeacon();
    audio.blip(880);
  }
}

function handleRelayKeys() {
  const state = world.state;
  if (input.takePressed('Digit1') || input.takePressed('Numpad1')) {
    if (world.buyFuel() === 0) audio.blip(440);
    else audio.blip(220);
    announce(`Fuel ${Math.ceil(state.fuel)}. Lumen ${state.lumen}.`);
  }
  if (input.takePressed('Digit2') || input.takePressed('Numpad2')) {
    if (world.buyHull() === 0) audio.blip(440);
    else audio.blip(220);
    announce(`Hull ${Math.ceil(state.hull)}. Lumen ${state.lumen}.`);
  }
  if (input.takePressed('Escape') || input.takePressed('KeyD')) {
    world.undock();
    screen = SCREEN_PLAY;
    audio.blip(620);
    announce('Undocked. The reach is still out there.');
  }
}

function update(dt) {
  const state = world.state;

  if (screen === SCREEN_TITLE) {
    if (input.takePressed('KeyH')) showControls = !showControls;
    if (input.takePressed('Enter') || input.takePressed('Space')) {
      startRun(fixedSeed ?? Math.floor(Math.random() * 4294967296));
    }
    return;
  }

  if (screen === SCREEN_PLAY) {
    if (paused) return;
    handlePlayKeys();
    if (screen !== SCREEN_PLAY) return;

    const aimWorld = aimPoint();
    aim = aimWorld;
    const thrust = input.thrust();
    const events = world.step(dt, {
      x: thrust.x,
      y: thrust.y,
      boost: input.isHeld('Space'),
      brake: input.anyHeld('ShiftLeft', 'ShiftRight'),
      survey: input.isHeld('KeyE') || input.mouse.down,
      dock: false,
      aimX: aimWorld.x,
      aimY: aimWorld.y,
    });

    if (events & EVENT_SURVEY) audio.ping();
    if (events & EVENT_HULL) audio.alarm();
    if (events & EVENT_STORM) audio.thunder();
    if (events & EVENT_END || state.phase === 'end') {
      finishRun();
      return;
    }
    if (state.phase === 'relay') {
      screen = SCREEN_RELAY;
      audio.blip(520);
    }

    const level = Math.hypot(thrust.x, thrust.y) * (input.isHeld('Space') ? 1.7 : 1);
    audio.thrust(screen === SCREEN_PLAY && !paused ? level : 0);
    return;
  }

  if (screen === SCREEN_RELAY) {
    handleRelayKeys();
    return;
  }

  if (screen === SCREEN_END) {
    audio.thrust(0);
    if (input.takePressed('KeyR')) newReach();
  }
}

function draw() {
  const state = world.state;
  if (screen === SCREEN_TITLE) {
    renderer.drawTitleBackdrop(state, time);
    drawTitle(ctx, state, time, showControls);
    return;
  }
  if (screen === SCREEN_PLAY) {
    if (paused) {
      renderer.drawChartBehind(state, aim, time);
      drawPause(ctx, state, time);
    } else {
      renderer.drawChart(state, aim, time);
    }
    return;
  }
  if (screen === SCREEN_RELAY) {
    renderer.drawChartBehind(state, aim, time);
    drawRelay(ctx, state, time);
    return;
  }
  renderer.drawChartBehind(state, aim, time);
  drawEnd(ctx, state, time);
}

function handleGlobalKeys() {
  if (input.takePressed('KeyM')) {
    const muted = audio.toggleMute();
    announce(muted ? 'Sound muted.' : 'Sound on.');
  }
  if (screen === SCREEN_PLAY && input.takePressed('KeyP')) {
    paused = !paused;
    audio.thrust(0);
    announce(paused ? 'Paused. Press P to resume.' : 'Resumed.');
  }
  if (paused && input.takePressed('Escape')) {
    paused = false;
    announce('Resumed.');
  }
}

// ?debug=1 gives a console handle on the run, for play-testing in a browser; the game never uses it.
if (params.get('debug') === '1') window.__debug = { world, screen: () => screen, startRun, newReach };

window.addEventListener('keydown', () => audio.unlock(), { once: false });
window.addEventListener('pointerdown', () => audio.unlock(), { once: false });

if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  aim = staged.aim;
  time = staged.time ?? 8;
  // The stage's own readout, for the screenshot harness and a quick check that a scene staged.
  window.__shotInfo = () => ({ screen, state: world.state });
  let painted = 0;
  function paint() {
    draw();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else {
      window.__shotReady = true;
      announce(`Screenshot scene: ${shotName ?? 'start'}.`);
    }
  }
  requestAnimationFrame(paint);
} else {
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const frameTime = Math.min(MAX_FRAME, Math.max(0, (now - last) / 1000));
    last = now;
    time += frameTime;
    accumulator += frameTime;
    handleGlobalKeys();
    let steps = 0;
    while (accumulator >= STEP && steps < 8) {
      update(STEP);
      accumulator -= STEP;
      steps += 1;
    }
    if (steps === 8) accumulator = 0;
    draw();
    input.endFrame();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  announce('DEEP FIELD. Press Enter to begin the survey. H shows the controls on the title card.');
}

// A whisper of a HUD colour on the page itself, so the canvas edge and the document agree.
document.body.style.background = PALETTE.space;
