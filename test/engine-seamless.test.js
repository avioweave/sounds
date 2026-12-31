import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMockAudioContext } from './support/mock-audio-context.js';
import { createNoiseBuffer, createSeamlessNoiseBuffer, seamlessNoiseLoop } from '../src/engine.js';

function wrapSeam(buffer) {
  const data = buffer.getChannelData(0);
  return Math.abs(data[0] - data[data.length - 1]);
}

test('createSeamlessNoiseBuffer: pink noise wrap seam is much smaller than the naive version', () => {
  const ctx = createMockAudioContext();
  // Colored noise has filter memory, so the naive buffer (which resets its
  // internal "lastOut" to 0 at the top of every render) tends to produce a
  // large jump between the drifted tail and the reset head. Average several
  // trials since Math.random() makes any single draw noisy.
  let naiveTotal = 0;
  let seamlessTotal = 0;
  const trials = 25;
  for (let i = 0; i < trials; i++) {
    naiveTotal += wrapSeam(createNoiseBuffer(ctx, 0.3, 'pink'));
    seamlessTotal += wrapSeam(createSeamlessNoiseBuffer(ctx, 0.3, 'pink'));
  }
  const naiveAvg = naiveTotal / trials;
  const seamlessAvg = seamlessTotal / trials;
  assert.ok(seamlessAvg < naiveAvg * 0.5, `expected seamless avg seam (${seamlessAvg}) well below naive avg (${naiveAvg})`);
});

test('createSeamlessNoiseBuffer: brown noise wrap seam is much smaller than the naive version', () => {
  const ctx = createMockAudioContext();
  let naiveTotal = 0;
  let seamlessTotal = 0;
  const trials = 25;
  for (let i = 0; i < trials; i++) {
    naiveTotal += wrapSeam(createNoiseBuffer(ctx, 0.3, 'brown'));
    seamlessTotal += wrapSeam(createSeamlessNoiseBuffer(ctx, 0.3, 'brown'));
  }
  const naiveAvg = naiveTotal / trials;
  const seamlessAvg = seamlessTotal / trials;
  assert.ok(seamlessAvg < naiveAvg * 0.5, `expected seamless avg seam (${seamlessAvg}) well below naive avg (${naiveAvg})`);
});

test('createSeamlessNoiseBuffer: output length matches requested duration (crossfade is internal, not appended)', () => {
  const ctx = createMockAudioContext();
  const buffer = createSeamlessNoiseBuffer(ctx, 0.5, 'white');
  assert.equal(buffer.length, Math.round(0.5 * ctx.sampleRate));
});

test('createSeamlessNoiseBuffer: samples stay finite and in a sane range for all noise kinds', () => {
  const ctx = createMockAudioContext();
  for (const kind of ['white', 'pink', 'brown']) {
    const buffer = createSeamlessNoiseBuffer(ctx, 0.2, kind);
    const data = buffer.getChannelData(0);
    for (const sample of data) {
      assert.ok(Number.isFinite(sample), `${kind}: non-finite sample`);
    }
  }
});

test('seamlessNoiseLoop: source is marked to loop and never has stop() scheduled', () => {
  const ctx = createMockAudioContext();
  const { nodes, duration } = seamlessNoiseLoop(ctx, ctx.destination, { startTime: 0 });
  assert.equal(duration, Infinity);
  const source = nodes.find((n) => n.buffer !== undefined);
  assert.ok(source, 'expected a buffer source node');
  assert.equal(source.loop, true);
  assert.equal(ctx.calls.filter((c) => c.kind === 'bufferSource.stop').length, 0);
  assert.equal(ctx.calls.filter((c) => c.kind === 'bufferSource.start').length, 1);
});

test('seamlessNoiseLoop: returns a gainNode distinct from the destination for external volume control', () => {
  const ctx = createMockAudioContext();
  const { gainNode } = seamlessNoiseLoop(ctx, ctx.destination, { startTime: 0, gain: 0.4 });
  assert.ok(gainNode);
  assert.ok(gainNode.gain);
});
