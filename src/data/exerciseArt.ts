/**
 * Exercise illustrations, drawn for IronLog as tiny animated stick figures.
 *
 * Each drawing is a skeleton (joints joined by bones of fixed length) posed
 * twice: where the rep starts and where it turns around. Frames in between
 * are made by easing every bone's angle, never by sliding points, so arms
 * and legs keep their length through the whole movement. The renderer
 * (components/ExerciseFigure) turns the frames into an SVG that loops like
 * a GIF, coloured by the app theme, with no files to download.
 *
 * Coordinates: a 120 × 90 canvas, y grows downward, the floor is at y = 82.
 * Angles are absolute, in degrees: 0 points right, 90 down, -90 up, 180 left.
 * A bone turns from its start angle to its end angle the direct way, so
 * write the end angle past ±180 (e.g. 252 instead of -108) when the limb
 * should swing over the top.
 * Side views face right.
 */

export type Point = readonly [number, number]
export type Tone = 'frame' | 'body' | 'load'

interface RootJoint {
  /** Fixed position, unless a pose moves it with `roots`. */
  at: Point
}
interface ChildJoint {
  parent: string
  length: number
  /** A pose angle key, or a fixed angle in degrees. */
  angle: string | number
}
type JointSpec = RootJoint | ChildJoint

export interface Pose {
  angles: Record<string, number>
  roots?: Record<string, Point>
}

export type Part =
  /** A line through joints, e.g. shoulder → elbow → hand. */
  | { kind: 'line'; through: string[]; tone: Tone; width?: number }
  /** The head, continuing the line into `at`; `centered` puts it on the joint (top-down views). */
  | { kind: 'head'; at: string; centered?: boolean }
  /** A weight seen end-on: a dumbbell or barbell plate. */
  | { kind: 'disc'; at: string; radius: number }
  /** A dumbbell seen from the side; `across` is the bone it sits square to. */
  | { kind: 'dumbbell'; at: string; across: string }
  /** A short straight handle or pad centred on a joint. */
  | { kind: 'handle'; at: string; length: number; angle: number; tone?: Tone }
  /** A bar between two joints that overhangs both by `overhang`. */
  | { kind: 'bar'; from: string; to: string; overhang: number }
  /** A cable from a joint (or the midpoint of two) to a fixed pulley. */
  | { kind: 'cable'; from: string | [string, string]; to: string }

export interface ExerciseArt {
  description: string
  joints: Record<string, JointSpec>
  /** Where the rep starts. */
  from: Pose
  /** Where it turns around; only what changes. Omit for holds such as a plank. */
  to?: Partial<Pose>
  /** Drawn back to front. */
  parts: Part[]
  /** Static equipment: SVG path data drawn in the frame tone. */
  equipment: string[]
  /** One full rep, out and back. */
  durationMs?: number
}

/* ------------------------------------------------------------------ */
/* Skeletons                                                           */
/* ------------------------------------------------------------------ */

const BONES = { torso: 26, shoulder: 21, head: 7, upperArm: 13, forearm: 12, thigh: 17, shin: 17, foot: 6 }

/** Side view from the hips: torso, one arm, one leg. */
function sideFromHip(): Record<string, JointSpec> {
  return {
    hip: { at: [0, 0] },
    neck: { parent: 'hip', length: BONES.torso, angle: 'torso' },
    head: { parent: 'neck', length: BONES.head, angle: 'torso' },
    shoulder: { parent: 'hip', length: BONES.shoulder, angle: 'torso' },
    elbow: { parent: 'shoulder', length: BONES.upperArm, angle: 'upperArm' },
    hand: { parent: 'elbow', length: BONES.forearm, angle: 'forearm' },
    knee: { parent: 'hip', length: BONES.thigh, angle: 'thigh' },
    ankle: { parent: 'knee', length: BONES.shin, angle: 'shin' },
    toe: { parent: 'ankle', length: BONES.foot, angle: 'foot' },
  }
}

/** Side view built up from a planted foot, so the foot stays put while the body moves. */
function sideFromAnkle(): Record<string, JointSpec> {
  return {
    ankle: { at: [0, 0] },
    toe: { parent: 'ankle', length: BONES.foot, angle: 0 },
    knee: { parent: 'ankle', length: BONES.shin, angle: 'shin' },
    hip: { parent: 'knee', length: BONES.thigh, angle: 'thigh' },
    neck: { parent: 'hip', length: BONES.torso, angle: 'torso' },
    head: { parent: 'neck', length: BONES.head, angle: 'torso' },
    shoulder: { parent: 'hip', length: BONES.shoulder, angle: 'torso' },
    elbow: { parent: 'shoulder', length: BONES.upperArm, angle: 'upperArm' },
    hand: { parent: 'elbow', length: BONES.forearm, angle: 'forearm' },
  }
}

