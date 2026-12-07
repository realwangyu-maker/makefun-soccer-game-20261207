// Game state and rules: ball and player physics, team AI (pressing, passing,
// goalkeeping), stamina, goals, the match clock and full time. Fixed 1/60 s steps,
// seeded RNG only: the same seed and inputs always give the same match.
import {
  BALL_FRICTION,
  BALL_RADIUS,
  BALL_WALL_BOUNCE,
  GOAL_CELEBRATION,
  GRAVITY,
  LOW_STAMINA,
  MATCH_SECONDS,
  PASS_POWER,
  PITCH,
  PLAYER_ACCEL,
  PLAYER_RADIUS,
  PLAYER_SPEED,
  PLAYER_SPRINT,
  SHOT_POWER,
  STAMINA_DRAIN,
  STAMINA_MAX,
  STAMINA_REGEN,
  STEP,
  TACKLE_TIME,
  TEAMS,
} from './config.js';

export const EVENT_NONE = 0;
export const EVENT_GOAL = 1;
export const EVENT_FULLTIME = 2;
export const EVENT_KICK = 4;
export const EVENT_PASS = 8;

const TRAIL_LENGTH = 10;

/** Formation spots for a team: goalkeeper, two defenders, two forwards. */
function formationSpots(team) {
  const cy = PITCH.y + PITCH.height / 2;
  const left = team === 0;
  const x = (offset) => (left ? PITCH.x + offset : PITCH.x + PITCH.width - offset);
  return [
    { x: x(48), y: cy },
    { x: x(235), y: cy - 140 },
    { x: x(235), y: cy + 140 },
    { x: x(430), y: cy - 95 },
    { x: x(430), y: cy + 95 },
  ];
}

function makePlayer(team, index, spot) {
  return {
    team,
    index,
    role: index === 0 ? 'GK' : index <= 2 ? 'DF' : 'FW',
    number: index + 1,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    fx: team === 0 ? 1 : -1,
    fy: 0,
    stamina: STAMINA_MAX,
    tackleTimer: 0,
    receiveGrace: 0,
    homeX: spot.x,
    homeY: spot.y,
  };
}

