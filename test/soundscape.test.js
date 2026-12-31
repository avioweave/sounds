import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMockAudioContext } from './support/mock-audio-context.js';
import {
  LAYERS,
  ZONES,
  getLayer,
  getZone,
  linearRampWeightAt,
  crossfadeProgressWeights,
  SoundscapeMixer,
} from '../src/soundscape.js';

// -- Layer/zone catalog shape -----------------------------------------------

test('LAYERS: every entry has a unique id and builds a continuous, looping bed', () => {
  const ids = LAYERS.map((l) => l.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate layer id found');
  for (const layer of LAYERS) {
    const ctx = createMockAudioContext();
    const { nodes, duration } = layer.build(ctx, ctx.destination, 0);
    assert.equal(duration, Infinity, `${layer.id} is not a continuous bed`);
    const source = nodes.find((n) => n.buffer !== undefined);
    assert.ok(source, `${layer.id}: no buffer source node`);
    assert.equal(source.loop, true, `${layer.id}: source not looping`);
    assert.equal(ctx.calls.filter((c) => c.kind === 'bufferSource.stop').length, 0, `${layer.id}: should not schedule stop()`);
  }
});

test('ZONES: every zone references only known layer ids, with weights in [0, 1]', () => {
  for (const zone of ZONES) {
    for (const [layerId, weight] of Object.entries(zone.layers)) {
      assert.ok(getLayer(layerId), `${zone.id} references unknown layer "${layerId}"`);
      assert.ok(weight >= 0 && weight <= 1, `${zone.id}.${layerId} weight ${weight} out of [0,1]`);
    }
  }
});

test('ZONES: at least 2 named zone presets exist, each with at least 2 layers', () => {
  assert.ok(ZONES.length >= 2, 'expected at least 2 zone presets');
  for (const zone of ZONES) {
    assert.ok(Object.keys(zone.layers).length >= 2, `${zone.id} should combine multiple layers`);
  }
});

test('getZone/getLayer: look up known ids, undefined for unknown', () => {
  assert.ok(getZone('carnival-midway'));
  assert.ok(getZone('forest-trail'));
  assert.equal(getZone('does-not-exist'), undefined);
  assert.equal(getLayer('does-not-exist'), undefined);
});

// -- Pure crossfade math ------------------------------------------------------

test('linearRampWeightAt: holds fromWeight before the ramp, toWeight after, linear between', () => {
  assert.equal(linearRampWeightAt(-1, 0, 2, 0.2, 0.8), 0.2);
  assert.equal(linearRampWeightAt(0, 0, 2, 0.2, 0.8), 0.2);
  assert.equal(linearRampWeightAt(1, 0, 2, 0.2, 0.8), 0.5); // halfway
  assert.equal(linearRampWeightAt(2, 0, 2, 0.2, 0.8), 0.8);
  assert.equal(linearRampWeightAt(10, 0, 2, 0.2, 0.8), 0.8);
});

test('linearRampWeightAt: a zero-duration ramp jumps straight to toWeight', () => {
  assert.equal(linearRampWeightAt(0, 0, 0, 0.1, 0.9), 0.9);
  assert.equal(linearRampWeightAt(5, 0, 0, 0.1, 0.9), 0.9);
});

test('crossfadeProgressWeights: outgoing + incoming always sum to 1', () => {
  for (const progress of [0, 0.25, 0.5, 0.75, 1, -0.4, 1.8]) {
    const { outgoing, incoming } = crossfadeProgressWeights(progress);
    assert.ok(Math.abs(outgoing + incoming - 1) < 1e-9, `progress ${progress}: ${outgoing} + ${incoming} != 1`);
  }
  assert.deepEqual(crossfadeProgressWeights(0), { outgoing: 1, incoming: 0 });
  assert.deepEqual(crossfadeProgressWeights(1), { outgoing: 0, incoming: 1 });
});

// -- SoundscapeMixer ----------------------------------------------------------

test('SoundscapeMixer.setLayer: starting a layer creates exactly one source, never retriggered by later weight changes', () => {
  const ctx = createMockAudioContext();
  const mixer = new SoundscapeMixer(ctx, ctx.destination, { rampTime: 1 });
  mixer.setLayer('wind-light', 0.5);
  mixer.setLayer('wind-light', 0.9);
  mixer.setLayer('wind-light', 0.1);
  assert.equal(ctx.calls.filter((c) => c.kind === 'bufferSource.start').length, 1, 'layer source should only start once');
});

test('SoundscapeMixer.setLayer: throws for an unknown layer name', () => {
  const ctx = createMockAudioContext();
  const mixer = new SoundscapeMixer(ctx, ctx.destination);
  assert.throws(() => mixer.setLayer('not-a-real-layer', 0.5));
});

test('SoundscapeMixer.weightAt: matches linearRampWeightAt for the scheduled ramp', () => {
  const ctx = createMockAudioContext();
  const mixer = new SoundscapeMixer(ctx, ctx.destination, { rampTime: 2 });
  mixer.setLayer('water-flowing', 0.6);
  // First ramp is from 0 (freshly started) to 0.6 over 2s starting at t=0.
  assert.equal(mixer.weightAt('water-flowing', 0), 0);
  assert.equal(mixer.weightAt('water-flowing', 1), 0.3);
  assert.equal(mixer.weightAt('water-flowing', 2), 0.6);
  assert.equal(mixer.weightAt('water-flowing', 5), 0.6);
});

test('SoundscapeMixer.weightAt: an unknown/never-set layer reports weight 0', () => {
  const ctx = createMockAudioContext();
  const mixer = new SoundscapeMixer(ctx, ctx.destination);
  assert.equal(mixer.weightAt('crowd-distant', 0), 0);
});

test('SoundscapeMixer.setZone: ramps in the new zone\'s layers and ramps out layers the new zone does not use', () => {
  const ctx = createMockAudioContext();
  const mixer = new SoundscapeMixer(ctx, ctx.destination, { rampTime: 3 });
  mixer.setZone('forest-trail');
  assert.equal(mixer.getWeight('wind-light'), 0.4);
  assert.equal(mixer.getWeight('birds-daytime'), 0.35);
  assert.equal(mixer.getWeight('water-flowing'), 0.3);
  assert.equal(mixer.currentZoneId, 'forest-trail');

  // Crossfade to carnival-midway: forest layers should ramp toward 0,
  // carnival layers toward their target weights, all without restarting
  // any already-active source.
  const startsBefore = ctx.calls.filter((c) => c.kind === 'bufferSource.start').length;
  mixer.setZone('carnival-midway');
  assert.equal(mixer.getWeight('wind-light'), 0, 'forest-only layer should ramp to 0');
  assert.equal(mixer.getWeight('birds-daytime'), 0);
  assert.equal(mixer.getWeight('water-flowing'), 0);
  assert.equal(mixer.getWeight('crowd-distant'), 0.6);
  assert.equal(mixer.getWeight('midway-music-bleed'), 0.45);
  assert.equal(mixer.getWeight('barker-voice'), 0.22);
  assert.equal(mixer.currentZoneId, 'carnival-midway');

  // The previously-active forest layers are still tracked (ramped down, not
  // torn down) -- only the 3 new carnival layers should have started fresh.
  const startsAfter = ctx.calls.filter((c) => c.kind === 'bufferSource.start').length;
  assert.equal(startsAfter - startsBefore, 3, 'expected exactly 3 new sources for the 3 new carnival layers');
});

test('SoundscapeMixer.setZone: crossfade is gradual, not an instant cut -- midway through the ramp both zones audibly overlap', () => {
  const ctx = createMockAudioContext();
  const mixer = new SoundscapeMixer(ctx, ctx.destination, { rampTime: 2 });
  mixer.setZone('forest-trail', { rampTime: 0 }); // snap to forest immediately
  mixer.setZone('carnival-midway', { rampTime: 2 });

  // Halfway through the 2s crossfade: forest layers should be partway down,
  // carnival layers partway up -- never both at their extremes simultaneously.
  const t = 1;
  const forestWeight = mixer.weightAt('wind-light', t);
  const carnivalWeight = mixer.weightAt('crowd-distant', t);
  assert.ok(forestWeight > 0 && forestWeight < 0.4, `expected partial fade-out, got ${forestWeight}`);
  assert.ok(carnivalWeight > 0 && carnivalWeight < 0.6, `expected partial fade-in, got ${carnivalWeight}`);
});

test('SoundscapeMixer.stopAll: stops every active source and clears state', () => {
  const ctx = createMockAudioContext();
  const mixer = new SoundscapeMixer(ctx, ctx.destination, { rampTime: 0 });
  mixer.setZone('carnival-midway');
  const activeBeforeStop = mixer.active.size;
  assert.ok(activeBeforeStop >= 3);
  mixer.stopAll();
  assert.equal(mixer.active.size, 0);
  assert.equal(mixer.currentZoneId, null);
  assert.ok(ctx.calls.filter((c) => c.kind === 'bufferSource.stop').length >= activeBeforeStop);
});
