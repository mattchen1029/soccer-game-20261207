// Street Strikers — main.js
// One job: run the match. The state machine (title → countdown → play →
// goal → kick-off → full time), the clock, the score, who the player
// controls, and every action — shoot, pass, tackle — wired together.
// Physics moves things, ai.js steers the others, render.js draws it all.

import { PITCH, MATCH, BALL, PLAYER, SHOT, TEAMS, FORMATION, kickoffSpot } from './config.js';
import { mulberry32, range } from './random.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import {
  createBall, createPlayer, movePlayerToward, separatePlayers, kickBall,
  stepBall, dribbleBall, tryTrap, tryTackle, trySave,
} from './physics.js';
import { steerAI, playerSpeed, attackGoalCentre } from './ai.js';
import { drawGame, VIEW } from './render.js';

// Street Strikers: a fast 5-a-side arcade soccer game. Two-minute matches,
// Azure FC (blue, yours) against Crimson FC (red). Pass, sprint, shoot —
// and mind your stamina, because a tired striker cannot outrun a defender.
console.log('[Street Strikers] kicking off — Azure FC vs Crimson FC, 2:00 match');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || '7');
const rand = mulberry32(seed);
const input = createInput(canvas);
const audio = createAudio();
const statusLine = document.getElementById('status');

const state = {
  phase: 'title', // title | countdown | play | celebrate | fulltime | paused
  phaseBeforePause: 'play',
  time: 0,
  clock: MATCH.durationSec,
  countdown: MATCH.countdownSec,
  celebrateTimer: 0,
  scoreHome: 0,
  scoreAway: 0,
  lastScorer: 'Azure FC',
  players: [],
  ball: createBall(),
  controlled: null,
  confetti: [],
  muted: false,
  shotCharge: 0,
  // Seconds after a kick-off during which nobody can be tackled: the
  // carrier gets a moment to play out instead of losing it at once.
  kickoffGrace: 0,
  homeName: TEAMS.home.name,
  awayName: TEAMS.away.name,
};

function buildTeams() {
  state.players = [];
  for (const [teamKey, team] of [['home', TEAMS.home], ['away', TEAMS.away]]) {
    for (let i = 0; i < FORMATION.length; i++) {
      const spot = kickoffSpot(team, i);
      state.players.push(createPlayer(team, i, spot.x, spot.y, FORMATION[i].number));
    }
  }
  state.ball = createBall();
  state.controlled = state.players[3]; // a home forward, until play starts
}

function lineUp(kickingTeamKey) {
  for (const p of state.players) {
    const spot = kickoffSpot(p.team, p.index);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.stamina = PLAYER.staminaMax;
    p.tackleTimer = 0;
    p.actionCooldown = 0;
    p.wantShoot = false;
    p.wantPass = false;
    p.faceX = p.team.attackDir;
    p.faceY = 0;
  }
  const kickers = state.players.filter((p) => p.team.key === kickingTeamKey);
  const striker = kickers.find((p) => p.role === 'FWD') || kickers[0];
  striker.x = PITCH.width / 2 - striker.team.attackDir * 24;
  striker.y = PITCH.height / 2;
  state.ball = createBall();
  state.ball.owner = striker;
  state.ball.lastTouch = striker;
  dribbleBall(state.ball, striker);
  state.controlled = striker.team.key === 'home' ? striker : state.players[3];
  state.kickoffGrace = 1.5;
  state.phase = 'countdown';
  state.countdown = MATCH.countdownSec;
}

function startMatch() {
  state.scoreHome = 0;
  state.scoreAway = 0;
  state.clock = MATCH.durationSec;
  state.confetti = [];
  state.lastScorer = 'Azure FC';
  lineUp('home');
  audio.unlock();
}

function burstConfetti(x, y) {
  const colors = ['#facc15', '#f97316', '#ec4899', '#38bdf8', '#4ade80', '#ffffff'];
  for (let i = 0; i < 130; i++) {
    state.confetti.push({
      x, y,
      vx: range(rand, -260, 260),
      vy: range(rand, -420, -60),
      rot: range(rand, 0, Math.PI * 2),
      color: colors[i % colors.length],
      life: range(rand, 1.2, 2.2),
    });
  }
}

