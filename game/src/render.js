// Street Strikers — render.js
// One job: draw everything — the pitch and its markings, the crowd, the
// goals, the players and the ball, the scoreboard, and every screen of the
// match. It reads the game state and never changes it.

import { PITCH } from './config.js';

export const VIEW = { width: 1280, height: 800, ox: 160, oy: 110 };

// A stable pseudo-random value for crowd dot `i` (no Math.random per frame,
// so the crowd does not shimmer).
function hash(i) {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function drawCrowd(ctx, celebrate) {
  // A ring of supporters around the pitch, jumping when a goal goes in.
  const cols = ['#f59e0b', '#ec4899', '#8b5cf6', '#14b8a6', '#f97316', '#e5e7eb', '#3b82f6'];
  for (let i = 0; i < 260; i++) {
    const side = i % 4;
    let x;
    let y;
    const t = hash(i);
    if (side === 0) { x = VIEW.ox - 26 - hash(i + 500) * 90; y = VIEW.oy + t * PITCH.height; }
    else if (side === 1) { x = VIEW.ox + PITCH.width + 26 + hash(i + 500) * 90; y = VIEW.oy + t * PITCH.height; }
    else if (side === 2) { x = VIEW.ox + t * PITCH.width; y = VIEW.oy - 24 - hash(i + 500) * 56; }
    else { x = VIEW.ox + t * PITCH.width; y = VIEW.oy + PITCH.height + 24 + hash(i + 500) * 56; }
    const jump = celebrate ? Math.abs(Math.sin(i * 1.7 + Date.now() / 130)) * 14 : 0;
    ctx.fillStyle = cols[i % cols.length];
    ctx.beginPath();
    ctx.arc(x, y - jump, 5, 0, Math.PI * 2);
    ctx.fill();
    // A head above the shoulders.
    ctx.fillStyle = '#fcd9b8';
    ctx.beginPath();
    ctx.arc(x, y - jump - 7, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Advertising boards between the crowd and the pitch.
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(VIEW.ox - 14, VIEW.oy - 16, PITCH.width + 28, 12);
  ctx.fillRect(VIEW.ox - 14, VIEW.oy + PITCH.height + 4, PITCH.width + 28, 12);
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★  STREET STRIKERS  •  MAKE THE BEST SOCCER GAME  ★', VIEW.ox + PITCH.width / 2, VIEW.oy - 10);
  ctx.fillText('AZURE FC  vs  CRIMSON FC', VIEW.ox + PITCH.width / 2, VIEW.oy + PITCH.height + 10);
}

function drawPitch(ctx) {
  const { ox, oy } = VIEW;
  // Mown stripes.
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8f3e';
    ctx.fillRect(ox + (i * PITCH.width) / 12, oy, PITCH.width / 12 + 1, PITCH.height);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(ox, oy, PITCH.width, PITCH.height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(ox + PITCH.width / 2, oy);
  ctx.lineTo(ox + PITCH.width / 2, oy + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(ox + PITCH.width / 2, oy + PITCH.height / 2, PITCH.centerRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ox + PITCH.width / 2, oy + PITCH.height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Boxes, six-yard boxes and penalty spots, both ends.
  for (const dir of [1, -1]) {
    const x0 = dir === 1 ? ox : ox + PITCH.width;
    const s = dir;
    ctx.strokeRect(x0, oy + PITCH.height / 2 - PITCH.boxHalfHeight, s * PITCH.boxDepth, PITCH.boxHalfHeight * 2);
    ctx.strokeRect(x0, oy + PITCH.height / 2 - PITCH.sixHalfHeight, s * PITCH.sixDepth, PITCH.sixHalfHeight * 2);
    ctx.beginPath();
    ctx.arc(x0 + s * (PITCH.boxDepth - 42), oy + PITCH.height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    const cx = dir === 1 ? ox : ox + PITCH.width;
    for (const cy of [oy, oy + PITCH.height]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const { ox, oy } = VIEW;
  for (const [gx, dir] of [[ox, -1], [ox + PITCH.width, 1]]) {
    const top = oy + PITCH.goalTop;
    const bottom = oy + PITCH.goalBottom;
    // Net: a white mesh box behind the line.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx + (dir === 1 ? 0 : -PITCH.goalDepth), top, PITCH.goalDepth, bottom - top);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let y = top + 10; y < bottom; y += 12) {
      ctx.beginPath();
      ctx.moveTo(gx + (dir === 1 ? 0 : -PITCH.goalDepth), y);
      ctx.lineTo(gx + (dir === 1 ? PITCH.goalDepth : 0), y);
      ctx.stroke();
    }
    for (let x = 0; x <= PITCH.goalDepth; x += 10) {
      ctx.beginPath();
      ctx.moveTo(gx + dir * x, top);
      ctx.lineTo(gx + dir * x, bottom);
      ctx.stroke();
    }
    // Frame: two posts and a crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx + dir * PITCH.goalDepth, top);
    ctx.lineTo(gx + dir * PITCH.goalDepth, bottom);
    ctx.lineTo(gx, bottom);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(gx, top, 5, 0, Math.PI * 2);
    ctx.arc(gx, bottom, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, isControlled, isCarrier, time) {
  const x = VIEW.ox + p.x;
  const y = VIEW.oy + p.y;
  // Controlled player: a pulsing white ring so the eye finds them at once.
  if (isControlled) {
    ctx.strokeStyle = `rgba(255,255,255,${0.65 + 0.35 * Math.sin(time * 6)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x + 3, y + 5, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Shirt, shorts and head.
  ctx.fillStyle = p.team.shirt;
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = p.team.shirtDark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = p.team.shorts;
  ctx.beginPath();
  ctx.arc(x, y + 4, 6, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#fcd9b8';
  ctx.beginPath();
  ctx.arc(x + p.faceX * 3, y - 4 + p.faceY * 3, 5, 0, Math.PI * 2);
  ctx.fill();
  // Number on the shirt.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), x, y + 1);
  // The carrier gets a small ball marker; stamina bar under the controlled one.
  if (isControlled) {
    const w = 34;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    roundRect(ctx, x - w / 2, y + 20, w, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = p.stamina > 25 ? '#4ade80' : '#f87171';
    roundRect(ctx, x - w / 2, y + 20, (w * p.stamina) / 100, 5, 2.5);
    ctx.fill();
  }
}

function drawBall(ctx, ball) {
  const x = VIEW.ox + ball.x;
  const y = VIEW.oy + ball.y;
  // Motion trail so the ball reads at speed.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 260) {
    for (let i = 0; i < ball.trail.length; i++) {
      const t = ball.trail[i];
      const alpha = (i / ball.trail.length) * 0.35;
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.beginPath();
      ctx.arc(VIEW.ox + t.x, VIEW.oy + t.y, 9 * (i / ball.trail.length), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Shadow on the grass, shrinking as the ball rises.
  const lift = ball.z;
  const shadowScale = Math.max(0.4, 1 - lift / 220);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 6, 10 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = y - lift * 0.35;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x, by, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1f2937';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Black patches: a pentagon in the middle and dots around it.
  ctx.fillStyle = '#1f2937';
  ctx.beginPath();
  ctx.arc(x, by, 3.2, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.5;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 6.5, by + Math.sin(a) * 6.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawConfetti(ctx, pieces) {
  for (const c of pieces) {
    ctx.save();
    ctx.translate(VIEW.ox + c.x, VIEW.oy + c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.color;
    ctx.fillRect(-4, -2.5, 8, 5);
    ctx.restore();
  }
}

export function drawScoreboard(ctx, state) {
  const { width } = VIEW;
  const cx = width / 2;
  const top = 18;
  ctx.fillStyle = 'rgba(15,23,42,0.92)';
  roundRect(ctx, cx - 250, top, 500, 64, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, cx - 250, top, 500, 64, 12);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  // Team names in their kit colours.
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#60a5fa';
  ctx.fillText(state.homeName, cx - 58, top + 26);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f87171';
  ctx.fillText(state.awayName, cx + 58, top + 26);
  // Score, big and white.
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${state.scoreHome}  –  ${state.scoreAway}`, cx, top + 26);
  // Clock and match label underneath.
  ctx.font = 'bold 15px sans-serif';
  ctx.fillStyle = state.phase === 'fulltime' ? '#f87171' : '#facc15';
  ctx.fillText(
    state.phase === 'fulltime' ? `FULL TIME  •  ${formatClock(0)}` : `${formatClock(state.clock)}  •  2:00 MATCH`,
    cx,
    top + 52,
  );
  // Mute hint, top right.
  ctx.font = '12px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.fillText(state.muted ? 'M: sound OFF' : 'M: sound ON', width - 24, top + 14);
  ctx.textAlign = 'left';
  ctx.fillText('STREET STRIKERS', 24, top + 14);
}

function drawBanner(ctx, lines, sub) {
  const { width, height } = VIEW;
  ctx.fillStyle = 'rgba(15,23,42,0.72)';
  ctx.fillRect(0, height / 2 - 92, width, 184);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 72px sans-serif';
  ctx.fillText(lines, width / 2, height / 2 - 22);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(sub, width / 2, height / 2 + 48);
  }
}

export function drawHints(ctx, state) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '15px sans-serif';
  const hint = state.phase === 'title'
    ? 'WASD / arrows — move    •    SHIFT — sprint (uses stamina)    •    SPACE hold + release — shoot    •    X or click — pass'
    : 'WASD move  •  SHIFT sprint  •  SPACE shoot  •  X / click pass  •  P pause  •  R restart';
  ctx.fillText(hint, VIEW.width / 2, VIEW.height - 24);
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(10,15,30,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('STREET STRIKERS', VIEW.width / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('5-a-side arcade soccer  •  Azure FC vs Crimson FC', VIEW.width / 2, 320);
  ctx.font = '20px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('First to the final whistle wins. Pass, sprint, shoot — and mind your stamina.', VIEW.width / 2, 360);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('WASD / arrows — move      SHIFT — sprint      SPACE — shoot      X / click — pass', VIEW.width / 2, 420);
  const blink = 0.75 + 0.25 * Math.sin(state.time * 4);
  ctx.fillStyle = `rgba(250,204,21,${blink})`;
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('Press ENTER or click to kick off', VIEW.width / 2, 500);
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '15px sans-serif';
  ctx.fillText('A two-minute match. The team ahead at full time takes the street.', VIEW.width / 2, 550);
}

export function drawFullTime(ctx, state) {
  ctx.fillStyle = 'rgba(10,15,30,0.68)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const winner = state.scoreHome > state.scoreAway
    ? 'AZURE FC WIN!'
    : state.scoreAway > state.scoreHome ? 'CRIMSON FC WIN!' : 'A DRAW ON THE STREET';
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, 260);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(winner, VIEW.width / 2, 340);
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(`Azure FC  ${state.scoreHome}  –  ${state.scoreAway}  Crimson FC`, VIEW.width / 2, 400);
  const blink = 0.75 + 0.25 * Math.sin(state.time * 4);
  ctx.fillStyle = `rgba(250,204,21,${blink})`;
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Press R for a rematch', VIEW.width / 2, 480);
}

// The main draw call: pitch, players, ball, HUD and the screen for the
// current phase. `state` is the whole match state from main.js.
export function drawGame(ctx, state) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#14532d';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawCrowd(ctx, state.phase === 'celebrate');
  drawPitch(ctx);
  drawGoals(ctx);
  if (state.phase !== 'title') {
    for (const p of state.players) {
      drawPlayer(ctx, p, p === state.controlled, state.ball.owner === p, state.time);
    }
    drawBall(ctx, state.ball);
    drawConfetti(ctx, state.confetti);
  } else {
    // Title screen: show both teams lined up on the pitch behind the panel.
    for (const p of state.players) drawPlayer(ctx, p, false, false, state.time);
    drawBall(ctx, state.ball);
  }
  drawScoreboard(ctx, state);
  // Shot charge: a gold bar above the controlled player while Space is held.
  if (state.shotCharge > 0 && state.controlled && state.ball.owner === state.controlled) {
    const cx = VIEW.ox + state.controlled.x;
    const cy = VIEW.oy + state.controlled.y - 34;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    roundRect(ctx, cx - 25, cy, 50, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = state.shotCharge > 0.85 ? '#f87171' : '#facc15';
    roundRect(ctx, cx - 25, cy, 50 * state.shotCharge, 7, 3.5);
    ctx.fill();
  }
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'countdown') {
    drawBanner(ctx, String(Math.ceil(state.countdown)), 'Kick-off in…');
  }
  if (state.phase === 'celebrate') {
    drawBanner(ctx, 'GOAL!', `${state.lastScorer} — ${state.scoreHome} : ${state.scoreAway}`);
  }
  if (state.phase === 'fulltime') drawFullTime(ctx, state);
  if (state.phase === 'paused') {
    drawBanner(ctx, 'PAUSED', 'Press P to resume');
  }
  drawHints(ctx, state);
}