/** Create a fresh world bound to a seeded random function. */
export function createWorld(random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    const spots = formationSpots(team);
    for (let index = 0; index < 5; index += 1) players.push(makePlayer(team, index, spots[index]));
  }
  const state = {
    players,
    ball: { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2, vx: 0, vy: 0, z: 0, vz: 0, owner: null, trail: [] },
    score: [0, 0],
    clock: 0,
    phase: 'play',
    goalTimer: 0,
    goalTeam: -1,
    crowd: 0,
    controlled: 3,
    possession: 0,
    kickoffTeam: 0,
    lastKicker: null,
    lastKickClock: -10,
  };

  function goalCentreY() {
    return PITCH.y + PITCH.height / 2;
  }

  function goalX(team) {
    // The goal the team attacks: home attacks the right end.
    return team === 0 ? PITCH.x + PITCH.width : PITCH.x;
  }

  function resetKickoff(team) {
    for (const player of players) {
      player.x = player.homeX;
      player.y = player.homeY;
      player.vx = 0;
      player.vy = 0;
      player.stamina = STAMINA_MAX;
      player.tackleTimer = 0;
      player.receiveGrace = 0;
    }
    const kicker = players[team * 5 + 3];
    state.ball.x = PITCH.x + PITCH.width / 2;
    state.ball.y = goalCentreY();
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.z = 0;
    state.ball.vz = 0;
    state.ball.owner = kicker;
    state.ball.trail = [];
    state.possession = team;
    state.kickoffTeam = team;
    state.controlled = team === 0 ? 3 : nearestToBall(0);
    state.phase = 'play';
  }

  function reset() {
    state.score = [0, 0];
    state.clock = 0;
    state.goalTimer = 0;
    state.goalTeam = -1;
    state.crowd = 0;
    resetKickoff(0);
  }

  function nearestToBall(team) {
    let best = -1;
    let bestDist = Infinity;
    for (const player of players) {
      if (player.team !== team) continue;
      const d = Math.hypot(player.x - state.ball.x, player.y - state.ball.y);
      if (d < bestDist) {
        bestDist = d;
        best = player.team * 5 + player.index;
      }
    }
    return best;
  }

  function nearestTeammate(player) {
    let best = null;
    let bestDist = Infinity;
    for (const mate of players) {
      if (mate.team !== player.team || mate === player) continue;
      const d = Math.hypot(mate.x - player.x, mate.y - player.y);
      if (d < bestDist) {
        bestDist = d;
        best = mate;
      }
    }
    return best;
  }

  /** The most open forward teammate: ahead of the carrier, far from opponents. */
  function bestPassTarget(player) {
    let best = null;
    let bestScore = -Infinity;
    const dir = player.team === 0 ? 1 : -1;
    for (const mate of players) {
      if (mate.team !== player.team || mate === player) continue;
      let nearestOpp = Infinity;
      for (const opp of players) {
        if (opp.team === player.team) continue;
        nearestOpp = Math.min(nearestOpp, Math.hypot(opp.x - mate.x, opp.y - mate.y));
      }
      const forward = (mate.x - player.x) * dir;
      const score = nearestOpp + forward * 0.6;
      if (score > bestScore) {
        bestScore = score;
        best = mate;
      }
    }
    return best;
  }

  function shoot(player) {
    const gx = goalX(player.team);
    const gy = goalCentreY() + (random() - 0.5) * (PITCH.goalMouth - 40);
    const dx = gx - player.x;
    const dy = gy - player.y;
    const len = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / len) * SHOT_POWER;
    state.ball.vy = (dy / len) * SHOT_POWER;
    state.ball.vz = 170 + random() * 130;
    state.ball.owner = null;
    state.ball.trail = [];
    state.lastKicker = player;
    state.lastKickClock = state.clock;
    player.receiveGrace = 0;
    return EVENT_KICK;
  }

  function passTo(player, targetX, targetY, targetPlayer) {
    const dx = targetX - player.x;
    const dy = targetY - player.y;
    const len = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / len) * PASS_POWER;
    state.ball.vy = (dy / len) * PASS_POWER;
    state.ball.vz = 45;
    state.ball.owner = null;
    state.ball.trail = [];
    state.lastKicker = player;
    state.lastKickClock = state.clock;
    if (targetPlayer) {
      targetPlayer.receiveGrace = 0.4;
      if (targetPlayer.team === 0) state.controlled = targetPlayer.team * 5 + targetPlayer.index;
    }
    return EVENT_PASS;
  }

  function passToNearest(player) {
    const mate = bestPassTarget(player);
    if (!mate) return EVENT_NONE;
    return passTo(player, mate.x + mate.vx * 0.2, mate.y + mate.vy * 0.2, mate);
  }

  function scoreGoal(team) {
    state.score[team] += 1;
    state.goalTeam = team;
    state.phase = 'goal';
    state.goalTimer = GOAL_CELEBRATION;
    state.crowd = 1;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.vz = 0;
    return EVENT_GOAL;
  }

  function movePlayer(player, tx, ty, dt, sprint) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const dist = Math.hypot(dx, dy);
    let maxSpeed = sprint && player.stamina > 0 ? PLAYER_SPRINT : PLAYER_SPEED;
    if (player.stamina < LOW_STAMINA) maxSpeed *= 0.78;
    if (dist > 6) {
      const ax = (dx / dist) * PLAYER_ACCEL;
      const ay = (dy / dist) * PLAYER_ACCEL;
      player.vx += ax * dt;
      player.vy += ay * dt;
      player.fx = dx / dist;
      player.fy = dy / dist;
    } else {
      player.vx *= 0.8;
      player.vy *= 0.8;
    }
    const speed = Math.hypot(player.vx, player.vy);
    if (speed > maxSpeed) {
      player.vx = (player.vx / speed) * maxSpeed;
      player.vy = (player.vy / speed) * maxSpeed;
    }
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = Math.max(PITCH.x + PLAYER_RADIUS, Math.min(PITCH.x + PITCH.width - PLAYER_RADIUS, player.x));
    player.y = Math.max(PITCH.y + PLAYER_RADIUS, Math.min(PITCH.y + PITCH.height - PLAYER_RADIUS, player.y));
    if (sprint && dist > 6) player.stamina = Math.max(0, player.stamina - STAMINA_DRAIN * dt);
    else player.stamina = Math.min(STAMINA_MAX, player.stamina + STAMINA_REGEN * dt);
  }

  /** Where a player should stand when their team does not have the ball. */
  function defensiveSpot(player) {
    const shift = (state.ball.x - (PITCH.x + PITCH.width / 2)) * 0.25;
    const shiftY = (state.ball.y - goalCentreY()) * 0.2;
    return { x: player.homeX + shift, y: player.homeY + shiftY };
  }

  /** AI for one outfield player or goalkeeper; returns an event bitmask. */
  function aiPlayer(player, dt) {
    const ball = state.ball;
    const ownGoalX = goalX(1 - player.team);
    const attackX = goalX(player.team);
    const hasBall = ball.owner === player;
    const teamHasBall = ball.owner !== null && ball.owner.team === player.team;

    if (player.role === 'GK') {
      const justKicked = state.lastKicker === player && state.clock - state.lastKickClock < 0.8;
      const ballThreat = player.team === 0 ? ball.x < PITCH.x + PITCH.width * 0.45 : ball.x > PITCH.x + PITCH.width * 0.55;
      if (!justKicked && ball.owner === null && Math.hypot(ball.x - player.x, ball.y - player.y) < 110) {
        movePlayer(player, ball.x, ball.y, dt, true);
        return EVENT_NONE;
      }
      if (ballThreat || (ball.owner !== null && ball.owner.team !== player.team)) {
        // Position on the line between the ball and the centre of our goal.
        const t = 0.12;
        const gx = ownGoalX + (player.team === 0 ? 42 : -42);
        const tx = gx + (ball.x - gx) * t;
        const ty = goalCentreY() + (ball.y - goalCentreY()) * t;
        movePlayer(player, tx, ty, dt, false);
      } else {
        movePlayer(player, player.homeX, player.homeY, dt, false);
      }
      if (hasBall) return passToNearest(player);
      return EVENT_NONE;
    }

    if (hasBall) {
      const distGoal = Math.hypot(attackX - player.x, goalCentreY() - player.y);
      let nearestOpp = Infinity;
      for (const opp of players) {
        if (opp.team === player.team) continue;
        nearestOpp = Math.min(nearestOpp, Math.hypot(opp.x - player.x, opp.y - player.y));
      }
      if ((distGoal < 340 && nearestOpp > 30) || distGoal < 200) return shoot(player);
      if (nearestOpp < 50) return passToNearest(player);
      // Dribble toward goal, weaving a little.
      const weave = Math.sin(state.clock * 2 + player.index) * 60;
      movePlayer(player, attackX, goalCentreY() + weave * 0.4, dt, distGoal > 300);
      return EVENT_NONE;
    }

    if (teamHasBall) {
      // Support run: push up the pitch, spread wide.
      const dir = player.team === 0 ? 1 : -1;
      const spot = defensiveSpot(player);
      movePlayer(player, spot.x + dir * 160, spot.y + (player.index % 2 === 0 ? -60 : 60), dt, false);
      return EVENT_NONE;
    }

    if (ball.owner === null) {
      // Chase the loose ball if we are the closest of our team.
      if (nearestToBall(player.team) === player.team * 5 + player.index) {
        movePlayer(player, ball.x, ball.y, dt, true);
      } else {
        const spot = defensiveSpot(player);
        movePlayer(player, spot.x, spot.y, dt, false);
      }
      return EVENT_NONE;
    }

    // Opponent has the ball: the nearest presses, the second cuts the lane to goal.
    const carrier = ball.owner;
    const d = Math.hypot(player.x - carrier.x, player.y - carrier.y);
    const pressers = [...players]
      .filter((p) => p.team === player.team && p.role !== 'GK')
      .sort((a, b) => Math.hypot(a.x - carrier.x, a.y - carrier.y) - Math.hypot(b.x - carrier.x, b.y - carrier.y))
      .slice(0, 2);
    if (pressers[0] === player) {
      movePlayer(player, carrier.x, carrier.y, dt, d > 150);
    } else if (pressers[1] === player) {
      const gx = goalX(1 - player.team);
      movePlayer(player, (carrier.x + gx) / 2, (carrier.y + goalCentreY()) / 2, dt, false);
    } else {
      const spot = defensiveSpot(player);
      movePlayer(player, spot.x, spot.y, dt, false);
    }
    return EVENT_NONE;
  }

  function stepBall(dt) {
    const ball = state.ball;
    if (ball.owner !== null) {
      const owner = ball.owner;
      ball.x = owner.x + owner.fx * (PLAYER_RADIUS + BALL_RADIUS - 2);
      ball.y = owner.y + owner.fy * (PLAYER_RADIUS + BALL_RADIUS - 2);
      ball.z = 0;
      ball.vx = 0;
      ball.vy = 0;
      return EVENT_NONE;
    }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.vz -= GRAVITY * dt;
    ball.z += ball.vz * dt;
    if (ball.z < 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 70 ? -ball.vz * 0.45 : 0;
    }
    ball.vx *= BALL_FRICTION;
    ball.vy *= BALL_FRICTION;
    if (Math.abs(ball.vx) < 4) ball.vx = 0;
    if (Math.abs(ball.vy) < 4) ball.vy = 0;

    const top = PITCH.y + BALL_RADIUS;
    const bottom = PITCH.y + PITCH.height - BALL_RADIUS;
    const goalTop = goalCentreY() - PITCH.goalMouth / 2;
    const goalBottom = goalCentreY() + PITCH.goalMouth / 2;
    if (ball.y < top) {
      ball.y = top;
      ball.vy = Math.abs(ball.vy) * BALL_WALL_BOUNCE;
    } else if (ball.y > bottom) {
      ball.y = bottom;
      ball.vy = -Math.abs(ball.vy) * BALL_WALL_BOUNCE;
    }

    // Goal line: inside the mouth the ball goes in; outside it, it bounces.
    const leftLine = PITCH.x + BALL_RADIUS;
    const rightLine = PITCH.x + PITCH.width - BALL_RADIUS;
    if (ball.x < leftLine) {
      if (ball.y > goalTop && ball.y < goalBottom && ball.z < 60) {
        ball.x = PITCH.x - PITCH.goalDepth;
        return scoreGoal(1);
      }
      ball.x = leftLine;
      ball.vx = Math.abs(ball.vx) * BALL_WALL_BOUNCE;
    } else if (ball.x > rightLine) {
      if (ball.y > goalTop && ball.y < goalBottom && ball.z < 60) {
        ball.x = PITCH.x + PITCH.width + PITCH.goalDepth;
        return scoreGoal(0);
      }
      ball.x = rightLine;
      ball.vx = -Math.abs(ball.vx) * BALL_WALL_BOUNCE;
    }
    return EVENT_NONE;
  }

  function tryPickups() {
    const ball = state.ball;
    if (ball.owner !== null) return;
    let best = null;
    let bestDist = Infinity;
    for (const player of players) {
      if (player === state.lastKicker && state.clock - state.lastKickClock < 0.8) continue;
      const reach = player.role === 'GK' ? 22 : PLAYER_RADIUS + BALL_RADIUS + 4;
      const speed = Math.hypot(ball.vx, ball.vy);
      const speedOk = player.role === 'GK' ? speed < 650 : speed < 430;
      if (ball.z > 60 || !speedOk) continue;
      const d = Math.hypot(player.x - ball.x, player.y - ball.y);
      if (d < reach && d < bestDist) {
        bestDist = d;
        best = player;
      }
    }
    if (best) {
      ball.owner = best;
      ball.vx = 0;
      ball.vy = 0;
      ball.vz = 0;
      ball.z = 0;
      state.possession = best.team;
      if (best.team === 0) state.controlled = best.team * 5 + best.index;
      best.receiveGrace = 0.5;
    }
  }

  function tryTackles(dt) {
    const ball = state.ball;
    if (ball.owner === null || ball.owner.receiveGrace > 0) return;
    const carrier = ball.owner;
    for (const opp of players) {
      if (opp.team === carrier.team) continue;
      const d = Math.hypot(opp.x - carrier.x, opp.y - carrier.y);
      if (d < PLAYER_RADIUS + 4) {
        opp.tackleTimer += dt;
        if (opp.tackleTimer >= TACKLE_TIME) {
          opp.tackleTimer = 0;
          ball.owner = null;
          const dx = carrier.x - opp.x;
          const dy = carrier.y - opp.y;
          const len = Math.hypot(dx, dy) || 1;
          ball.vx = (dx / len) * 260 + (random() - 0.5) * 140;
          ball.vy = (dy / len) * 260 + (random() - 0.5) * 140;
          ball.vz = 90;
          return;
        }
      } else {
        opp.tackleTimer = 0;
      }
    }
  }

  /**
   * Advance one fixed step. `control` is the human input for the controlled player
   * ({dx, dy, sprint, actions, clickX, clickY}) or null; when `autoPlay` is true the
   * controlled player is AI-driven too, for screenshots and demos.
   */
  function step(dt, control, autoPlay) {
    let events = EVENT_NONE;
    if (state.phase === 'goal') {
      state.goalTimer -= dt;
      state.crowd = Math.max(0, state.crowd - dt * 0.25);
      for (const player of players) {
        // Goal celebration: the scorers jog toward the corner, the rest hold.
        if (player.team === state.goalTeam) movePlayer(player, player.x + (player.team === 0 ? 60 : -60), player.y, dt, false);
      }
      if (state.goalTimer <= 0) resetKickoff(1 - state.goalTeam);
      return EVENT_NONE;
    }
    if (state.phase === 'fulltime') return EVENT_NONE;

    state.clock += dt;
    if (state.clock >= MATCH_SECONDS - 1e-6) {
      state.clock = MATCH_SECONDS;
      state.phase = 'fulltime';
      return EVENT_FULLTIME;
    }
    state.crowd = Math.max(0, state.crowd - dt * 0.2);

    const controlled = players[state.controlled];
    for (const player of players) {
      if (player.receiveGrace > 0) player.receiveGrace -= dt;
      if (!autoPlay && player === controlled && state.ball.owner === player) {
        // Human with the ball: move, shoot, pass or click.
        const move = control ?? { dx: 0, dy: 0, sprint: false, actions: 0 };
        const tx = player.x + move.dx * 60;
        const ty = player.y + move.dy * 60;
        movePlayer(player, tx, ty, dt, move.sprint);
        if (move.actions & 1) events |= shoot(player);
        else if (move.actions & 2) events |= passToNearest(player);
        else if (move.actions & 4) {
          const gx = goalX(player.team);
          const nearGoal = Math.hypot(gx - move.clickX, goalCentreY() - move.clickY) < 170;
          if (nearGoal) events |= shoot(player);
          else events |= passTo(player, move.clickX, move.clickY, null);
        }
      } else if (!autoPlay && player === controlled) {
        const move = control ?? { dx: 0, dy: 0, sprint: false, actions: 0 };
        const tx = player.x + move.dx * 60;
        const ty = player.y + move.dy * 60;
        movePlayer(player, tx, ty, dt, move.sprint);
      } else {
        events |= aiPlayer(player, dt);
      }
    }

    events |= stepBall(dt);
    tryPickups();
    tryTackles(dt);

    // Ball trail, for the renderer's speed read.
    const ball = state.ball;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > 200 && ball.owner === null) {
      ball.trail.unshift({ x: ball.x, y: ball.y });
      if (ball.trail.length > TRAIL_LENGTH) ball.trail.pop();
    } else if (ball.trail.length > 0) {
      ball.trail.pop();
    }
    return events;
  }

  reset();
  return {
    state,
    reset,
    resetKickoff,
    step,
    goalCentreY,
    goalX,
    nearestToBall,
    shoot,
    passToNearest,
    teamName: (team) => TEAMS[team].name,
  };
}

export { STEP };
