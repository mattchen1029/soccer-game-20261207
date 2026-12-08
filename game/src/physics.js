// Street Strikers — physics.js
// One job: how the ball and the players move, collide and score. No AI and
// no drawing here — just positions, velocities and the rules of the pitch.

import { PITCH, BALL, PLAYER } from './config.js';

export function createBall() {
  return {
    x: PITCH.width / 2,
    y: PITCH.height / 2,
    vx: 0,
    vy: 0,
    // "Height" of the ball while a hard shot is in the air: drawn as a
    // shadow offset, so a shot visibly rises off the grass.
    z: 0,
    vz: 0,
    owner: null, // the player dribbling it, or null while it is loose
    lastTouch: null,
    // Trail of recent positions, so a fast ball reads at speed.
    trail: [],
  };
}

export function createPlayer(team, index, x, y, number) {
  return {
    team,
    index,
    role: ['GK', 'DEF', 'DEF', 'FWD', 'FWD'][index],
    number,
    x,
    y,
    vx: 0,
    vy: 0,
    faceX: team.attackDir,
    faceY: 0,
    stamina: PLAYER.staminaMax,
    sprinting: false,
    // How long an opponent has been pressing this carrier.
    tackleTimer: 0,
    // Cooldown after shooting or passing, so one player cannot spam.
    actionCooldown: 0,
    // AI steering target, set by ai.js each frame.
    targetX: x,
    targetY: y,
    wantShoot: false,
    wantPass: false,
  };
}

// Move a player toward (tx, ty) at up to `speed` px/s, with simple
// acceleration so movement feels weighty instead of teleporting.
export function movePlayerToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    p.vx *= Math.max(0, 1 - 8 * dt);
    p.vy *= Math.max(0, 1 - 8 * dt);
  } else {
    const want = speed;
    const ax = (dx / dist) * want;
    const ay = (dy / dist) * want;
    const k = Math.min(1, 10 * dt);
    p.vx += (ax - p.vx) * k;
    p.vy += (ay - p.vy) * k;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const speedNow = Math.hypot(p.vx, p.vy);
  if (speedNow > 30) {
    p.faceX = p.vx / speedNow;
    p.faceY = p.vy / speedNow;
  }
  clampPlayerToPitch(p);
}

export function clampPlayerToPitch(p) {
  const m = PLAYER.radius + 2;
  p.x = Math.max(m, Math.min(PITCH.width - m, p.x));
  p.y = Math.max(m, Math.min(PITCH.height - m, p.y));
}

// Keep two players from standing inside each other.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 2;
      if (dist > 0.01 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// Kick the ball from (x, y) toward (tx, ty) with the given power.
// `lift` gives the ball height, so a shot rises off the grass.
export function kickBall(ball, fromX, fromY, tx, ty, power, lift = 0) {
  const dx = tx - fromX;
  const dy = ty - fromY;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = Math.min(power, BALL.maxSpeed);
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.owner = null;
  ball.z = 0;
  ball.vz = lift;
  ball.x = fromX + (dx / dist) * (PLAYER.radius + BALL.radius + 1);
  ball.y = fromY + (dy / dist) * (PLAYER.radius + BALL.radius + 1);
}

// Step the loose ball: friction, bounce off the touchlines, posts, and
// goal detection. Returns 'home' | 'away' | 'post' | null.
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const drag = Math.exp(-BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  if (Math.hypot(ball.vx, ball.vy) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }
  // Ball height: rises, then falls back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 520 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  // Trail for the renderer.
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 8) ball.trail.shift();

  const r = BALL.radius;
  const inMouth = ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom;

  // A goal: the ball's centre crosses the line inside the mouth. Home
  // attacks right, so a ball over the right line scores for home.
  if (inMouth && ball.x < 0) return 'away';
  if (inMouth && ball.x > PITCH.width) return 'home';
  // Touchlines: bounce.
  if (ball.y < r) {
    ball.y = r;
    ball.vy = Math.abs(ball.vy) * 0.72;
  }
  if (ball.y > PITCH.height - r) {
    ball.y = PITCH.height - r;
    ball.vy = -Math.abs(ball.vy) * 0.72;
  }
  // Goal lines outside the mouth: bounce back in. (Inside the mouth the
  // ball is free to cross for a goal, so no bounce applies there.)
  if (!inMouth) {
    if (ball.x < r) {
      ball.x = r;
      ball.vx = Math.abs(ball.vx) * 0.72;
    }
    if (ball.x > PITCH.width - r) {
      ball.x = PITCH.width - r;
      ball.vx = -Math.abs(ball.vx) * 0.72;
    }
  }
  // Goal posts: small circles at the mouth corners that clang the ball away.
  for (const py of [PITCH.goalTop, PITCH.goalBottom]) {
    for (const px of [0, PITCH.width]) {
      const dx = ball.x - px;
      const dy = ball.y - py;
      const d = Math.hypot(dx, dy);
      if (d < r + 5 && d > 0.01) {
        const nx = dx / d;
        const ny = dy / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.8;
          ball.vy *= 0.8;
          ball.x = px + nx * (r + 5);
          ball.y = py + ny * (r + 5);
          return 'post';
        }
      }
    }
  }
  return null;
}

