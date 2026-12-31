/**
 * Core Web Audio synthesis primitives for AvioWeave Sounds.
 *
 * Everything here is pure-synthesis: oscillators, filtered noise, and
 * envelopes built from a small `AudioContextLike` surface (the real
 * `AudioContext`/`OfflineAudioContext` satisfy it; tests use a plain-object
 * mock, see test/support/mock-audio-context.js). No sampled audio files are
 * read or shipped anywhere in this repo -- every sound is generated at
 * playback time.
 *
 * Each builder below takes `(ctx, destination, options)`, schedules nodes
 * starting at `options.startTime` (default `ctx.currentTime`), and returns
 * `{ nodes, duration }` so callers/tests can inspect what was built.
 */

/** Generates an in-memory noise buffer. No file I/O -- the samples are
 * computed here with Math.random() each call. */
export function createNoiseBuffer(ctx, durationSeconds, kind = 'white') {
  const sampleRate = ctx.sampleRate || 44100;
  const length = Math.max(1, Math.round(durationSeconds * sampleRate));
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  let lastOut = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    if (kind === 'pink') {
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = lastOut * 3.5;
    } else if (kind === 'brown') {
      lastOut = (lastOut + 0.04 * white) / 1.02;
      data[i] = lastOut * 6;
    } else {
      data[i] = white;
    }
  }
  return buffer;
}

function connect(...nodes) {
  for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
  return nodes;
}

/** A single enveloped oscillator tone -- the base for warning tones, cabin
 * chime notes, switch-click pitch, etc. */
export function toneBeep(ctx, destination, options = {}) {
  const {
    startTime = ctx.currentTime,
    frequency = 880,
    endFrequency = null,
    duration = 0.15,
    type = 'square',
    gain = 0.25,
    attack = 0.005,
    release = 0.05,
  } = options;

  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, startTime);
  if (endFrequency !== null) {
    osc.frequency.linearRampToValueAtTime(endFrequency, startTime + duration);
  }

  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(0.0001, startTime);
  gainNode.gain.linearRampToValueAtTime(gain, startTime + attack);
  gainNode.gain.setValueAtTime(gain, Math.max(startTime + attack, startTime + duration - release));
  gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  connect(osc, gainNode, destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);

  return { nodes: [osc, gainNode], duration };
}

/** Repeated beeps with a gap -- stall horns, master caution, gear warning. */
export function pulseBeeps(ctx, destination, options = {}) {
  const { startTime = ctx.currentTime, count = 3, gap = 0.12, ...beepOptions } = options;
  const nodes = [];
  let t = startTime;
  const beepDuration = beepOptions.duration ?? 0.15;
  for (let i = 0; i < count; i++) {
    const result = toneBeep(ctx, destination, { ...beepOptions, startTime: t, duration: beepDuration });
    nodes.push(...result.nodes);
    t += beepDuration + gap;
  }
  const duration = t - gap - startTime + beepDuration * 0;
  return { nodes, duration: Math.max(duration, beepDuration) };
}

/** A short burst of filtered noise -- clicks, clunks, impacts, door latches. */
export function noiseBurst(ctx, destination, options = {}) {
  const {
    startTime = ctx.currentTime,
    duration = 0.3,
    filterType = 'lowpass',
    filterFrequency = 800,
    filterQ = 1,
    gain = 0.6,
    noiseKind = 'white',
  } = options;

  const buffer = createNoiseBuffer(ctx, duration, noiseKind);
  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(filterFrequency, startTime);
  if (filter.Q) filter.Q.setValueAtTime(filterQ, startTime);

  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(0.0001, startTime);
  gainNode.gain.linearRampToValueAtTime(gain, startTime + Math.min(0.01, duration / 4));
  gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  connect(source, filter, gainNode, destination);
  source.start(startTime);
  source.stop(startTime + duration + 0.02);

  return { nodes: [source, filter, gainNode], duration };
}

/** Continuous filtered noise for a fixed demo window -- wind, rotor wash,
 * balloon burner roar. `source.loop = true` so it would keep going forever
 * in a real browser; the `stop()` call bounds it for the caller's
 * `duration` so the demo page and tests both get a predictable length. */