function onGoal(scoringTeamKey) {
  if (scoringTeamKey === 'home') {
    state.scoreHome += 1;
    state.lastScorer = 'Azure FC';
  } else {
    state.scoreAway += 1;
    state.lastScorer = 'Crimson FC';
  }
  state.phase = 'celebrate';
  state.celebrateTimer = MATCH.celebrateSec;
  state.shotCharge = 0;
  state.ball.passTo = null;
  const gx = scoringTeamKey === 'home' ? PITCH.width - 10 : 10;
  burstConfetti(gx, PITCH.height / 2);
  audio.cheer();
  if (statusLine) statusLine.textContent = `Goal! ${state.lastScorer} score. ${state.scoreHome} - ${state.scoreAway}.`;
}

function doShoot(player, powerFrac, aimY) {
  const goal = attackGoalCentre(player.team);
  const power = SHOT.minPower + (SHOT.maxPower - SHOT.minPower) * powerFrac;
  const targetY = aimY !== undefined ? aimY : goal.y + (rand() - 0.5) * 100;
  kickBall(state.ball, player.x, player.y, goal.x, targetY, power, 60 + powerFrac * 140);
  state.ball.lastTouch = player;
  state.ball.passTo = null;
  player.actionCooldown = 0.7;
  audio.kick(0.4 + powerFrac * 0.6);
}

// Pass to a team-mate: `toward` is a point on the pitch (a click) or null
// to pick the best team-mate ahead of the carrier.
function doPass(player, toward) {
  const mates = state.players.filter((p) => p.team === player.team && p !== player);
  let target = null;
  if (toward) {
    // The team-mate whose position lines up best with the chosen point.
    const dx = toward.x - player.x;
    const dy = toward.y - player.y;
    const len = Math.hypot(dx, dy) || 1;
    let bestScore = -Infinity;
    for (const m of mates) {
      if (m.role === 'GK') continue;
      const mx = m.x - player.x;
      const my = m.y - player.y;
      const align = (mx * dx + my * dy) / (len * (Math.hypot(mx, my) || 1));
      const score = align * 2 - Math.hypot(mx, my) / 500;
      if (score > bestScore) {
        bestScore = score;
        target = m;
      }
    }
  } else {
    let bestScore = -Infinity;
    for (const m of mates) {
      if (m.role === 'GK') continue;
      const ahead = (m.x - player.x) * player.team.attackDir;
      if (ahead < -30) continue;
      const score = ahead - Math.hypot(m.x - player.x, m.y - player.y) * 0.3;
      if (score > bestScore) {
        bestScore = score;
        target = m;
      }
    }
    // Nobody ahead (the carrier has run past the whole team): a safe
    // sideways or backwards pass beats losing the ball.
    if (!target) {
      for (const m of mates) {
        if (m.role === 'GK') continue;
        const score = -Math.hypot(m.x - player.x, m.y - player.y);
        if (score > bestScore) {
          bestScore = score;
          target = m;
        }
      }
    }
  }
  if (!target) return;
  const leadX = target.x + target.vx * SHOT.passLead;
  const leadY = target.y + target.vy * SHOT.passLead;
  kickBall(state.ball, player.x, player.y, leadX, leadY, SHOT.passSpeed, 0);
  state.ball.lastTouch = player;
  // The pass target rides on the ball itself: the receiver runs to meet it,
  // and control switches to them while it is in flight.
  state.ball.passTo = target;
  player.actionCooldown = 0.5;
  audio.kick(0.35);
}

// The player's controlled footballer: the home carrier when Azure have the
// ball, the intended receiver while a pass to a home player is in flight,
// else the nearest home outfield player to it.
function updateControlled() {
  const ball = state.ball;
  const home = state.players.filter((p) => p.team.key === 'home' && p.role !== 'GK');
  if (ball.passTo && ball.passTo.team.key === 'home') {
    state.controlled = ball.passTo;
    return;
  }
  if (ball.owner && ball.owner.team.key === 'home') {
    state.controlled = ball.owner;
    return;
  }
  let nearest = home[0];
  let nearestD = Infinity;
  for (const p of home) {
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < nearestD) {
      nearestD = d;
      nearest = p;
    }
  }
  if (state.controlled && state.controlled.team.key === 'home') {
    const currentD = Math.hypot(state.controlled.x - ball.x, state.controlled.y - ball.y);
    // Only switch when the new player is clearly closer: no flicker.
    if (nearest !== state.controlled && nearestD < currentD - 30) state.controlled = nearest;
  } else {
    state.controlled = nearest;
  }
}

