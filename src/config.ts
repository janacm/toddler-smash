/**
 * Every tunable number in the game lives here.
 *
 * If you are an agent making a change like "make it slower", "more confetti",
 * "calmer colours" — try this file first. Most requests are a number here, not
 * new code.
 */

export const CONFIG = {
  /**
   * Mash safety. These are the numbers that keep a two-year-old leaning on the
   * keyboard from turning into a stutter or a memory leak.
   */
  limits: {
    /** Hard ceiling on live sprites. Oldest is recycled past this. */
    maxSprites: 140,
    /** Hard ceiling on simultaneous audio voices. Prevents clipping. */
    maxVoices: 8,
  },

  /** How long things live on screen before they fade themselves out. */
  lifetime: {
    glyphMs: 2600,
    shapeMs: 2200,
    rippleMs: 900,
  },

  /** Motion feel. Bigger = floatier. */
  motion: {
    gravity: 420,
    burstSpeedMin: 180,
    burstSpeedMax: 460,
    spinMax: 220,
    bounceDamping: 0.62,
  },

  /** Volume, timbre and note length live per mood, in `moods` below. */
  audio: {
    /**
     * C major pentatonic. There are no dissonant intervals in this set, which
     * is the whole trick: a toddler mashing 30 keys at random still produces
     * something that sounds like music instead of noise.
     */
    scaleSemitones: [0, 2, 4, 7, 9],
    rootHz: 261.63, // middle C
    octaves: 3,
    /** Minimum ms between the soft physical cues (floor bounce), so mashing can't click-spam. */
    cueThrottleMs: 140,
  },

  /**
   * Combo pitch arpeggios. Presses within `windowMs` of each other climb one
   * pentatonic step each; the `maxCombo`th press is the peak, which fires a
   * celebration and a warm chord, then the streak starts over.
   */
  combo: {
    windowMs: 900,
    maxCombo: 6,
    /** Presses closer than this are jitter and don't advance the streak. */
    minIntervalMs: 35,
    celebration: {
      rings: 4,
      shimmerCount: 10,
    },
  },

  /** The piano sub-game. */
  piano: {
    /** Ten keys so the number row 1..0 maps one-to-one. */
    keys: 10,
    /** Narrow screens (phones) get fewer keys, so each stays finger-sized. */
    minKeys: 5,
    minKeyPx: 60,
    /** Share of screen height the keys take, from the bottom. */
    heightFrac: 0.42,
    gapPx: 10,
  },

  /** Optional discoveries; progress lasts for this launch only. */
  challenges: {
    maxGardenStars: 24,
    echoDelayMs: 600,
    maxEchoes: 4,
    echoGain: 0.35,
    demoStepMs: 650,
    feedbackIntervalMs: 90,
  },

  /** Idle visual hints (firefly shake, bouncing elements, animated arrows). */
  hints: {
    /** How long without target interaction before animated hints begin. */
    idleDelayMs: 5000,
    /** How often the shake/bounce burst repeats while idle. */
    intervalMs: 3200,
    /** Duration of each shake/bounce burst. */
    burstMs: 750,
  },

  /** Sago Mini-style non-punitive pictorial thought bubbles. */
  thoughtBubble: {
    idleBobMs: 1600,
    idleDriftPx: 5,
    autoCycleMs: 25000,
    celebrateMs: 480,
    sparkleCount: 8,
    targetScale: 0.38,
    respawnMs: 1500,
  },

  /** Harmonic call-and-response sound toys. */
  choralEcho: {
    phraseMaxGapMs: 1200,
    phraseLen: 3,
    responseDelayMs: 550,
    stepIntervalMs: 280,
    echoGain: 0.45,
    harmonyInterval: 2, // pentatonic third
  },

  /** Progressive scratch-off unmasking & visual sticker album. */
  discovery: {
    coverageThreshold: 0.75,
    gridCols: 20,
    gridRows: 16,
    bloomParticles: 18,
    bloomNotes: [0, 2, 4, 7, 9, 12] as readonly number[],
    cardPauseMs: 3500,
    trayHeight: 64,
    badgeStampSize: 52,
    mobileBadgeStampSize: 42,
  },

  /** Motor schema toys: trajectory, rotation, and constellation connections. */
  schemas: {
    trajectorySpeedMin: 420,
    trajectorySpeedMax: 650,
    trajectoryRestitution: 0.72,
    rotationSpeedRad: 18,
    centrifugalBoost: 140,
    constellationMaxDist: 340,
    constellationMinDist: 35,
    constellationMaxLinks: 2,
    constellationAnchorAgeMs: 3200,
  },

  /** The drawing sub-game. */
  drawing: {
    /** Brush width as a share of the screen's short side, with a floor. */
    brushFrac: 0.03,
    minBrushPx: 14,
    /** Gap between brush stamps, as a share of brush width. Lower = smoother. */
    spacingFrac: 0.25,
    /** A line drifts to the next palette colour over this many pixels. */
    colorEveryPx: 260,
    /** A moving finger plays a note every this many pixels. Higher = quieter. */
    noteEveryPx: 110,
    /** Key-press stickers, as a multiple of brush width. */
    stickerSize: 4,
    /**
     * Old drawing fades away so the screen never fills up and never needs
     * clearing: every `fadeEveryMs`, `fadeAlpha` of what's there is erased.
     * 250ms / 0.03 leaves a line about half as strong after 6s.
     */
    fadeEveryMs: 250,
    fadeAlpha: 0.03,
  },

  /** The bubbles sub-game: persistent targets that a finger or any key can pop. */
  bubbles: {
    /** How many bubbles float at once. Bedtime removes `nightFewer`, never below `minCount`. */
    desktopCount: 10,
    phoneCount: 6,
    compactCount: 7,
    nightFewer: 2,
    minCount: 4,
    /** Radius as a share of the screen's short side, clamped. Phones never go below 44 px. */
    minRadiusFrac: 0.12,
    minRadiusFloor: 44,
    minRadiusCeil: 60,
    maxRadiusFrac: 0.2,
    maxRadiusFloor: 66,
    maxRadiusCeil: 100,
    /** Rise speed in px per second (a random value in the range), before mood scaling. */
    riseMin: 30,
    riseMax: 52,
    /** Sideways sway: amplitude in px, and speed in radians per second. */
    swayMin: 10,
    swayMax: 26,
    swaySpeedMin: 0.5,
    swaySpeedMax: 1.1,
    /** Tap and sweep hit radius as a multiple of the bubble's radius. */
    hitSlop: 1.25,
    /** A popped bubble returns after this long (random in range), before tween timeScale. */
    respawnMinMs: 250,
    respawnMaxMs: 650,
    /** A popped bubble grows back in the part of the screen below this share of its height. */
    refillTopFrac: 0.3,
    growInMs: 320,
    /** Chance that a respawn is the single golden bubble. */
    goldenChance: 0.125,
    /** Pooled droplets per pop (Bedtime uses `nightDroplets`) and per golden star shower. */
    droplets: 6,
    nightDroplets: 4,
    goldenStars: 14,
    /** Baby bubbles per pop once the playground power is earned. */
    babyBubbles: 3,
    /** Bubbles fade out over this many px before reaching a keep-clear zone at the top. */
    zoneFadePx: 60,
    /** A bubble this faded or less cannot be popped. */
    minHitAlpha: 0.25,
  },

  /**
   * The loading splash in index.html. It stays up at least `minVisibleMs`
   * from page load so a quick load doesn't flash it, unless the child presses
   * something first, then fades out over `fadeMs`.
   */
  splash: {
    minVisibleMs: 1000,
    fadeMs: 450,
  },

  /**
   * Hold this key for `parentHoldMs` to open the grown-up panel. A toddler
   * mashes; they very rarely hold one specific key down for three full seconds.
   */
  parentEscape: {
    key: 'Escape',
    holdMs: 3000,
  },

  /**
   * A mood restyles whichever sub-game is running; the grown-up panel picks
   * one with `panelKey`. "Make bedtime calmer" or "brighter daytime colours"
   * lands here. Every mood must define the same fields.
   */
  moods: {
    /** The default. Bright and clear, but unhurried and never flashing. */
    daytime: {
      label: 'Daytime',
      panelKey: 'D',
      background: { top: 0xdcefff, bottom: 0xfdf3e1 },
      hintColor: '#7a86a8',
      /** Saturated but deep enough to read on a light sky. */
      palette: [0xe63946, 0xf77f00, 0xe0a800, 0x2a9d8f, 0x43aa52, 0x277da1, 0x7b2cbf, 0xd6336c],
      /** Multiplies every tween's speed. Below 1 is slower and floatier. */
      timeScale: 0.9,
      /**
       * Minimum ms between spawns. Faster input is dropped, so a mashed
       * keyboard settles into a steady rhythm instead of a flood.
       */
      minSpawnIntervalMs: 45,
      /** Draw a starry sky and a moon behind everything. */
      night: false,
      /** Relative weight for dinosaur and shark in the random rotation (each). */
      animalSpawnWeight: 1,
      audio: {
        volume: 0.24,
        wave: 'triangle',
        noteMs: 620,
        pianoMs: 1400,
        octaveShift: 0,
        /** Snappy, responsive attack. */
        attackMs: 12,
        /** Loudness of the fifth overtone on blips: a rich body. */
        harmonicGain: 0.25,
        /**
         * A soft "room": a small feedback-delay send on the synth. `wet` is the
         * send level, `delayMs` the first delay time, `feedback` the loop gain
         * (keep below 0.6 so the tail always dies out), `toneHz` the lowpass in
         * the loop (lower = darker tail).
         */
        room: { wet: 0.15, delayMs: 70, feedback: 0.38, toneHz: 4200 },
      },
      /** Scales burst speed, spin and floor bounce. */
      motion: { speedScale: 1, spinScale: 1, bounceScale: 1 },
      /** How long toys linger before fading. */
      decay: { glyphMs: 2600, shapeMs: 2200, rippleMs: 900 },
    },
    /** Dim, slow, low and quiet. Pastels on navy; nothing fast or loud. */
    bedtime: {
      label: 'Bedtime',
      panelKey: 'B',
      background: { top: 0x0b1030, bottom: 0x1d1747 },
      hintColor: '#4b5384',
      palette: [0xf4a7b9, 0xf6c28b, 0xf3e3a0, 0xa8e6cf, 0x9ad0ec, 0xb8b5ff, 0xd7bde2, 0x8fd3c7],
      timeScale: 0.5,
      minSpawnIntervalMs: 160,
      night: true,
      animalSpawnWeight: 1,
      audio: {
        volume: 0.13,
        wave: 'sine',
        noteMs: 1200,
        pianoMs: 2200,
        octaveShift: -1,
        /** A soft, pillowy swell with no clicking attack. */
        attackMs: 80,
        /** Nearly pure fundamental: whisper-quiet overtone. */
        harmonicGain: 0.04,
        /** A longer, darker, slightly wetter tail; the master volume is still lower. */
        room: { wet: 0.2, delayMs: 110, feedback: 0.5, toneHz: 1800 },
      },
      motion: { speedScale: 0.55, spinScale: 0.3, bounceScale: 0.35 },
      decay: { glyphMs: 3800, shapeMs: 3400, rippleMs: 1400 },
    },
  },
} as const

export type MoodName = keyof typeof CONFIG.moods
export type Mood = (typeof CONFIG.moods)[MoodName]

export type Config = typeof CONFIG
