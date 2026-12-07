// Constants for Neon Strikers vs Ember Rovers: pitch, teams, match length, physics.
// Every number the simulation uses lives here, so tuning never touches the rules.
export const STEP = 1 / 60;
export const MATCH_SECONDS = 120;
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 800;
export const SCOREBOARD_HEIGHT = 64;

export const PITCH = {
  x: 70,
  y: 96,
  width: 1140,
  height: 668,
  goalMouth: 150,
  goalDepth: 20,
};

export const TEAM_HOME = 0;
export const TEAM_AWAY = 1;

export const TEAMS = [
  { name: 'Neon Strikers', short: 'NEO', color: '#22d3ee', dark: '#0e7490', kit: '#a5f3fc' },
  { name: 'Ember Rovers', short: 'EMB', color: '#fb923c', dark: '#9a3412', kit: '#fed7aa' },
];

export const PLAYER_RADIUS = 13;
export const PLAYER_SPEED = 175;
export const PLAYER_SPRINT = 265;
export const PLAYER_ACCEL = 1400;
export const BALL_RADIUS = 8;
export const BALL_FRICTION = 0.985;
export const BALL_WALL_BOUNCE = 0.62;
export const SHOT_POWER = 560;
export const PASS_POWER = 390;
export const GRAVITY = 900;
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 32;
export const STAMINA_REGEN = 14;
export const LOW_STAMINA = 25;
export const GOAL_CELEBRATION = 2.5;
export const TACKLE_TIME = 0.8;
export const SEED_DEFAULT = 1;

/** Seeded RNG (mulberry32): the same seed always gives the same match. */
export function createRandom(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
