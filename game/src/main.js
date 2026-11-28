// Boot and the one loop. The world is built from ?seed= or a random seed, input is read each frame,
// the rules advance in fixed 1/60s steps, and the renderer paints the island and its HUD.
//
// ?shot=start|play|end|fall (with &seed=N) stages that scene through the real rules, paints it twice
// and sets window.__shotReady for the screenshot pass.
import { MODE_LOST, MODE_PLAY, MODE_TITLE, MODE_WON, STEP } from './config.js';
import { createGame } from './game.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedValue = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedValue) ? seedValue : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const game = createGame(seed);
const renderer = createRenderer(canvas);
// Handles for the browser console, for play-testing and for the screenshot pass: the same game
// object the loop runs, its seed, and the scene being staged.
window.__sink = game;
window.__seed = seed;
window.__shot = shotName;

/** A staged screenshot: one fixed scene, painted twice so fonts and gradients settle. */
function runShot() {
  window.__shotReady = false;
  const scene = stageShot(shotName, game);
  let painted = 0;
  const paint = () => {
    renderer.draw(game, scene.mouse, scene.t);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
}

function runGame() {
  const audio = createAudio();
  const input = createInput(canvas, audio);
  let accumulator = 0;
  let last = performance.now();
  let clock = 0;

  const restart = () => {
    game.reset();
    game.run.mode = MODE_PLAY;
    game.message('The island is fresh again — mind the tide.');
    input.takeClicks();
  };

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    clock += dt;
    accumulator += dt;

    const actions = input.takeActions();
    const mode = game.run.mode;
    const atRest = mode === MODE_TITLE || mode === MODE_WON || mode === MODE_LOST;
    if (actions.restart || (actions.confirm && atRest)) restart();

    const slot = input.takeSlot();
    const clicks = input.takeClicks();
    if (clicks.dig) game.digAt(clicks.dig.tx, clicks.dig.ty);
    if (clicks.place) game.placeAt(clicks.place.tx, clicks.place.ty);
    if (slot >= 0) game.run.slot = slot;

    const move = input.move();
    const controls = { left: move.left, right: move.right, jump: input.jump(), slot: -1 };
    while (accumulator >= STEP) {
      game.step(STEP, controls);
      accumulator -= STEP;
    }

    for (const kind of game.run.sounds.splice(0)) audio.play(kind);
    renderer.draw(game, input.mouse, clock);
  }

  document.addEventListener('visibilitychange', () => {
    // A hidden tab should not fast-forward the tide when it comes back.
    last = performance.now();
    accumulator = 0;
  });
  requestAnimationFrame(frame);
}

if (shotName) runShot();
else runGame();
