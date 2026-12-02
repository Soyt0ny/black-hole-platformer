// All tuning lives here. Units: 1 tile = 1 unit, time in seconds.

// --- Player feel ---
export const GRAVITY = 38;
export const FALL_GRAVITY_MULT = 1.6;
export const MAX_FALL_SPEED = 22;
export const MOVE_SPEED = 10;
export const GROUND_ACCEL = 120;
export const GROUND_DECEL = 150;
export const AIR_ACCEL = 85;
export const JUMP_VELOCITY = 15;
export const JUMP_CUT = 0.45;
export const COYOTE_TIME = 0.14;
export const JUMP_BUFFER_TIME = 0.15;
export const PLAYER_W = 0.7;
export const PLAYER_H = 0.9;

// --- Wall slide and wall jump ---
export const WALL_SLIDE_SPEED = 3;
export const WALL_JUMP_VX = 9.5;
export const WALL_JUMP_VY = 14;
export const WALL_JUMP_LOCK = 0.14;
export const WALL_COYOTE_TIME = 0.08;

// --- Interactions ---
export const SPRING_VELOCITY = 24;
export const STOMP_BOUNCE = 11;
export const STOMP_BOUNCE_HELD = 15;
export const RESPAWN_DELAY = 0.25;
export const FALL_DEATH_Y = -3;
// The star's shield: absorbs one hit, then a short time without damage.
export const SHIELD_INVULN = 1.2;
export const SHIELD_KNOCKBACK = 13;

// --- Black hole portal (start and goal) ---
export const PORTAL_SPAWN_TIME = 1;
export const PORTAL_ABSORB_TIME = 1.3;
export const PORTAL_CAPTURE_RADIUS = 1.1;
export const PORTAL_LIFT = 1.2;

// --- Enemies ---
export const WALKER_SPEED = 2;
export const FAST_WALKER_SPEED = 3.6;
export const FLYER_RANGE = 2.5;
export const FLYER_FREQ = 1.4;
export const MOVER_AMPLITUDE = 1.5;
export const MOVER_FREQ = 1.1;
export const SAW_RADIUS = 0.45;
export const SAW_SPEED = 3;

// --- Boss ---
export const BOSS_HP = 5;
export const BOSS_W = 1.8;
export const BOSS_H = 2.6;
export const BOSS_WALK_SPEED = [3, 3.8, 3, 3.5, 4];
export const BOSS_INVULN = 1;
export const BOSS_TELEGRAPH = 0.6;
export const BOSS_LEAP_VY = 15;
export const BOSS_RECOVER = 1.3;
export const BOSS_CHARGE_SPEED = 11;
export const BOSS_STUN = 1.6;
export const SHOCK_SPEED = 6.5;

// --- Camera ---
export const CAMERA_DISTANCE = 17;
export const CAMERA_LOOKAHEAD = 3.5;
export const ARENA_CAMERA_DISTANCE = 22;

// --- Look: the column where each visual zone starts ---
export const ZONE_SUNSET_X = 106;
export const ZONE_LAVA_X = 143;
