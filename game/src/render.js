// Canvas drawing: pitch, goals, stands and crowd, players, ball, scoreboard,
// clock, banners and screens. Pure drawing: it never changes the world.
import {
  BALL_RADIUS,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  MATCH_SECONDS,
  PITCH,
  PLAYER_RADIUS,
  SCOREBOARD_HEIGHT,
  TEAMS,
} from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** Crowd dots around the stands, placed once from a seeded layout. */
function makeCrowd(random) {
  const dots = [];
  const rows = 3;
  for (let row = 0; row < rows; row += 1) {
    const yTop = 14 + row * 16;
    const yBottom = CANVAS_HEIGHT - 8 - row * 16;
    for (let x = 40; x < CANVAS_WIDTH - 30; x += 18) {
      dots.push({ x: x + random() * 8, y: yTop + random() * 6, phase: random() * Math.PI * 2, color: random() });
      dots.push({ x: x + random() * 8, y: yBottom + random() * 6, phase: random() * Math.PI * 2, color: random() });
    }
  }
  for (let row = 0; row < rows; row += 1) {
    const xLeft = 14 + row * 14;
    const xRight = CANVAS_WIDTH - 14 - row * 14;
    for (let y = PITCH.y + 20; y < PITCH.y + PITCH.height - 10; y += 18) {
      dots.push({ x: xLeft + random() * 6, y: y + random() * 6, phase: random() * Math.PI * 2, color: random() });
      dots.push({ x: xRight + random() * 6, y: y + random() * 6, phase: random() * Math.PI * 2, color: random() });
    }
  }
  return dots;
}

const CROWD_COLORS = ['#f8fafc', '#fbbf24', '#f87171', '#60a5fa', '#a78bfa', '#34d399'];