/** Front view: both arms and legs mirror each other. Angles are given for the figure's right side (viewer's left). */
function front(seated: boolean): Record<string, JointSpec> {
  const legs: Record<string, JointSpec> = seated
    ? {
        kneeL: { parent: 'hipL', length: 5, angle: 100 },
        ankleL: { parent: 'kneeL', length: 16, angle: 92 },
        kneeR: { parent: 'hipR', length: 5, angle: 80 },
        ankleR: { parent: 'kneeR', length: 16, angle: 88 },
      }
    : {
        kneeL: { parent: 'hipL', length: BONES.thigh, angle: 95 },
        ankleL: { parent: 'kneeL', length: BONES.shin, angle: 92 },
        kneeR: { parent: 'hipR', length: BONES.thigh, angle: 85 },
        ankleR: { parent: 'kneeR', length: BONES.shin, angle: 88 },
      }
  return {
    hip: { at: [0, 0] },
    neck: { parent: 'hip', length: BONES.torso, angle: -90 },
    head: { parent: 'neck', length: BONES.head, angle: -90 },
    chest: { parent: 'hip', length: 22, angle: -90 },
    shoulderL: { parent: 'chest', length: 8, angle: 180 },
    shoulderR: { parent: 'chest', length: 8, angle: 0 },
    elbowL: { parent: 'shoulderL', length: BONES.upperArm, angle: 'upperArm' },
    handL: { parent: 'elbowL', length: BONES.forearm, angle: 'forearm' },
    elbowR: { parent: 'shoulderR', length: BONES.upperArm, angle: 'upperArmR' },
    handR: { parent: 'elbowR', length: BONES.forearm, angle: 'forearmR' },
    hipL: { parent: 'hip', length: 4, angle: 180 },
    hipR: { parent: 'hip', length: 4, angle: 0 },
    ...legs,
  }
}

/** Mirrors the right-side arm angles onto the left side of a front view. */
function mirrored(angles: Record<string, number>): Record<string, number> {
  const mirror = (angle: number) => 180 - angle
  return {
    ...angles,
    upperArmR: mirror(angles.upperArm ?? 90),
    forearmR: mirror(angles.forearm ?? 90),
  }
}

const SIDE_PARTS: Part[] = [
  { kind: 'line', through: ['hip', 'knee', 'ankle', 'toe'], tone: 'body' },
  { kind: 'line', through: ['hip', 'neck'], tone: 'body' },
  { kind: 'head', at: 'neck' },
  { kind: 'line', through: ['shoulder', 'elbow', 'hand'], tone: 'body' },
]

const FRONT_PARTS: Part[] = [
  { kind: 'line', through: ['hipL', 'hipR'], tone: 'body' },
  { kind: 'line', through: ['hipL', 'kneeL', 'ankleL'], tone: 'body' },
  { kind: 'line', through: ['hipR', 'kneeR', 'ankleR'], tone: 'body' },
  { kind: 'line', through: ['hip', 'neck'], tone: 'body' },
  { kind: 'head', at: 'neck' },
  { kind: 'line', through: ['handL', 'elbowL', 'shoulderL', 'shoulderR', 'elbowR', 'handR'], tone: 'body' },
]

const FLOOR = 'M8 82 H112'

/* ------------------------------------------------------------------ */
/* Drawings                                                            */
/* ------------------------------------------------------------------ */

