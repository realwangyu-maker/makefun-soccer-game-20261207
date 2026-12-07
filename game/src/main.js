// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between three screens: title, play and full time, plus pause.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { SEED_DEFAULT, STEP } from './config.js';
import { createRandom } from './config.js';
import { createWorld, EVENT_FULLTIME, EVENT_GOAL, EVENT_KICK, EVENT_PASS } from './world.js';
import { ACTION_CLICK, ACTION_CONFIRM, ACTION_PAUSE, ACTION_PASS, ACTION_SHOOT, createInput } from './input.js';
import { playGoal, playKick, playPass, playWhistle, unlockAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const world = createWorld(random);
const renderer = createRenderer(canvas, random);

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, world.state.clock);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let paused = false;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    unlockAudio();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    paused = false;
    playWhistle();
    announce('Playing. Neon Strikers kick off.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    playWhistle();
    const state = world.state;
    const result =
      state.score[0] === state.score[1]
        ? 'It ends all square.'
        : `${state.score[0] > state.score[1] ? 'Neon Strikers' : 'Ember Rovers'} win it.`;
    announce(`Full time. ${state.score[0]} - ${state.score[1]}. ${result}`);
  }

  function handleEvents(events) {
    if (events & EVENT_KICK) playKick();
    if (events & EVENT_PASS) playPass();
    if (events & EVENT_GOAL) {
      playGoal();
      const state = world.state;
      announce(`GOAL! ${state.goalTeam === 0 ? 'Neon Strikers' : 'Ember Rovers'} score. ${state.score[0]} - ${state.score[1]}.`);
    }
    if (events & EVENT_FULLTIME) endGame();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      paused = !paused;
      announce(paused ? 'Paused.' : 'Playing.');
    } else if (actions & ACTION_CLICK && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startGame();
    }
    return actions;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = handleActions();
    if (screen === SCREEN_PLAY && !paused) {
      while (accumulator >= STEP) {
        const direction = input.direction();
        const click = input.clickPoint();
        const control = {
          dx: direction.x,
          dy: direction.y,
          sprint: input.sprinting(),
          actions,
          clickX: click.x,
          clickY: click.y,
        };
        handleEvents(world.step(STEP, control, false));
        accumulator -= STEP;
        // Actions are one-shot: only the first step of this frame takes them.
        control.actions = 0;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, world.state.clock);
    if (paused && screen === SCREEN_PLAY) {
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = 'rgba(15,23,42,0.7)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 48px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PAUSED', canvas.width / 2, canvas.height / 2);
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText('Press P to resume', canvas.width / 2, canvas.height / 2 + 48);
    }
  }

  // Leaving the tab pauses a running game rather than letting the match run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      paused = true;
      announce('Paused.');
    }
  });

  announce('Neon Strikers vs Ember Rovers. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