export function createRenderer(canvas, random) {
  const ctx = canvas.getContext('2d');
  const crowd = makeCrowd(random);

  function formatClock(seconds) {
    const total = Math.floor(seconds);
    const minutes = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function drawCrowd(state, time) {
    for (const dot of crowd) {
      const jump = state.crowd > 0 ? Math.abs(Math.sin(time * 9 + dot.phase)) * 12 * state.crowd : 0;
      ctx.fillStyle = CROWD_COLORS[Math.floor(dot.color * CROWD_COLORS.length)];
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - jump, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    // Grass with mowing stripes.
    ctx.fillStyle = '#15803d';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    for (let i = 0; i < 10; i += 1) {
      if (i % 2 === 0) {
        ctx.fillStyle = '#16a34a';
        ctx.fillRect(PITCH.x + (i * PITCH.width) / 10, PITCH.y, PITCH.width / 10, PITCH.height);
      }
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y);
    ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 80, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes, six-yard boxes and penalty spots, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), PITCH.y + 130, 150, PITCH.height - 260);
      ctx.strokeRect(Math.min(x0, x0 + dir * 60), PITCH.y + 240, 60, PITCH.height - 480);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x0 + dir * 105, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      ctx.beginPath();
      ctx.arc(x0, PITCH.y, 22, side === 0 ? 0 : Math.PI / 2, side === 0 ? Math.PI / 2 : Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x0, PITCH.y + PITCH.height, 22, side === 0 ? -Math.PI / 2 : Math.PI, side === 0 ? 0 : Math.PI * 1.5);
      ctx.stroke();
    }
    // Goals: white posts and net behind each goal line.
    for (const side of [0, 1]) {
      const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? -1 : 1;
      const top = PITCH.y + PITCH.height / 2 - PITCH.goalMouth / 2;
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(Math.min(gx, gx + dir * PITCH.goalDepth), top, PITCH.goalDepth, PITCH.goalMouth);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.strokeRect(Math.min(gx, gx + dir * PITCH.goalDepth), top, PITCH.goalDepth, PITCH.goalMouth);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(gx, top, 5, 0, Math.PI * 2);
      ctx.arc(gx, top + PITCH.goalMouth, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayer(player, isControlled, time) {
    const team = TEAMS[player.team];
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(player.x + 2, player.y + PLAYER_RADIUS - 2, PLAYER_RADIUS, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Kit: circle with dark trim and number.
    ctx.fillStyle = team.color;
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y + 0.5);
    // Goalkeeper wears a distinct sash.
    if (player.role === 'GK') {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER_RADIUS - 4, -0.6, 0.9);
      ctx.stroke();
    }
    // Controlled player: ring, direction tick and stamina bar.
    if (isControlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER_RADIUS + 5, 0, Math.PI * 2);
      ctx.stroke();
      const barWidth = 34;
      const barX = player.x - barWidth / 2;
      const barY = player.y + PLAYER_RADIUS + 8;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(barX - 1, barY - 1, barWidth + 2, 7);
      ctx.fillStyle = player.stamina < 25 ? '#f87171' : '#4ade80';
      ctx.fillRect(barX, barY, barWidth * (player.stamina / 100), 5);
    }
  }

  function drawBall(state) {
    const ball = state.ball;
    // Trail so the ball reads at speed.
    for (let i = 0; i < ball.trail.length; i += 1) {
      const point = ball.trail[i];
      const alpha = 0.35 * (1 - i / ball.trail.length);
      ctx.fillStyle = `rgba(255,255,255,${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(point.x, point.y - ball.z * 0.4, BALL_RADIUS * (1 - i / (ball.trail.length * 1.4)), 0, Math.PI * 2);
      ctx.fill();
    }
    // Shadow shrinks as the ball lifts; the ball rises above it.
    const lift = ball.z;
    const shadowScale = Math.max(0.4, 1 - lift / 320);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + BALL_RADIUS - 2, BALL_RADIUS * shadowScale + 2, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    const drawY = ball.y - lift;
    const scale = 1 + lift / 500;
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ball.x, drawY, BALL_RADIUS * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ball.x, drawY, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScoreboard(state) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, CANVAS_WIDTH, SCOREBOARD_HEIGHT);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, SCOREBOARD_HEIGHT - 4, CANVAS_WIDTH, 4);
    ctx.textBaseline = 'middle';
    // Home team block.
    ctx.fillStyle = TEAMS[0].color;
    ctx.fillRect(24, 12, 14, 40);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(TEAMS[0].name, 48, 33);
    // Away team block.
    ctx.fillStyle = TEAMS[1].color;
    ctx.fillRect(CANVAS_WIDTH - 330, 12, 14, 40);
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'right';
    ctx.fillText(TEAMS[1].name, CANVAS_WIDTH - 348, 33);
    // Score and clock in the middle.
    ctx.textAlign = 'center';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`${state.score[0]}  -  ${state.score[1]}`, CANVAS_WIDTH / 2, 26);
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillStyle = '#fbbf24';
    const clockText = state.phase === 'fulltime' ? 'FULL TIME' : formatClock(state.clock);
    ctx.fillText(clockText, CANVAS_WIDTH / 2, 50);
    // Match length note.
    ctx.textAlign = 'right';
    ctx.font = '14px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`2:00 match`, CANVAS_WIDTH - 24, 33);
  }

  function drawGoalBanner(state) {
    if (state.phase !== 'goal') return;
    const team = TEAMS[state.goalTeam];
    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = '#0f172a';
    const w = 520;
    const h = 92;
    ctx.fillRect(CANVAS_WIDTH / 2 - w / 2, 220, w, h);
    ctx.strokeStyle = team.color;
    ctx.lineWidth = 4;
    ctx.strokeRect(CANVAS_WIDTH / 2 - w / 2, 220, w, h);
    ctx.restore();
    ctx.fillStyle = team.color;
    ctx.font = 'bold 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GOAL!', CANVAS_WIDTH / 2, 258);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`${team.name} score`, CANVAS_WIDTH / 2, 296);
  }

  function drawTitleOverlay(state) {
    ctx.fillStyle = 'rgba(15,23,42,0.82)';
    ctx.fillRect(0, SCOREBOARD_HEIGHT, CANVAS_WIDTH, 118);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('NEON STRIKERS  vs  EMBER ROVERS', CANVAS_WIDTH / 2, SCOREBOARD_HEIGHT + 38);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('A 2-minute five-a-side match — first to the final whistle wins', CANVAS_WIDTH / 2, SCOREBOARD_HEIGHT + 82);
    // Controls card at the bottom of the pitch.
    ctx.fillStyle = 'rgba(15,23,42,0.85)';
    const w = 1080;
    const h = 64;
    ctx.fillRect(CANVAS_WIDTH / 2 - w / 2, CANVAS_HEIGHT - h - 18, w, h);
    ctx.strokeStyle = TEAMS[0].color;
    ctx.lineWidth = 2;
    ctx.strokeRect(CANVAS_WIDTH / 2 - w / 2, CANVAS_HEIGHT - h - 18, w, h);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Move: WASD / Arrows     Shoot: Space     Pass: X     Click: pass toward the click (shoot near the goal)', CANVAS_WIDTH / 2, CANVAS_HEIGHT - h - 18 + 24);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('Sprint: Shift (drains stamina)      Press Enter or click to kick off', CANVAS_WIDTH / 2, CANVAS_HEIGHT - h - 18 + 48);
  }

  function drawFullTime(state) {
    ctx.fillStyle = 'rgba(15,23,42,0.78)';
    ctx.fillRect(0, SCOREBOARD_HEIGHT, CANVAS_WIDTH, CANVAS_HEIGHT - SCOREBOARD_HEIGHT);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 58px system-ui, sans-serif';
    ctx.fillText('FULL TIME', CANVAS_WIDTH / 2, 300);
    const winner =
      state.score[0] === state.score[1]
        ? 'It ends all square'
        : `${TEAMS[state.score[0] > state.score[1] ? 0 : 1].name} win it`;
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.fillText(`${state.score[0]} - ${state.score[1]}  ·  ${winner}`, CANVAS_WIDTH / 2, 372);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Press Enter or click to play again', CANVAS_WIDTH / 2, 428);
  }

  function drawHint() {
    ctx.fillStyle = 'rgba(15,23,42,0.7)';
    ctx.fillRect(24, CANVAS_HEIGHT - 34, 560, 24);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '14px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('WASD move · Space shoot · X pass · Click pass · Shift sprint · P pause', 32, CANVAS_HEIGHT - 22);
  }

  function draw(state, screen, time) {
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    drawPitch();
    drawCrowd(state, time);
    for (const player of state.players) {
      drawPlayer(player, screen === SCREEN_PLAY && player.team * 5 + player.index === state.controlled, time);
    }
    drawBall(state);
    drawScoreboard(state);
    drawGoalBanner(state);
    if (screen === SCREEN_TITLE) drawTitleOverlay(state);
    else if (screen === SCREEN_OVER) drawFullTime(state);
    else if (screen === SCREEN_PLAY) drawHint();
  }

  return { draw, formatClock };
}
