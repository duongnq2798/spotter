/** Arena size in arena units; every layout is drawn inside this box. */
export const ARENA_W = 1600;
export const ARENA_H = 900;

/** Collision radius of the Runner. */
export const RUNNER_RADIUS = 12;

/** Round length in seconds and starting lives. */
export const ROUND_SECONDS = 90;
export const LIVES = 3;

/** Fixed simulation step: 60 Hz. */
export const TICK = 1 / 60;

/** Runner speed in arena units per second, and the radius of the light around the Runner on the big screen. */
export const RUNNER_SPEED = 220;
export const LIGHT_RADIUS = 140;

/** Cores: pickup radius, how many are live at once, and how far from the Runner a replacement must appear. */
export const CORE_RADIUS = 24;
export const CORES_LIVE = 3;
export const CORE_MIN_RESPAWN_DIST = 300;

/** How long the Runner is frozen after being seen ("freezes briefly" in the design; Claude's call). */
export const FREEZE_SECONDS = 1.5;

/** Sentries: base speed, sight range, full width of the vision cone, and the speed factor at the end of the round. */
export const SENTRY_SPEED = 90;
export const SENTRY_RANGE = 220;
export const SENTRY_CONE = (70 * Math.PI) / 180;
export const SENTRY_SPEED_END = 1.5;

/** Pings: at most this many live at once, each fades after PING_LIFETIME seconds; a tap within PING_DANGER_RADIUS of a sentry is "danger". */
export const PING_MAX = 3;
export const PING_LIFETIME = 3;
export const PING_DANGER_RADIUS = 40;