function trapPassReceiver() {
  const ball = state.ball;
  if (!ball.passTo) return;
  const p = ball.passTo;
  const speed = Math.hypot(ball.vx, ball.vy);
  const d = Math.hypot(ball.x - p.x, ball.y - p.y);
  if (d < 26 && speed < 560) {
    ball.owner = p;
    ball.lastTouch = p;
    dribbleBall(ball, p);
    ball.passTo = null;
  }
}

function updatePlay(dt) {
  const ball = state.ball;
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    state.phase = 'fulltime';
    audio.whistle(true);
    if (statusLine) {
      statusLine.textContent = `Full time. Azure FC ${state.scoreHome} - ${state.scoreAway} Crimson FC.`;
    }
    return;
  }

  updateControlled();
  const carrier = ball.owner;
  state.kickoffGrace = Math.max(0, state.kickoffGrace - dt);

  for (const p of state.players) {
    p.wantShoot = false;
    p.wantPass = false;
    if (p === state.controlled && state.phase === 'play') {
      // The player, steered by keyboard and mouse.
      const mv = input.moveVector();
      const speed = playerSpeed(p, input.sprint && (mv.x !== 0 || mv.y !== 0), dt);
      movePlayerToward(p, p.x + mv.x * 100, p.y + mv.y * 100, speed, dt);
      // Charge the shot while Space is held.
      state.shotCharge = input.shootHeld && carrier === p
        ? Math.min(1, input.shootHeldTime / SHOT.chargeTime)
        : 0;
      if (input.shootReleased && carrier === p) {
        const goal = attackGoalCentre(p.team);
        const aimY = input.mouseInside
          ? goal.y + Math.max(-62, Math.min(62, (input.mouseY - goal.y) * 0.45))
          : undefined;
        doShoot(p, Math.max(0.15, state.shotCharge), aimY);
        state.shotCharge = 0;
      }
      if (input.click && carrier === p) doPass(p, input.click);
      // X passes to the best team-mate ahead (handled below via passKey).
      if (state.passKeyPressed && carrier === p) doPass(p, null);
    } else {
      // Everyone else: AI. Keep a little think time between decisions.
      p.aiTimer = (p.aiTimer || 0) - dt;
      if (p.aiTimer <= 0) {
        const mates = state.players.filter((q) => q.team === p.team);
        const opponents = state.players.filter((q) => q.team !== p.team);
        steerAI(p, ball, carrier, mates, opponents, rand, dt);
        p.aiTimer = PLAYER.aiThinkInterval;
      }
      const speed = p.dive ? 250 : playerSpeed(p, !!p.wantSprint, dt);
      movePlayerToward(p, p.targetX, p.targetY, speed, dt);
      if (p.wantShoot && carrier === p) {
        doShoot(p, p.shootPower ?? 0.7, p.shootTarget ? p.shootTarget.y : undefined);
      }
      if (p.wantPass && carrier === p) {
        if (p.passTarget) {
          const leadX = p.passTarget.x + p.passTarget.vx * SHOT.passLead;
          const leadY = p.passTarget.y + p.passTarget.vy * SHOT.passLead;
          kickBall(ball, p.x, p.y, leadX, leadY, SHOT.passSpeed, 0);
          ball.lastTouch = p;
          ball.passTo = p.passTarget;
          p.actionCooldown = 0.5;
          audio.kick(0.35);
        } else {
          // A keeper with the ball clears it upfield.
          const upX = p.x + p.team.attackDir * 300;
          kickBall(ball, p.x, p.y, upX, PITCH.height / 2, SHOT.passSpeed, 0);
          ball.lastTouch = p;
          ball.passTo = null;
          p.actionCooldown = 0.5;
          audio.kick(0.35);
        }
      }
    }
    p.actionCooldown = Math.max(0, p.actionCooldown - dt);
  }

  separatePlayers(state.players);

  if (ball.owner) {
    const opponents = state.players.filter((p) => p.team !== ball.owner.team);
    if (state.kickoffGrace <= 0) tryTackle(ball, ball.owner, opponents, dt);
    if (ball.owner) dribbleBall(ball, ball.owner);
  } else {
    const result = stepBall(ball, dt);
    if (result === 'home' || result === 'away') {
      onGoal(result);
      return;
    }
    if (result === 'post') audio.post();
    const keepers = state.players.filter((p) => p.role === 'GK');
    if (trySave(ball, keepers)) audio.kick(0.6);
    trapPassReceiver();
    if (!ball.owner) tryTrap(ball, state.players);
  }
}