export function filteredNoiseLoop(ctx, destination, options = {}) {
  const {
    startTime = ctx.currentTime,
    duration = 2,
    filterType = 'lowpass',
    filterFrequency = 400,
    filterQ = 0.7,
    gain = 0.3,
    noiseKind = 'pink',
    loopBufferSeconds = 1,
  } = options;

  const buffer = createNoiseBuffer(ctx, loopBufferSeconds, noiseKind);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(filterFrequency, startTime);
  if (filter.Q) filter.Q.setValueAtTime(filterQ, startTime);

  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(0.0001, startTime);
  gainNode.gain.linearRampToValueAtTime(gain, startTime + 0.15);
  gainNode.gain.setValueAtTime(gain, startTime + Math.max(0.15, duration - 0.2));
  gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  connect(source, filter, gainNode, destination);
  source.start(startTime);
  source.stop(startTime + duration + 0.02);

  return { nodes: [source, filter, gainNode], duration };
}

/** A low rumbling engine tone: sawtooth oscillator through a lowpass filter,
 * layered with a thin noise bed. Used for idle/cruise sustain; start and
 * shutdown events add a frequency ramp on top via `rampTo`. */
export function engineRumble(ctx, destination, options = {}) {
  const {
    startTime = ctx.currentTime,
    duration = 2,
    baseFrequency = 60,
    rampTo = null,
    gain = 0.4,
    noiseGain = 0.12,
    filterFrequency = 500,
    type = 'sawtooth',
  } = options;

  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(baseFrequency, startTime);
  if (rampTo !== null) {
    osc.frequency.linearRampToValueAtTime(rampTo, startTime + duration);
  }

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(filterFrequency, startTime);

  const oscGain = ctx.createGain();
  oscGain.gain.setValueAtTime(0.0001, startTime);
  oscGain.gain.linearRampToValueAtTime(gain, startTime + 0.2);
  oscGain.gain.setValueAtTime(gain, startTime + Math.max(0.2, duration - 0.3));
  oscGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  connect(osc, filter, oscGain, destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);

  const noise = noiseBurst(ctx, destination, {
    startTime,
    duration,
    filterType: 'bandpass',
    filterFrequency: baseFrequency * 4,
    gain: noiseGain,
    noiseKind: 'brown',
  });

  return { nodes: [osc, filter, oscGain, ...noise.nodes], duration };
}

/** Two sequential notes, e.g. the classic cabin "bing-bong" chime. */
export function twoToneChime(ctx, destination, options = {}) {
  const {
    startTime = ctx.currentTime,
    firstFrequency = 784,
    secondFrequency = 659,
    noteDuration = 0.35,
    gap = 0.05,
    gain = 0.3,
    type = 'sine',
  } = options;

  const first = toneBeep(ctx, destination, { startTime, frequency: firstFrequency, duration: noteDuration, type, gain, release: 0.15 });
  const second = toneBeep(ctx, destination, {
    startTime: startTime + noteDuration + gap,
    frequency: secondFrequency,
    duration: noteDuration,
    type,
    gain,
    release: 0.15,
  });
  const duration = noteDuration + gap + noteDuration;
  return { nodes: [...first.nodes, ...second.nodes], duration };
}

/** A sharp, very short click -- relay/switch clicks, radio key clicks. */
export function clickTick(ctx, destination, options = {}) {
  const { startTime = ctx.currentTime, gain = 0.5, duration = 0.02, filterFrequency = 2500 } = options;
  return noiseBurst(ctx, destination, {
    startTime,
    duration,
    gain,
    filterType: 'highpass',
    filterFrequency,
    noiseKind: 'white',
  });
}

/** A continuous frequency sweep -- a smooth-sweep dial, not a detented one. */
export function sweepTone(ctx, destination, options = {}) {
  const {
    startTime = ctx.currentTime,
    duration = 1,
    startFrequency = 200,
    endFrequency = 1200,
    type = 'sawtooth',
    gain = 0.2,
  } = options;

  return toneBeep(ctx, destination, {
    startTime,
    frequency: startFrequency,
    endFrequency,
    duration,
    type,
    gain,
    attack: 0.03,
    release: 0.08,
  });
}

/** A detented dial/switch: discrete click-steps rather than a smooth sweep. */
export function detentSteps(ctx, destination, options = {}) {
  const { startTime = ctx.currentTime, steps = 5, gap = 0.1, gain = 0.4 } = options;
  const nodes = [];
  let t = startTime;
  for (let i = 0; i < steps; i++) {
    const result = clickTick(ctx, destination, { startTime: t, gain, duration: 0.015 });
    nodes.push(...result.nodes);
    t += gap;
  }
  return { nodes, duration: t - gap - startTime + 0.015 };
}

/** A regular medical-monitor beep -- single short sine tone, used on a loop
 * by the catalog's EMS entry. */
export function monitorBeep(ctx, destination, options = {}) {
  return toneBeep(ctx, destination, {
    frequency: 1000,
    type: 'sine',
    duration: 0.12,
    gain: 0.2,
    release: 0.04,
    ...options,
  });
}
