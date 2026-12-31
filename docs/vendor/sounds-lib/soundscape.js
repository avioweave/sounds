/**
 * Ambient soundscape mixer for AvioWeave Sounds.
 *
 * Built entirely on `src/engine.js`'s synthesis primitives -- this file adds
 * no new audio engine, just a layering/crossfade layer on top of
 * `seamlessNoiseLoop`'s continuous, seam-safe noise beds. Checked
 * `avioweave/sound-forge` (a one-shot parametric synth with no concept of a
 * continuous bed or crossfade) and `avioweave/airwaves` (in-sim music
 * stations + a voice-over ducking envelope) before writing this: neither
 * has a reusable layering/crossfade mixer. Airwaves' `duckGainAt` linear-
 * ramp-envelope *pattern* is echoed here in `linearRampWeightAt` because
 * it's the right shape for this problem too, not because it's imported --
 * the two repos solve different problems (ducking one bed under a voice-
 * over vs. continuously blending several independent beds).
 *
 * Every layer here is 100% synthesized at playback time via `engine.js` --
 * no sampled audio files, matching the rest of this repo.
 */
import { seamlessNoiseLoop } from './engine.js';

/** Pure linear-ramp math, independent of any AudioParam, so crossfade
 * correctness can be asserted directly in tests (and so the mixer can
 * answer "what weight is this layer at right now" without querying the
 * real/mocked AudioParam, which doesn't record ramp history). Mirrors the
 * shape of `airwaves`'s `duckGainAt` envelope, adapted for a plain two-point
 * linear ramp between two independently-set layer weights rather than a
 * dip-and-recover duck. */
export function linearRampWeightAt(t, rampStart, rampDuration, fromWeight, toWeight) {
  if (rampDuration < 0) throw new Error('rampDuration must be >= 0');
  if (rampDuration === 0) return t < rampStart ? fromWeight : toWeight;
  if (t <= rampStart) return fromWeight;
  const rampEnd = rampStart + rampDuration;
  if (t >= rampEnd) return toWeight;
  const f = (t - rampStart) / rampDuration;
  return fromWeight + f * (toWeight - fromWeight);
}

/** Equal-sum crossfade weights for a simple A/B blend at `progress` (0..1):
 * `outgoing + incoming === 1` always holds, which is the "weights sum as
 * documented" behavior a consumer fading directly between two single beds
 * (rather than two multi-layer zones) can rely on. */
export function crossfadeProgressWeights(progress) {
  const p = Math.min(1, Math.max(0, progress));
  return { outgoing: 1 - p, incoming: p };
}

/**
 * Named continuous environmental beds. Each is a textural simplification
 * built from `seamlessNoiseLoop` with different filter/noise parameters --
 * this proves the layering/crossfade API with real, distinct-sounding beds;
 * it is not meant to be an exhaustive, hyper-realistic field-recording
 * stand-in (see AMBIENT-ROADMAP.md: "this proves the API, it doesn't need
 * to cover every AvioWeave scene type yet").
 */
export const LAYERS = [
  {
    id: 'wind-light',
    label: 'Wind, light breeze',
    category: 'wind',
    build: (ctx, destination, startTime) =>
      seamlessNoiseLoop(ctx, destination, {
        startTime,
        filterType: 'lowpass',
        filterFrequency: 500,
        filterQ: 0.6,
        gain: 0.22,
        noiseKind: 'pink',
        loopBufferSeconds: 3,
      }),
  },
  {
    id: 'wind-gusty',
    label: 'Wind, gusty',
    category: 'wind',
    build: (ctx, destination, startTime) =>
      seamlessNoiseLoop(ctx, destination, {
        startTime,
        filterType: 'bandpass',
        filterFrequency: 700,
        filterQ: 0.9,
        gain: 0.34,
        noiseKind: 'white',
        loopBufferSeconds: 2.5,
      }),
  },
  {
    id: 'crowd-distant',
    label: 'Crowd, distant murmur',
    category: 'crowd',
    build: (ctx, destination, startTime) =>
      seamlessNoiseLoop(ctx, destination, {
        startTime,
        filterType: 'bandpass',
        filterFrequency: 450,
        filterQ: 0.5,
        gain: 0.28,
        noiseKind: 'brown',
        loopBufferSeconds: 4,
      }),
  },
  {
    id: 'birds-daytime',
    label: 'Birds, daytime texture',
    category: 'wildlife',
    build: (ctx, destination, startTime) =>
      seamlessNoiseLoop(ctx, destination, {
        startTime,
        filterType: 'bandpass',
        filterFrequency: 2800,
        filterQ: 3,
        gain: 0.14,
        noiseKind: 'white',
        loopBufferSeconds: 1.6,
      }),
  },
  {
    id: 'water-flowing',
    label: 'Water, flowing stream',
    category: 'water',
    build: (ctx, destination, startTime) =>
      seamlessNoiseLoop(ctx, destination, {
        startTime,
        filterType: 'bandpass',
        filterFrequency: 1100,
        filterQ: 0.7,
        gain: 0.26,
        noiseKind: 'white',
        loopBufferSeconds: 2.2,
      }),
  },
  {
    id: 'midway-music-bleed',
    label: 'Midway music, muffled bleed',
    category: 'carnival',
    build: (ctx, destination, startTime) =>
      seamlessNoiseLoop(ctx, destination, {
        startTime,
        filterType: 'bandpass',
        filterFrequency: 220,
        filterQ: 4,
        gain: 0.3,
        noiseKind: 'pink',
        loopBufferSeconds: 3.5,
      }),
  },
  {
    id: 'barker-voice',
    label: 'Barker voice, occasional',
    category: 'carnival',
    build: (ctx, destination, startTime) =>
      seamlessNoiseLoop(ctx, destination, {
        startTime,
        filterType: 'bandpass',
        filterFrequency: 1200,
        filterQ: 2.2,
        gain: 0.16,
        noiseKind: 'white',
        loopBufferSeconds: 2.8,
      }),
  },
];