function updateCelebrate(dt) {
  state.celebrateTimer -= dt;
  for (const c of state.confetti) {
    c.vy += 500 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    c.rot += dt * 6;
    c.life -= dt;
  }
  state.confetti = state.confetti.filter((c) => c.life > 0 && c.y < PITCH.height + 40);
  if (state.celebrateTimer <= 0) {
    // The team that conceded kicks off.
    const conceding = state.lastScorer === 'Azure FC' ? 'away' : 'home';
    lineUp(conceding);
    audio.whistle(false);
  }
}

function updateCountdown(dt) {
  state.countdown -= dt;
  if (state.countdown <= 0) {
    state.phase = 'play';
    audio.whistle(false);
    if (statusLine) statusLine.textContent = 'Kick-off! Azure FC vs Crimson FC.';
  }
}

function update(dt) {
  state.time += dt;
  if (input.toggleMute) state.muted = audio.toggleMute();
  if (input.pausePressed && (state.phase === 'play' || state.phase === 'paused')) {
    if (state.phase === 'play') {
      state.phaseBeforePause = 'play';
      state.phase = 'paused';
    } else {
      state.phase = state.phaseBeforePause;
    }
  }
  if (input.restartPressed && (state.phase === 'fulltime' || state.phase === 'play' || state.phase === 'paused')) {
    startMatch();
    return;
  }
  if (state.phase === 'title') {
    if (input.confirmPressed || input.click) {
      audio.unlock();
      audio.click();
      startMatch();
    }
    return;
  }
  if (state.phase === 'countdown') updateCountdown(dt);
  else if (state.phase === 'play') updatePlay(dt);
  else if (state.phase === 'celebrate') updateCelebrate(dt);
  else if (state.phase === 'fulltime' && input.confirmPressed) startMatch();
}

// ---- Demo scenes for screenshots (?shot=start|play|goal|end&seed=N) ----
// Each one is a real render of the game in that state, so the screenshots
// the entry hands in show the game itself.
function applyScene() {
  const shot = params.get('shot');
  if (!shot) return;
  buildTeams();
  if (shot === 'start') {
    state.phase = 'title';
    return;
  }
  if (shot === 'play') {
    state.phase = 'play';
    state.scoreHome = 1;
    state.scoreAway = 0;
    state.clock = 72;
    // Spread the teams out and put Azure's striker on the ball, driving in.
    for (const p of state.players) {
      p.x += (rand() - 0.5) * 120;
      p.y += (rand() - 0.5) * 120;
    }
    const striker = state.players.find((p) => p.team.key === 'home' && p.number === 9);
    striker.x = 560;
    striker.y = 300;
    striker.faceX = 1;
    striker.faceY = 0;
    state.ball.owner = striker;
    dribbleBall(state.ball, striker);
    state.controlled = striker;
    return;
  }
  if (shot === 'goal') {
    state.phase = 'celebrate';
    state.celebrateTimer = 1.9;
    state.scoreHome = 2;
    state.scoreAway = 0;
    state.clock = 58;
    state.lastScorer = 'Azure FC';
    state.ball.x = PITCH.width - 6;
    state.ball.y = PITCH.height / 2;
    state.ball.owner = null;
    burstConfetti(PITCH.width - 10, PITCH.height / 2);
    return;
  }
  if (shot === 'end') {
    state.phase = 'fulltime';
    state.scoreHome = 3;
    state.scoreAway = 1;
    state.clock = 0;
    return;
  }
}

buildTeams();
applyScene();

// X passes to the best team-mate ahead. (Tracked here so the keypress is
// caught even on the frame it happens.)
window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyX' && !event.repeat) state.passKeyPressed = true;
  if (event.code === 'Space' || event.code.startsWith('Arrow')) audio.unlock();
});
window.addEventListener('mousedown', () => audio.unlock());

let last = performance.now();
function frame(now) {
  const dt = Math.min(1 / 30, Math.max(0, (now - last) / 1000));
  last = now;
  update(dt);
  state.passKeyPressed = false;
  drawGame(ctx, state);
  input.endFrame(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// A handle for automated play-testing: the test driver reads the state and
// can force a goal to check the celebration path.
window.__game = {
  state,
  startMatch,
  onGoal,
  lineUp,
};