export const EXERCISE_ART: Record<string, ExerciseArt> = {
  'press-machine': {
    description: 'Seated machine chest press: push the handles forward until the arms are straight',
    joints: { ...sideFromHip(), pivot: { at: [100, 26] } },
    from: { roots: { hip: [36, 62] }, angles: { torso: -98, thigh: 0, shin: 88, foot: 0, upperArm: 160, forearm: -12 } },
    to: { angles: { upperArm: 4, forearm: 0 } },
    parts: [
      { kind: 'cable', from: 'hand', to: 'pivot' },
      ...SIDE_PARTS,
      { kind: 'handle', at: 'hand', length: 10, angle: 90 },
    ],
    equipment: ['M24 64 H54', 'M29 64 L25 38', 'M40 64 V82', 'M100 18 V82', FLOOR],
  },

  'press-incline': {
    description: 'Incline dumbbell press: press the weights up from the chest to straight arms',
    joints: sideFromHip(),
    from: { roots: { hip: [64, 64] }, angles: { torso: -142, thigh: 0, shin: 72, foot: 0, upperArm: 118, forearm: -82 } },
    to: { angles: { upperArm: -88, forearm: -90 } },
    parts: [...SIDE_PARTS, { kind: 'disc', at: 'hand', radius: 4.5 }],
    equipment: ['M68 68 L40 46', 'M66 68 H76', 'M46 52 V82', 'M70 68 V82', FLOOR],
  },

  fly: {
    description: 'Pec deck, seen from above: elbows soft, bring the pads together in front of the chest',
    // Top-down: the figure faces up the screen with its back against the pad.
    joints: {
      chest: { at: [60, 58] },
      shoulderL: { parent: 'chest', length: 11, angle: 180 },
      shoulderR: { parent: 'chest', length: 11, angle: 0 },
      elbowL: { parent: 'shoulderL', length: 15, angle: 'upperArm' },
      handL: { parent: 'elbowL', length: 12, angle: 'forearm' },
      elbowR: { parent: 'shoulderR', length: 15, angle: 'upperArmR' },
      handR: { parent: 'elbowR', length: 12, angle: 'forearmR' },
    },
    from: { angles: mirrored({ upperArm: 182, forearm: -112 }) },
    to: { angles: mirrored({ upperArm: 296, forearm: -84 }) },
    parts: [
      { kind: 'line', through: ['handL', 'elbowL', 'shoulderL', 'shoulderR', 'elbowR', 'handR'], tone: 'body' },
      { kind: 'head', at: 'chest', centered: true },
      { kind: 'handle', at: 'handL', length: 10, angle: 90, tone: 'load' },
      { kind: 'handle', at: 'handR', length: 10, angle: 90, tone: 'load' },
    ],
    equipment: ['M46 68 H74', 'M60 68 V80'],
  },

  pulldown: {
    description: 'Lat pulldown: pull the bar down to the upper chest',
    joints: { ...front(true), pulley: { at: [60, 5] } },
    from: { roots: { hip: [60, 62] }, angles: mirrored({ upperArm: -118, forearm: -98 }) },
    to: { angles: mirrored({ upperArm: -210, forearm: -60 }) },
    parts: [
      { kind: 'cable', from: ['handL', 'handR'], to: 'pulley' },
      ...FRONT_PARTS,
      { kind: 'bar', from: 'handL', to: 'handR', overhang: 7 },
    ],
    equipment: ['M44 64 H76', 'M46 60 H74', 'M60 64 V82', 'M30 5 H90', FLOOR],
  },

  row: {
    description: 'Seated cable row: pull the handle to the stomach, chest up',
    joints: { ...sideFromHip(), pulley: { at: [104, 50] } },
    from: { roots: { hip: [38, 68] }, angles: { torso: -72, thigh: -8, shin: 14, foot: -75, upperArm: 8, forearm: 4 } },
    to: { angles: { torso: -96, upperArm: 150, forearm: 2 } },
    parts: [
      { kind: 'cable', from: 'hand', to: 'pulley' },
      ...SIDE_PARTS,
      { kind: 'handle', at: 'hand', length: 9, angle: 90 },
    ],
    equipment: ['M26 70 H50', 'M38 70 V82', 'M80 54 V74', 'M104 30 V82', FLOOR],
  },

  'row-chest-supported': {
    description: 'Chest-supported row: chest on the pad, row the weights up to the hips',
    joints: sideFromAnkle(),
    from: { roots: { ankle: [40, 81] }, angles: { shin: -95, thigh: -82, torso: -38, upperArm: 92, forearm: 90 } },
    to: { angles: { upperArm: 162, forearm: 92 } },
    parts: [...SIDE_PARTS, { kind: 'disc', at: 'hand', radius: 4.5 }],
    equipment: ['M50 47 L64 36', 'M57 42 L70 82', FLOOR],
  },

  'press-overhead': {
    description: 'Seated shoulder press: press the weights from the shoulders to overhead',
    joints: front(true),
    from: { roots: { hip: [60, 62] }, angles: mirrored({ upperArm: 162, forearm: -86 }) },
    to: { angles: mirrored({ upperArm: 252, forearm: -94 }) },
    parts: [
      ...FRONT_PARTS,
      { kind: 'handle', at: 'handL', length: 11, angle: 0, tone: 'load' },
      { kind: 'handle', at: 'handR', length: 11, angle: 0, tone: 'load' },
    ],
    equipment: ['M46 64 H74', 'M60 64 V82', FLOOR],
  },

  'raise-lateral': {
    description: 'Lateral raise: lift the arms out to the sides to shoulder height',
    joints: front(false),
    from: { roots: { hip: [60, 47] }, angles: mirrored({ upperArm: 104, forearm: 98 }) },
    to: { angles: mirrored({ upperArm: 178, forearm: 172 }) },
    parts: [...FRONT_PARTS, { kind: 'disc', at: 'handL', radius: 3.5 }, { kind: 'disc', at: 'handR', radius: 3.5 }],
    equipment: [FLOOR],
  },

  'reverse-fly': {
    description: 'Reverse pec deck, seen from above: sweep straight arms back and out to the sides',
    // Top-down: the figure faces up the screen, chest against the pad.
    joints: {
      chest: { at: [60, 60] },
      shoulderL: { parent: 'chest', length: 11, angle: 180 },
      shoulderR: { parent: 'chest', length: 11, angle: 0 },
      handL: { parent: 'shoulderL', length: 27, angle: 'arm' },
      handR: { parent: 'shoulderR', length: 27, angle: 'armR' },
    },
    from: { angles: { arm: -77, armR: -103 } },
    to: { angles: { arm: -182, armR: 2 } },
    parts: [
      { kind: 'line', through: ['handL', 'shoulderL', 'shoulderR', 'handR'], tone: 'body' },
      { kind: 'head', at: 'chest', centered: true },
      { kind: 'handle', at: 'handL', length: 9, angle: 90, tone: 'load' },
      { kind: 'handle', at: 'handR', length: 9, angle: 90, tone: 'load' },
    ],
    equipment: ['M50 50 H70', 'M60 50 V40'],
  },

  pushdown: {
    description: 'Triceps pushdown: elbows pinned at the sides, push the handle down to straight arms',
    joints: { ...sideFromAnkle(), pulley: { at: [88, 10] } },
    from: { roots: { ankle: [54, 81] }, angles: { shin: -92, thigh: -88, torso: -80, upperArm: 94, forearm: -32 } },
    to: { angles: { forearm: 82 } },
    parts: [
      { kind: 'cable', from: 'hand', to: 'pulley' },
      ...SIDE_PARTS,
      { kind: 'handle', at: 'hand', length: 9, angle: 0 },
    ],
    equipment: ['M98 6 V82', 'M98 10 H86', FLOOR],
  },

  'overhead-extension': {
    description: 'Overhead cable triceps extension: facing away from the cable, straighten the arms overhead',
    joints: {
      ...sideFromAnkle(),
      knee2: { parent: 'hip', length: BONES.thigh, angle: 'thigh2' },
      ankle2: { parent: 'knee2', length: BONES.shin, angle: 'shin2' },
      pulley: { at: [12, 22] },
    },
    from: {
      roots: { ankle: [62, 81] },
      angles: { shin: -96, thigh: -112, torso: -66, upperArm: -58, forearm: 165, thigh2: 112, shin2: 102 },
    },
    to: { angles: { forearm: 310 } },
    parts: [
      { kind: 'cable', from: 'hand', to: 'pulley' },
      { kind: 'line', through: ['hip', 'knee2', 'ankle2'], tone: 'body' },
      ...SIDE_PARTS,
      { kind: 'handle', at: 'hand', length: 8, angle: 90 },
    ],
    equipment: ['M8 10 V82', FLOOR],
  },

  curl: {
    description: 'Biceps curl: elbow still, curl the weight up to the shoulder',
    joints: sideFromAnkle(),
    from: { roots: { ankle: [56, 81] }, angles: { shin: -91, thigh: -89, torso: -90, upperArm: 74, forearm: 80 } },
    to: { angles: { upperArm: 80, forearm: -72 } },
    parts: [...SIDE_PARTS, { kind: 'disc', at: 'hand', radius: 4 }],
    equipment: [FLOOR],
  },

  'curl-hammer': {
    description: 'Hammer curl: thumbs up, curl the dumbbell to the shoulder',
    joints: sideFromAnkle(),
    from: { roots: { ankle: [56, 81] }, angles: { shin: -91, thigh: -89, torso: -90, upperArm: 74, forearm: 80 } },
    to: { angles: { upperArm: 80, forearm: -72 } },
    parts: [...SIDE_PARTS, { kind: 'dumbbell', at: 'hand', across: 'hand' }],
    equipment: [FLOOR],
  },

  'leg-press': {
    description: 'Leg press: push the platform up the sled until the knees are almost straight',
    joints: { ...sideFromHip(), sole: { parent: 'ankle', length: 4, angle: -40 } },
    from: {
      roots: { hip: [40, 68] },
      angles: { torso: -152, thigh: -72, shin: 8, foot: -125, upperArm: 70, forearm: 10 },
    },
    to: { angles: { thigh: -30, shin: -40 } },
    parts: [...SIDE_PARTS, { kind: 'handle', at: 'sole', length: 18, angle: 50, tone: 'load' }],
    equipment: ['M44 72 L14 56', 'M44 72 H54', 'M30 66 V82', 'M66 68 L110 24', 'M66 68 V82', FLOOR],
  },

  squat: {
    description: 'Squat: sit the hips back and down, then stand up',
    joints: { ...sideFromAnkle(), barbell: { parent: 'shoulder', length: 5, angle: 180 } },
    from: { roots: { ankle: [54, 81] }, angles: { shin: -92, thigh: -88, torso: -88, upperArm: 140, forearm: -40 } },
    to: { angles: { shin: -58, thigh: 178, torso: -48, upperArm: 160, forearm: -10 } },
    parts: [...SIDE_PARTS, { kind: 'disc', at: 'barbell', radius: 5 }],
    equipment: [FLOOR],
    durationMs: 2800,
  },

  hinge: {
    description: 'Romanian deadlift: push the hips back with a flat back, bar close to the legs',
    joints: sideFromAnkle(),
    from: { roots: { ankle: [50, 81] }, angles: { shin: -92, thigh: -88, torso: -88, upperArm: 92, forearm: 90 } },
    to: { angles: { shin: -84, thigh: -104, torso: -12, upperArm: 88, forearm: 88 } },
    parts: [...SIDE_PARTS, { kind: 'disc', at: 'hand', radius: 6 }],
    equipment: [FLOOR],
    durationMs: 2800,
  },

  'split-squat': {
    description: 'Bulgarian split squat: rear foot on a bench, lower straight down on the front leg',
    joints: {
      ...sideFromAnkle(),
      knee2: { parent: 'hip', length: BONES.thigh, angle: 'thigh2' },
      ankle2: { parent: 'knee2', length: BONES.shin, angle: 'shin2' },
    },
    from: {
      roots: { ankle: [64, 81] },
      angles: { shin: -86, thigh: -104, torso: -88, upperArm: 92, forearm: 90, thigh2: 112, shin2: 158 },
    },
    to: { angles: { shin: -70, thigh: -168, torso: -84, thigh2: 98, shin2: 210 } },
    parts: [
      { kind: 'line', through: ['hip', 'knee2', 'ankle2'], tone: 'body' },
      ...SIDE_PARTS,
      { kind: 'disc', at: 'hand', radius: 4 },
    ],
    equipment: ['M18 68 H40', 'M22 68 V82', 'M36 68 V82', FLOOR],
    durationMs: 2800,
  },

  'knee-extension': {
    description: 'Leg extension: straighten the knees to lift the pad',
    joints: { ...sideFromHip(), pad: { parent: 'ankle', length: 3, angle: 'padDir' } },
    from: {
      roots: { hip: [40, 58] },
      angles: { torso: -96, thigh: 0, shin: 92, foot: 0, upperArm: 96, forearm: 30, padDir: 0 },
    },
    to: { angles: { shin: 2, foot: -90, padDir: -90 } },
    parts: [{ kind: 'line', through: ['knee', 'pad'], tone: 'frame' }, ...SIDE_PARTS, { kind: 'disc', at: 'pad', radius: 3.5 }],
    equipment: ['M26 60 H58', 'M29 60 L26 30', 'M40 60 V82', FLOOR],
  },

  'knee-curl': {
    description: 'Seated leg curl: thighs held down, bend the knees to pull the pad under the seat',
    joints: { ...sideFromHip(), pad: { parent: 'ankle', length: 3, angle: 'padDir' } },
    from: {
      roots: { hip: [40, 58] },
      angles: { torso: -96, thigh: 0, shin: 4, foot: -86, upperArm: 96, forearm: 30, padDir: 90 },
    },
    to: { angles: { shin: 118, foot: 30, padDir: 30 } },
    parts: [...SIDE_PARTS, { kind: 'disc', at: 'pad', radius: 3.5 }],
    equipment: ['M26 60 H58', 'M29 60 L26 30', 'M40 60 V82', 'M46 54 H58', 'M52 54 V46', FLOOR],
  },

  'calf-raise': {
    description: 'Standing calf raise: balls of the feet on a step, rise up onto the toes',
    joints: {
      toe: { at: [0, 0] },
      ankle: { parent: 'toe', length: BONES.foot, angle: 'foot' },
      knee: { parent: 'ankle', length: 15, angle: -91 },
      hip: { parent: 'knee', length: 15, angle: -89 },
      neck: { parent: 'hip', length: 23, angle: -90 },
      head: { parent: 'neck', length: 6, angle: -90 },
      shoulder: { parent: 'hip', length: 18.5, angle: -90 },
      elbow: { parent: 'shoulder', length: 11.5, angle: 76 },
      hand: { parent: 'elbow', length: 11, angle: 86 },
    },
    from: { roots: { toe: [62, 72] }, angles: { foot: 148 } },
    to: { angles: { foot: 232 } },
    parts: [
      { kind: 'line', through: ['toe', 'ankle', 'knee', 'hip'], tone: 'body' },
      { kind: 'line', through: ['hip', 'neck'], tone: 'body' },
      { kind: 'head', at: 'neck' },
      { kind: 'line', through: ['shoulder', 'elbow', 'hand'], tone: 'body' },
      { kind: 'disc', at: 'hand', radius: 4 },
    ],
    equipment: ['M60 72 H92 V82 M60 72 V82', FLOOR],
    durationMs: 2000,
  },

  plank: {
    description: 'Plank: forearms down, body straight from head to heels, hold',
    joints: {
      elbow: { at: [80, 81] },
      hand: { parent: 'elbow', length: BONES.forearm, angle: 0 },
      shoulder: { parent: 'elbow', length: BONES.upperArm, angle: -90 },
      hip: { parent: 'shoulder', length: BONES.shoulder, angle: 'body' },
      neck: { parent: 'shoulder', length: 5, angle: 'bodyFwd' },
      knee: { parent: 'hip', length: BONES.thigh, angle: 'body' },
      ankle: { parent: 'knee', length: BONES.shin, angle: 'body' },
      toe: { parent: 'ankle', length: 5, angle: 95 },
    },
    from: { angles: { body: 167, bodyFwd: -13 } },
    parts: [
      { kind: 'line', through: ['toe', 'ankle', 'knee', 'hip', 'shoulder', 'neck'], tone: 'body' },
      { kind: 'head', at: 'neck' },
      { kind: 'line', through: ['shoulder', 'elbow', 'hand'], tone: 'body' },
    ],
    equipment: [FLOOR],
  },

  crunch: {
    description: 'Kneeling cable crunch: hold the rope by the head and curl the chest down',
    joints: {
      knee: { at: [48, 81] },
      ankle: { parent: 'knee', length: BONES.shin, angle: 180 },
      hip: { parent: 'knee', length: BONES.thigh, angle: -88 },
      neck: { parent: 'hip', length: BONES.torso, angle: 'torso' },
      shoulder: { parent: 'hip', length: BONES.shoulder, angle: 'torso' },
      elbow: { parent: 'shoulder', length: BONES.upperArm, angle: 'upperArm' },
      hand: { parent: 'elbow', length: BONES.forearm, angle: 'forearm' },
      pulley: { at: [90, 8] },
    },
    from: { angles: { torso: -88, upperArm: -38, forearm: -168 } },
    to: { angles: { torso: 2, upperArm: 70, forearm: -78 } },
    parts: [
      { kind: 'cable', from: 'hand', to: 'pulley' },
      { kind: 'line', through: ['ankle', 'knee', 'hip', 'neck'], tone: 'body' },
      { kind: 'head', at: 'neck' },
      { kind: 'line', through: ['shoulder', 'elbow', 'hand'], tone: 'body' },
      { kind: 'handle', at: 'hand', length: 7, angle: 90 },
    ],
    equipment: ['M98 4 V82', 'M98 8 H88', FLOOR],
  },
}

