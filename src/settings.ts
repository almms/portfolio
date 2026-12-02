/** Tweak the page chrome here. Numbers are CSS pixels unless noted. */

export const settings = {
  /** Fillet at corners and bar mouths. Keep small so the tree stays sharp. */
  curve: 6,

  rail: {
    stroke: 2,
    opacity: 0.72,
    startX: 16,
    /** Horizontal space between branch columns. */
    gap: 20,
    /** Extra pixels the line runs into the bar so there is no gap. */
    overlap: 3,
    /** 0–1: stay ink until this far along the arm, then fade to color. Higher = gentler. */
    colorAt: 0.62,
    dim: 0.14,
    fadeMs: 280,
  },

  bar: {
    height: 12,
    /** Left stem height; match rail.stroke. */
    stem: 2,
    flare: 28,
    flareBend: 0.42,
  },

  dim: {
    opacity: 0.14,
    fadeMs: 280,
  },

  scroll: {
    behavior: "auto" as ScrollBehavior,
    block: "center" as ScrollLogicalPosition,
  },

  keys: {
    whileActive: true,
  },

  ducks: {
    count: 18,
    gravity: -8.2,
    mass: 0.7,
    restitution: 0.22,
    friction: 0.12,
    linearDamping: 0.24,
    angularDamping: 0.16,
    stiffness: 70,
    damping: 12,
    pixelRatio: 0.48,
    field: {
      radius: 0.92,
      strength: 14,
      lift: 4,
      swirl: 0.55,
    },
    /** How chunky the ducks look. */
    look: {
      /** 0–1 share of vertices to drop. Higher = blockier. */
      simplify: 0.66,
      /** 0–1 texture size. Lower = blurrier. */
      textureScale: 0.1,
    },
  },

  type: {
    burstMin: 10,
    burstMax: 18,
    chunk: 5,
    gapMs: [0, 3] as [number, number],
    restMs: [3, 8] as [number, number],
    thinkMs: [12, 22] as [number, number],
    thinkChance: 0.008,
    skipChance: 0.42,
    skipAhead: 12,
    flashMs: [8, 14] as [number, number],
  },
};
