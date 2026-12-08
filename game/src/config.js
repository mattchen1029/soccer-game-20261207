// Street Strikers — config.js
// One job: every tuning number, team definition and formation spot for the game.
// Nothing here draws or moves anything; the other modules read these values.

export const PITCH = {
  width: 960,
  height: 600,
  // Goal mouth: centred vertically, 150px tall.
  goalTop: 225,
  goalBottom: 375,
  goalDepth: 30,
  // Penalty box and six-yard box depths from each goal line.
  boxDepth: 130,
  boxHalfHeight: 170,
  sixDepth: 55,
  sixHalfHeight: 95,
  centerRadius: 80,
};

export const MATCH = {
  // A full match lasts two minutes of playing time.
  durationSec: 120,
  // Seconds the GOAL! banner stays up before the next kick-off.
  celebrateSec: 2.6,
  // Seconds of countdown before kick-off.
  countdownSec: 3,
};

export const BALL = {
  radius: 9,
  // Loose-ball friction: velocity decays by this factor per second.
  friction: 1.35,
  // A ball slower than this can be trapped by a player who touches it.
  trapSpeed: 300,
  // How close a player must be to trap or dribble the ball.
  controlRadius: 20,
  // How far ahead of its carrier the ball sits while dribbling.
  dribbleGap: 15,
  maxSpeed: 950,
};

export const PLAYER = {
  radius: 13,
  walkSpeed: 205,
  sprintSpeed: 295,
  // Stamina: 100 points, sprint drains 34/s, walking restores 20/s.
  staminaMax: 100,
  staminaDrain: 34,
  staminaRegen: 20,
  // Below this stamina a sprint is just a tired jog.
  staminaFloor: 12,
  // How long an opponent must stay glued to the carrier to win the ball.
  tackleTime: 0.45,
  // Seconds between AI shots/passes at most.
  aiThinkInterval: 0.18,
};

export const SHOT = {
  // Tapping Space: a soft shot. Holding charges up to this power.
  minPower: 430,
  maxPower: 840,
  chargeTime: 0.9,
  passSpeed: 430,
  // A pass leads its target by this many seconds of the target's motion.
  passLead: 0.12,
};

// The two teams. Azure (blue) is the player's team and attacks to the right;
// Crimson (red) attacks to the left. Names, kits and numbers are original.
export const TEAMS = {
  home: {
    key: 'home',
    name: 'AZURE',
    fullName: 'Azure FC',
    shirt: '#2563eb',
    shirtDark: '#1e40af',
    shorts: '#dbeafe',
    attackDir: 1,
  },
  away: {
    key: 'away',
    name: 'CRIMSON',
    fullName: 'Crimson FC',
    shirt: '#dc2626',
    shirtDark: '#991b1b',
    shorts: '#fee2e2',
    attackDir: -1,
  },
};

// Formation spots as fractions of the pitch, in the direction of attack
// (x = 0 is the team's own goal, x = 1 the opponent's). Five players each:
// a goalkeeper, two defenders and two forwards.
export const FORMATION = [
  { role: 'GK',  x: 0.055, y: 0.5,  number: 1 },
  { role: 'DEF', x: 0.27,  y: 0.28, number: 2 },
  { role: 'DEF', x: 0.27,  y: 0.72, number: 3 },
  { role: 'FWD', x: 0.55,  y: 0.3,  number: 9 },
  { role: 'FWD', x: 0.55,  y: 0.7,  number: 10 },
];

// Where a team lines up for kick-off, as fractions of the pitch.
export function kickoffSpot(team, index) {
  const spot = FORMATION[index];
  const x = team.attackDir === 1 ? spot.x : 1 - spot.x;
  return { x: x * PITCH.width, y: spot.y * PITCH.height };
}

// Where a player stands when the ball is elsewhere: their formation spot,
// shifted a little toward the ball so the team shape follows play.
export function homeSpot(team, index, ballX) {
  const spot = FORMATION[index];
  const baseX = (team.attackDir === 1 ? spot.x : 1 - spot.x) * PITCH.width;
  const shift = (ballX / PITCH.width - 0.5) * 130;
  return { x: baseX + shift * team.attackDir, y: spot.y * PITCH.height };
}