/* ------------------------------------------------------------------ */
/* Geometry                                                            */
/* ------------------------------------------------------------------ */

export const HEAD_RADIUS = 6

function solve(art: ExerciseArt, angles: Record<string, number>, roots: Record<string, Point>) {
  const positions = new Map<string, Point>()
  const boneAngles = new Map<string, number>()

  const place = (id: string): Point => {
    const known = positions.get(id)
    if (known) return known
    const spec = art.joints[id]
    if (!spec) throw new Error(`IronLog art: unknown joint "${id}"`)
    let point: Point
    if ('at' in spec) {
      point = roots[id] ?? spec.at
    } else {
      const base = place(spec.parent)
      const degrees = typeof spec.angle === 'number' ? spec.angle : (angles[spec.angle] ?? 0)
      const radians = (degrees * Math.PI) / 180
      point = [base[0] + spec.length * Math.cos(radians), base[1] + spec.length * Math.sin(radians)]
      boneAngles.set(id, degrees)
    }
    positions.set(id, point)
    return point
  }

  for (const id of Object.keys(art.joints)) place(id)
  return { positions, boneAngles }
}

const round = (value: number) => Math.round(value * 10) / 10

function lineData(points: readonly Point[]): string {
  return points.map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${round(x)} ${round(y)}`).join(' ')
}

function segment(center: Point, length: number, degrees: number): string {
  const radians = (degrees * Math.PI) / 180
  const dx = (Math.cos(radians) * length) / 2
  const dy = (Math.sin(radians) * length) / 2
  return lineData([
    [center[0] - dx, center[1] - dy],
    [center[0] + dx, center[1] + dy],
  ])
}

/** One drawable element and what it looks like in each frame. */
export type ArtShape =
  /** `ground` marks the floor line, which may run off the edges of a cropped view. */
  | { type: 'path'; tone: Tone; width: number; frames: string[]; ground?: boolean }
  | { type: 'circle'; tone: Tone; filled: boolean; radius: number; frames: Point[] }

/** Eased 0 → 1 → 0 over one rep: slow at both ends like a controlled lift. */
function phase(frame: number, count: number): number {
  return (1 - Math.cos((2 * Math.PI * frame) / count)) / 2
}

/**
 * Builds every shape of a drawing across `count` frames of one rep (the last
 * frame equals the first, so it loops seamlessly). With `count` 1 the
 * drawing is still, at the turnaround pose.
 */
export function buildArt(art: ExerciseArt, count = 24): ArtShape[] {
  const still = !art.to || count <= 1
  const frameCount = still ? 1 : count + 1
  const poses = Array.from({ length: frameCount }, (_, index) => {
    const t = still ? (art.to ? 1 : 0) : phase(index, count)
    const angles: Record<string, number> = { ...art.from.angles }
    for (const [key, target] of Object.entries(art.to?.angles ?? {})) {
      const start = art.from.angles[key] ?? target
      angles[key] = start + (target - start) * t
    }
    const roots: Record<string, Point> = { ...art.from.roots }
    for (const [key, target] of Object.entries(art.to?.roots ?? {})) {
      const start = art.from.roots?.[key] ?? target
      roots[key] = [start[0] + (target[0] - start[0]) * t, start[1] + (target[1] - start[1]) * t]
    }
    return solve(art, angles, roots)
  })

  const at = (pose: (typeof poses)[number], id: string) => pose.positions.get(id) as Point
  const shapes: ArtShape[] = art.equipment.map((data) => ({
    type: 'path',
    tone: 'frame',
    width: 2.6,
    frames: [data],
    ground: data === FLOOR,
  }))

  for (const part of art.parts) {
    switch (part.kind) {
      case 'line':
        shapes.push({
          type: 'path',
          tone: part.tone,
          width: part.width ?? (part.tone === 'body' ? 3.4 : 2.6),
          frames: poses.map((pose) => lineData(part.through.map((id) => at(pose, id)))),
        })
        break
      case 'head':
        shapes.push({
          type: 'circle',
          tone: 'body',
          filled: false,
          radius: HEAD_RADIUS,
          frames: poses.map((pose) => {
            // The head sits on the neck, continuing the line of the body.
            const neck = at(pose, part.at)
            if (part.centered) return neck
            const spec = art.joints[part.at]
            const parentId = spec && 'parent' in spec ? spec.parent : null
            const base = parentId ? at(pose, parentId) : [neck[0], neck[1] + 1]
            const dx = neck[0] - base[0]
            const dy = neck[1] - base[1]
            const length = Math.hypot(dx, dy) || 1
            const reach = HEAD_RADIUS + 1
            return [neck[0] + (dx / length) * reach, neck[1] + (dy / length) * reach] as Point
          }),
        })
        break
      case 'disc':
        shapes.push({ type: 'circle', tone: 'load', filled: true, radius: part.radius, frames: poses.map((pose) => at(pose, part.at)) })
        break
      case 'dumbbell':
        shapes.push({
          type: 'path',
          tone: 'load',
          width: 3,
          frames: poses.map((pose) => {
            const center = at(pose, part.at)
            const axis = (pose.boneAngles.get(part.across) ?? 0) + 90
            const radians = (axis * Math.PI) / 180
            const ends = [-5, 5].map((offset) => [center[0] + Math.cos(radians) * offset, center[1] + Math.sin(radians) * offset] as Point)
            return [segment(center, 10, axis), ...ends.map((end) => segment(end, 7, axis + 90))].join(' ')
          }),
        })
        break
      case 'handle':
        shapes.push({
          type: 'path',
          tone: part.tone ?? 'load',
          width: 3,
          frames: poses.map((pose) => segment(at(pose, part.at), part.length, part.angle)),
        })
        break
      case 'bar':
        shapes.push({
          type: 'path',
          tone: 'load',
          width: 3,
          frames: poses.map((pose) => {
            const [a, b] = [at(pose, part.from), at(pose, part.to)]
            const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
            const ux = (b[0] - a[0]) / length
            const uy = (b[1] - a[1]) / length
            const start: Point = [a[0] - ux * part.overhang, a[1] - uy * part.overhang]
            const end: Point = [b[0] + ux * part.overhang, b[1] + uy * part.overhang]
            return `${lineData([start, end])} ${segment(start, 7, 90)} ${segment(end, 7, 90)}`
          }),
        })
        break
      case 'cable':
        shapes.push({
          type: 'path',
          tone: 'frame',
          width: 1.4,
          frames: poses.map((pose) => {
            const from: Point = Array.isArray(part.from)
              ? [
                  (at(pose, part.from[0])[0] + at(pose, part.from[1])[0]) / 2,
                  (at(pose, part.from[0])[1] + at(pose, part.from[1])[1]) / 2,
                ]
              : at(pose, part.from)
            return lineData([from, at(pose, part.to)])
          }),
        })
        break
    }
  }
  return shapes
}

/**
 * The smallest view box that holds the whole movement (every frame) plus a
 * margin, ignoring the floor. Cropping to it makes each figure fill its frame
 * instead of floating small in an empty canvas.
 */
export function artViewBox(shapes: readonly ArtShape[], margin = 6): string {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  const include = (x: number, y: number, pad: number) => {
    minX = Math.min(minX, x - pad)
    minY = Math.min(minY, y - pad)
    maxX = Math.max(maxX, x + pad)
    maxY = Math.max(maxY, y + pad)
  }
  for (const shape of shapes) {
    if (shape.type === 'circle') {
      for (const [x, y] of shape.frames) include(x, y, shape.radius + 1.5)
    } else if (!shape.ground) {
      // Path data here only uses M, L, H and V commands.
      for (const data of shape.frames) {
        let x = 0
        let y = 0
        for (const [, type, a, b] of data.matchAll(/([MLHV])\s*(-?[\d.]+)(?:\s+(-?[\d.]+))?/g)) {
          if (type === 'H') x = Number(a)
          else if (type === 'V') y = Number(a)
          else [x, y] = [Number(a), Number(b)]
          include(x, y, shape.width / 2)
        }
      }
    }
  }
  if (!Number.isFinite(minX)) return '0 0 120 90'
  // Keep the floor in view when the figure stands on it.
  if (shapes.some((shape) => shape.type === 'path' && shape.ground)) maxY = Math.max(maxY, 84)
  const round1 = (value: number) => Math.round(value * 10) / 10
  return [minX - margin, minY - margin, maxX - minX + 2 * margin, Math.min(maxY + margin, 90) - (minY - margin)]
    .map(round1)
    .join(' ')
}