// A goalkeeper's save: a fast loose ball that reaches the keeper is parried
// away from the goal instead of flying through them. Returns the keeper
// who made the save, or null.
export function trySave(ball, keepers) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 200) return null;
  for (const gk of keepers) {
    const dx = ball.x - gk.x;
    const dy = ball.y - gk.y;
    const d = Math.hypot(dx, dy);
    if (d < PLAYER.radius + BALL.radius + 4) {
      // Parry: push the ball away from the keeper and upfield, damped.
      const nx = d > 0.01 ? dx / d : gk.team.attackDir;
      const ny = d > 0.01 ? dy / d : 0;
      const dot = ball.vx * nx + ball.vy * ny;
      ball.vx = (ball.vx - 2 * dot * nx) * 0.55 + nx * 120;
      ball.vy = (ball.vy - 2 * dot * ny) * 0.55 + ny * 120;
      ball.x = gk.x + nx * (PLAYER.radius + BALL.radius + 9);
      ball.y = gk.y + ny * (PLAYER.radius + BALL.radius + 9);
      ball.trail.length = 0;
      return gk;
    }
  }
  return null;
}

// While a player owns the ball, it rides just ahead of them.
export function dribbleBall(ball, carrier) {
  ball.x = carrier.x + carrier.faceX * BALL.dribbleGap;
  ball.y = carrier.y + carrier.faceY * BALL.dribbleGap;
  ball.vx = carrier.vx;
  ball.vy = carrier.vy;
  ball.z = 0;
  ball.vz = 0;
}

// A loose ball is trapped by the first player close enough and slow enough.
// Returns that player, or null.
export function tryTrap(ball, players) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.trapSpeed) return null;
  let best = null;
  let bestDist = BALL.controlRadius;
  for (const p of players) {
    const d = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (d < bestDist) {
      best = p;
      bestDist = d;
    }
  }
  if (best) {
    ball.owner = best;
    ball.lastTouch = best;
    dribbleBall(ball, best);
  }
  return best;
}

// An opponent pressing the carrier wins the ball after tackleTime seconds.
export function tryTackle(ball, carrier, opponents, dt) {
  if (!carrier) return null;
  let pressing = false;
  for (const opp of opponents) {
    const d = Math.hypot(opp.x - carrier.x, opp.y - carrier.y);
    if (d < PLAYER.radius * 2 + 6) {
      pressing = true;
      carrier.tackleTimer += dt;
      if (carrier.tackleTimer >= PLAYER.tackleTime) {
        // The ball pops loose toward the tackler's goal.
        carrier.tackleTimer = 0;
        const dir = carrier.team.attackDir;
        ball.owner = null;
        ball.vx = dir * 160 + (Math.random() - 0.5) * 120;
        ball.vy = (Math.random() - 0.5) * 160;
        ball.x = carrier.x + dir * (PLAYER.radius + BALL.radius + 2);
        ball.y = carrier.y;
        return opp;
      }
      break;
    }
  }
  if (!pressing) carrier.tackleTimer = 0;
  return null;
}