export function getLayer(id) {
  return LAYERS.find((layer) => layer.id === id);
}

/**
 * Named zone presets: a set of layer ids with target weights (0..1). These
 * are starting examples, not an exhaustive catalog -- see AMBIENT-ROADMAP.md.
 */
export const ZONES = [
  {
    id: 'carnival-midway',
    label: 'Carnival midway',
    layers: {
      'crowd-distant': 0.6,
      'midway-music-bleed': 0.45,
      'barker-voice': 0.22,
    },
  },
  {
    id: 'forest-trail',
    label: 'Forest trail',
    layers: {
      'wind-light': 0.4,
      'birds-daytime': 0.35,
      'water-flowing': 0.3,
    },
  },
];

export function getZone(id) {
  return ZONES.find((zone) => zone.id === id);
}

/**
 * Continuous crossfading ambient mixer. Each named layer is started at most
 * once per mixer instance (lazily, the first time its weight is set above
 * 0) and from then on only its gain is ramped -- the underlying oscillator/
 * buffer source is never retriggered or restarted, so `setLayer`/`setZone`
 * produce a true crossfade rather than a cut.
 */
export class SoundscapeMixer {
  constructor(ctx, destination, { rampTime = 1.5 } = {}) {
    this.ctx = ctx;
    this.destination = destination;
    this.rampTime = rampTime;
    /** @type {Map<string, {gainNode: any, nodes: any[], weight: number, rampStart: number, rampDuration: number, rampFrom: number, rampTo: number}>} */
    this.active = new Map();
    this.currentZoneId = null;
  }

  /** Current (ramp-aware) weight of a layer, whether or not it's active. */
  weightAt(name, t = this.ctx.currentTime) {
    const entry = this.active.get(name);
    if (!entry) return 0;
    return linearRampWeightAt(t, entry.rampStart, entry.rampDuration, entry.rampFrom, entry.rampTo);
  }

  /** Target weight most recently requested for a layer (post-ramp value). */
  getWeight(name) {
    return this.active.get(name)?.rampTo ?? 0;
  }

  /** Smoothly set (or start) a named layer's weight in [0, 1]. Starting a
   * previously-silent layer schedules its continuous bed from near-silence;
   * reducing an already-running layer to 0 leaves the source running
   * (silent) rather than stopping it, so it can fade back in instantly
   * without a retrigger click -- `stopAll()` is what actually tears sources
   * down. */
  setLayer(name, weight, { rampTime = this.rampTime } = {}) {
    const clamped = Math.min(1, Math.max(0, weight));
    const now = this.ctx.currentTime;
    let entry = this.active.get(name);

    if (!entry) {
      const layer = getLayer(name);
      if (!layer) throw new Error(`Unknown soundscape layer: ${name}`);
      const gainNode = this.ctx.createGain();
      gainNode.connect(this.destination);
      const { nodes } = layer.build(this.ctx, gainNode, now);
      entry = {
        gainNode,
        nodes,
        rampStart: now,
        rampDuration: 0,
        rampFrom: 0,
        rampTo: 0,
      };
      this.active.set(name, entry);
    }

    const currentWeight = linearRampWeightAt(now, entry.rampStart, entry.rampDuration, entry.rampFrom, entry.rampTo);
    entry.gainNode.gain.setValueAtTime(Math.max(currentWeight, 0.0001), now);
    entry.gainNode.gain.linearRampToValueAtTime(Math.max(clamped, 0.0001), now + rampTime);
    entry.rampStart = now;
    entry.rampDuration = rampTime;
    entry.rampFrom = currentWeight;
    entry.rampTo = clamped;
    return entry;
  }

  /** Crossfade to a named zone preset: layers the new zone wants are ramped
   * to their target weight, and any currently-active layer the new zone
   * doesn't use is ramped down to 0 -- all in the same `rampTime` window, so
   * it reads as one continuous crossfade rather than two separate steps. */
  setZone(zoneId, { rampTime = this.rampTime } = {}) {
    const zone = getZone(zoneId);
    if (!zone) throw new Error(`Unknown soundscape zone: ${zoneId}`);
    const wanted = new Set(Object.keys(zone.layers));

    for (const name of this.active.keys()) {
      if (!wanted.has(name)) this.setLayer(name, 0, { rampTime });
    }
    for (const [name, weight] of Object.entries(zone.layers)) {
      this.setLayer(name, weight, { rampTime });
    }
    this.currentZoneId = zoneId;
    return zone;
  }

  /** Stop and disconnect every active layer's real audio nodes. */
  stopAll() {
    for (const entry of this.active.values()) {
      for (const node of entry.nodes) {
        if (typeof node.stop === 'function') node.stop(this.ctx.currentTime);
        if (typeof node.disconnect === 'function') node.disconnect();
      }
      entry.gainNode.disconnect();
    }
    this.active.clear();
    this.currentZoneId = null;
  }
}
