// Screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, with both teams driven by the
// game's own AI (autoPlay), so the frame is what a real match looks like and the same
// seed always gives the same frame.
import { MATCH_SECONDS, STEP } from './config.js';
import { EVENT_FULLTIME, EVENT_GOAL } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_SECONDS = 18;
const GOAL_STEPS_AFTER = 24;

/** Step the world with both teams on AI until `stop` says so, or the limit is hit. */
function simulate(world, limitSeconds, stop) {
  const steps = Math.floor(limitSeconds / STEP);
  let events = 0;
  for (let index = 0; index < steps; index += 1) {
    events = world.step(STEP, null, true);
    if (stop && stop(events)) return events;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    world.reset();
    simulate(world, PLAY_SECONDS, null);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'goal') {
    // Play match after match (same seeded RNG stream) until a goal is scored, then
    // hold the celebration so the GOAL banner and the jumping crowd are in frame.
    for (let attempt = 0; attempt < 5; attempt += 1) {
      world.reset();
      const events = simulate(world, MATCH_SECONDS, (e) => (e & EVENT_GOAL) !== 0);
      if ((events & EVENT_GOAL) !== 0) {
        simulate(world, GOAL_STEPS_AFTER * STEP, null);
        return { screen: SCREEN_PLAY };
      }
      if ((events & EVENT_FULLTIME) === 0) break;
    }
    // No goal in five matches: fall back to a mid-match frame.
    world.reset();
    simulate(world, PLAY_SECONDS, null);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    world.reset();
    // Goal celebrations pause the clock, so allow well past 2:00 of steps.
    simulate(world, MATCH_SECONDS + 40, (e) => (e & EVENT_FULLTIME) !== 0);
    return { screen: SCREEN_OVER };
  }
  world.reset();
  return { screen: SCREEN_TITLE };
}
