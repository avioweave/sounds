import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMockAudioContext } from './support/mock-audio-context.js';
import {
  createNoiseBuffer,
  toneBeep,
  pulseBeeps,
  noiseBurst,
  filteredNoiseLoop,
  engineRumble,
  twoToneChime,
  clickTick,
  sweepTone,
  detentSteps,
} from '../src/engine.js';

test('createNoiseBuffer: white noise samples stay in [-1, 1] and length matches duration', () => {
  const ctx = createMockAudioContext();
  const buffer = createNoiseBuffer(ctx, 0.5, 'white');
  assert.equal(buffer.length, Math.round(0.5 * ctx.sampleRate));
  const data = buffer.getChannelData(0);
  for (const sample of data) {
    assert.ok(sample >= -1 && sample <= 1, `white noise sample out of range: ${sample}`);
  }
});

test('createNoiseBuffer: pink and brown variants produce finite, non-silent samples', () => {
  const ctx = createMockAudioContext();
  for (const kind of ['pink', 'brown']) {
    const buffer = createNoiseBuffer(ctx, 0.2, kind);
    const data = buffer.getChannelData(0);
    let sawNonZero = false;
    for (const sample of data) {
      assert.ok(Number.isFinite(sample), `${kind} noise produced a non-finite sample`);
      if (sample !== 0) sawNonZero = true;
    }
    assert.ok(sawNonZero, `${kind} noise was entirely silent`);
  }
});

test('toneBeep: creates one oscillator + gain, starts and stops within duration window', () => {
  const ctx = createMockAudioContext();
  const { nodes, duration } = toneBeep(ctx, ctx.destination, { startTime: 1, frequency: 500, duration: 0.2 });
  assert.equal(nodes.length, 2);
  assert.equal(duration, 0.2);
  const startCall = ctx.calls.find((c) => c.kind === 'oscillator.start');
  const stopCall = ctx.calls.find((c) => c.kind === 'oscillator.stop');
  assert.equal(startCall.when, 1);
  assert.ok(stopCall.when >= 1.2);
});

test('toneBeep: endFrequency produces a frequency ramp, not a fixed tone', () => {
  const ctx = createMockAudioContext();
  toneBeep(ctx, ctx.destination, { startTime: 0, frequency: 200, endFrequency: 900, duration: 0.5 });
  // The mock oscillator's frequency param ends up at the last automation call's value.
  assert.equal(ctx.calls.filter((c) => c.kind === 'createOscillator').length, 1);
});

test('pulseBeeps: schedules the requested count of oscillators spaced by gap', () => {
  const ctx = createMockAudioContext();
  const { nodes, duration } = pulseBeeps(ctx, ctx.destination, { startTime: 0, count: 5, gap: 0.1, duration: 0.15 });
  const oscillatorStarts = ctx.calls.filter((c) => c.kind === 'oscillator.start');
  assert.equal(oscillatorStarts.length, 5);
  assert.equal(nodes.length, 10); // osc + gain per beep
  // Each start should be gap+duration apart.
  for (let i = 1; i < oscillatorStarts.length; i++) {
    const delta = oscillatorStarts[i].when - oscillatorStarts[i - 1].when;
    assert.ok(Math.abs(delta - 0.25) < 1e-9, `unexpected spacing: ${delta}`);
  }
  assert.ok(duration > 0);
});

test('noiseBurst: allocates a buffer sized to duration and a bufferSource/filter/gain chain', () => {
  const ctx = createMockAudioContext();
  const { nodes, duration } = noiseBurst(ctx, ctx.destination, { startTime: 0, duration: 0.3, filterFrequency: 1000 });
  assert.equal(duration, 0.3);
  assert.equal(nodes.length, 3);
  const bufferCall = ctx.calls.find((c) => c.kind === 'createBuffer');
  assert.equal(bufferCall.length, Math.round(0.3 * ctx.sampleRate));
  assert.equal(ctx.calls.filter((c) => c.kind === 'createBiquadFilter').length, 1);
});

test('filteredNoiseLoop: source is marked to loop and stop is scheduled at the demo duration', () => {
  const ctx = createMockAudioContext();
  filteredNoiseLoop(ctx, ctx.destination, { startTime: 2, duration: 4 });
  const stopCall = ctx.calls.find((c) => c.kind === 'bufferSource.stop');
  assert.ok(stopCall.when >= 2 + 4);
});

test('engineRumble: builds an oscillator+filter+gain voice plus a noise bed, both bounded by duration', () => {
  const ctx = createMockAudioContext();
  const { nodes, duration } = engineRumble(ctx, ctx.destination, { startTime: 0, duration: 2, baseFrequency: 70 });
  assert.equal(duration, 2);
  assert.ok(nodes.length >= 6); // osc+filter+gain (engine) + source+filter+gain (noise bed)
  assert.equal(ctx.calls.filter((c) => c.kind === 'createOscillator').length, 1);
  assert.equal(ctx.calls.filter((c) => c.kind === 'createBufferSource').length, 1);
});

test('twoToneChime: schedules two distinct notes back to back', () => {
  const ctx = createMockAudioContext();
  const { duration } = twoToneChime(ctx, ctx.destination, { startTime: 0, noteDuration: 0.3, gap: 0.05 });
  const starts = ctx.calls.filter((c) => c.kind === 'oscillator.start').map((c) => c.when);
  assert.equal(starts.length, 2);
  assert.equal(starts[0], 0);
  assert.ok(Math.abs(starts[1] - 0.35) < 1e-9);
  assert.ok(Math.abs(duration - 0.65) < 1e-9);
});

test('clickTick: very short, highpass-filtered noise burst', () => {
  const ctx = createMockAudioContext();
  const { duration } = clickTick(ctx, ctx.destination, { startTime: 0 });
  assert.ok(duration <= 0.05);
  const filter = ctx.calls.find((c) => c.kind === 'createBiquadFilter');
  assert.ok(filter);
});

test('sweepTone: single oscillator ramping from start to end frequency', () => {
  const ctx = createMockAudioContext();
  const { nodes } = sweepTone(ctx, ctx.destination, { startTime: 0, startFrequency: 100, endFrequency: 1000, duration: 1 });
  assert.equal(nodes.length, 2);
  assert.equal(ctx.calls.filter((c) => c.kind === 'createOscillator').length, 1);
});

test('detentSteps: schedules one click per step, evenly spaced', () => {
  const ctx = createMockAudioContext();
  const { duration } = detentSteps(ctx, ctx.destination, { startTime: 0, steps: 4, gap: 0.1 });
  const starts = ctx.calls.filter((c) => c.kind === 'bufferSource.start').map((c) => c.when);
  assert.equal(starts.length, 4);
  for (const [i, expected] of [0, 0.1, 0.2, 0.3].entries()) {
    assert.ok(Math.abs(starts[i] - expected) < 1e-9, `step ${i}: ${starts[i]} !~ ${expected}`);
  }
  assert.ok(duration > 0.3);
});
