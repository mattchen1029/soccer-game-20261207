// Street Strikers — ai.js
// One job: decide what every non-player-controlled footballer does — where
// to run, when to pass, when to shoot, and how the goalkeeper guards the
// goal. The player's controlled footballer is steered by input.js instead.

import { PITCH, PLAYER, SHOT } from './config.js';
import { homeSpot } from './config.js';

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// The goal a team attacks: its centre, for aiming shots.
export function attackGoalCentre(team) {
  return {
    x: team.attackDir === 1 ? PITCH.width : 0,
    y: (PITCH.goalTop + PITCH.goalBottom) / 2,
  };
}

// Pick the best team-mate to pass to: the one furthest up the pitch who is
// not too close and not marked too tightly.
function bestPassTarget(carrier, mates, opponents) {
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === carrier || m.role === 'GK') continue;
    const ahead = (m.x - carrier.x) * carrier.team.attackDir;
    if (ahead < -40) continue; // never pass backwards into trouble
    let nearestOpp = Infinity;
    for (const o of opponents) nearestOpp = Math.min(nearestOpp, dist(m.x, m.y, o.x, o.y));
    const score = ahead * 0.6 + nearestOpp * 1.4 - dist(m.x, m.y, carrier.x, carrier.y) * 0.2;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

// Steer one AI player for a frame. `ball` is the ball, `carrier` is the
// player who has it (or null), `mates` and `opponents` are the two teams.
export function steerAI(p, ball, carrier, mates, opponents, rand, dt) {
  p.actionCooldown = Math.max(0, p.actionCooldown - dt);
  p.dive = false; // a goalkeeper's dive burst, set below when rushing a shot
  const goal = attackGoalCentre(p.team);
  const myGoal = { x: p.team.attackDir === 1 ? 0 : PITCH.width, y: PITCH.height / 2 };

  // ---- Goalkeeper: guard the line, track the ball, lunge at danger. ----
  if (p.role === 'GK') {
    const ownLine = p.team.attackDir === 1 ? 0 : PITCH.width;
    const ballDistToGoal = Math.abs(ball.x - ownLine);
    // Stand a few steps off the line, shading well toward the ball's height.
    const guardX = ownLine + p.team.attackDir * 26;
    const guardY = PITCH.height / 2 + (ball.y - PITCH.height / 2) * 0.8;
    if (ballDistToGoal < 170 && Math.hypot(ball.vx, ball.vy) > 150) {
      // A shot is coming: dive at the ball itself — a burst no outfield
      // run matches. The keeper chases where the ball is, not where it
      // will be, so a well-placed shot to the far corner still beats them.
      p.targetX = ball.x;
      p.targetY = ball.y;
      p.wantSprint = true;
      p.dive = true;
    } else if (!ball.owner && ballDistToGoal < 170 && Math.hypot(ball.vx, ball.vy) < 300) {
      // A loose ball trickling toward the goal: come out and smother it.
      p.targetX = ball.x;
      p.targetY = ball.y;
      p.wantSprint = true;
      p.dive = true;
    } else if (carrier && carrier.team !== p.team && ballDistToGoal < 190) {
      p.targetX = guardX + (ball.x - guardX) * 0.35;
      p.targetY = guardY;
      p.wantSprint = true;
    } else {
      p.targetX = guardX;
      p.targetY = guardY;
      p.wantSprint = false;
    }
    // A keeper who reaches a loose ball smothers it, then clears upfield.
    if (ball.owner === p) {
      p.wantPass = true;
      p.passTarget = bestPassTarget(p, mates, opponents);
    }
    return;
  }

  // ---- The carrier: dribble upfield, pass under pressure, shoot in range. ----
  if (carrier === p) {
    const goalDist = dist(p.x, p.y, goal.x, goal.y);
    let pressured = false;
    for (const o of opponents) {
      if (dist(o.x, o.y, p.x, p.y) < 55) pressured = true;
    }
    if (goalDist < 190 && p.actionCooldown <= 0) {
      // In range: shoot, aiming at the goal with real error — about half
      // of shots miss the mouth or clang off a post.
      const aimY = goal.y + (rand() - 0.5) * 320;
      p.wantShoot = true;
      p.shootTarget = { x: goal.x, y: aimY };
      p.shootPower = 0.5 + rand() * 0.25;
      p.actionCooldown = 2.0;
      p.wantSprint = false;
      return;
    }
    if (pressured && p.actionCooldown <= 0) {
      const target = bestPassTarget(p, mates, opponents);
      if (target) {
        p.wantPass = true;
        p.passTarget = target;
        p.actionCooldown = 0.8;
        p.wantSprint = false;
        return;
      }
    }
    // Dribble: toward the goal, but swing wide of the nearest defender.
    // A pressured carrier sprints — at the cost of stamina.
    p.wantSprint = pressured;
    let tx = goal.x;
    let ty = goal.y + (p.y - PITCH.height / 2) * 0.4;
    for (const o of opponents) {
      const d = dist(o.x, o.y, p.x, p.y);
      if (d < 70) {
        // Sidestep away from the defender.
        const away = (p.y - o.y) >= 0 ? 1 : -1;
        ty = p.y + away * 90;
        tx = p.x + p.team.attackDir * 60;
        break;
      }
    }
    p.targetX = tx;
    p.targetY = ty;
    return;
  }

  // ---- Off the ball. ----
  const ourBall = carrier && carrier.team === p.team;
  if (!carrier) {
    // A pass in flight: the intended receiver runs to meet it.
    if (ball.passTo === p) {
      p.targetX = ball.x + ball.vx * 0.12;
      p.targetY = ball.y + ball.vy * 0.12;
      p.wantSprint = true;
      return;
    }
    // Loose ball: the nearest outfield player chases it, the rest hold shape.
    let nearest = null;
    let nearestD = Infinity;
    for (const m of mates) {
      if (m.role === 'GK') continue;
      const d = dist(m.x, m.y, ball.x, ball.y);
      if (d < nearestD) {
        nearestD = d;
        nearest = m;
      }
    }
    if (nearest === p) {
      // Chase the loose ball, sprinting to get there first.
      p.targetX = ball.x + ball.vx * 0.12;
      p.targetY = ball.y + ball.vy * 0.12;
      p.wantSprint = true;
    } else {
      const spot = homeSpot(p.team, p.index, ball.x);
      p.targetX = spot.x;
      p.targetY = spot.y;
      p.wantSprint = false;
    }
    return;
  }
  if (ourBall) {
    // Support the carrier: push up into space, one runner ahead of the ball.
    const spot = homeSpot(p.team, p.index, ball.x);
    const ahead = carrier.x + carrier.team.attackDir * 130;
    const isRunner = p.role === 'FWD' && Math.abs(p.y - carrier.y) > 60;
    p.targetX = isRunner ? ahead : spot.x;
    p.targetY = isRunner ? (carrier.y > PITCH.height / 2 ? 170 : PITCH.height - 170) : spot.y;
    p.wantSprint = isRunner;
    return;
  }
  // Defending: the nearest player presses the carrier, the rest drop back
  // between the ball and their own goal. When the carrier is close to our
  // goal, a second player presses too, so one dribble cannot beat the team.
  let nearest = null;
  let nearestD = Infinity;
  let second = null;
  let secondD = Infinity;
  for (const m of mates) {
    if (m.role === 'GK') continue;
    const d = dist(m.x, m.y, carrier.x, carrier.y);
    if (d < nearestD) {
      second = nearest;
      secondD = nearestD;
      nearestD = d;
      nearest = m;
    } else if (d < secondD) {
      secondD = d;
      second = m;
    }
  }
  if (nearest === p) {
    // Press the carrier, sprinting to close the gap: a defender jogging
    // at the same speed as the dribbler never catches them.
    p.targetX = carrier.x;
    p.targetY = carrier.y;
    p.wantSprint = true;
  } else if (second === p && dist(carrier.x, carrier.y, myGoal.x, myGoal.y) < 280) {
    p.targetX = carrier.x;
    p.targetY = carrier.y;
    p.wantSprint = true;
  } else {
    const spot = homeSpot(p.team, p.index, ball.x);
    const midX = (spot.x + myGoal.x) / 2;
    p.targetX = midX;
    p.targetY = spot.y;
    p.wantSprint = false;
  }
}

// How fast this player runs right now: sprinting costs stamina, and a tired
// player jogs even when they try to sprint.
export function playerSpeed(p, wantSprint, dt) {
  p.sprinting = wantSprint && p.stamina > PLAYER.staminaFloor;
  if (p.sprinting) {
    p.stamina = Math.max(0, p.stamina - PLAYER.staminaDrain * dt);
    return PLAYER.sprintSpeed;
  }
  p.stamina = Math.min(PLAYER.staminaMax, p.stamina + PLAYER.staminaRegen * dt);
  return PLAYER.walkSpeed;
}
