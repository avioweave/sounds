import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMockAudioContext } from './support/mock-audio-context.js';
import { CATALOG, CATEGORIES, getCatalogEntry, getCategoryEntries } from '../src/catalog.js';

test('catalog: every entry has a unique id', () => {
  const ids = CATALOG.map((entry) => entry.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate catalog id found');
});

test('catalog: every entry references a known category', () => {
  const knownCategories = new Set(CATEGORIES.map((c) => c.id));
  for (const entry of CATALOG) {
    assert.ok(knownCategories.has(entry.category), `${entry.id} has unknown category "${entry.category}"`);
  }
});

test('catalog: every category has at least one entry', () => {
  for (const category of CATEGORIES) {
    const entries = getCategoryEntries(category.id);
    assert.ok(entries.length > 0, `category "${category.id}" has no catalog entries`);
  }
});

test('catalog: every entry builds without throwing and returns a positive duration', () => {
  for (const entry of CATALOG) {
    const ctx = createMockAudioContext();
    const result = entry.build(ctx, ctx.destination, 0);
    assert.ok(result && Array.isArray(result.nodes), `${entry.id} did not return { nodes }`);
    assert.ok(result.nodes.length > 0, `${entry.id} created no audio nodes`);
    assert.ok(Number.isFinite(result.duration) && result.duration > 0, `${entry.id} has a non-positive duration`);
    // At least one source (oscillator or buffer source) must actually be started --
    // a catalog entry that builds nodes but never calls start() would be silent.
    const started = ctx.calls.some((c) => c.kind === 'oscillator.start' || c.kind === 'bufferSource.start');
    assert.ok(started, `${entry.id} never started an oscillator or buffer source`);
  }
});

test('catalog: build() respects an explicit, non-zero startTime', () => {
  for (const entry of CATALOG) {
    const ctx = createMockAudioContext();
    entry.build(ctx, ctx.destination, 5);
    const starts = ctx.calls
      .filter((c) => c.kind === 'oscillator.start' || c.kind === 'bufferSource.start')
      .map((c) => c.when);
    assert.ok(starts.every((when) => when >= 5), `${entry.id} scheduled a start before its requested startTime`);
  }
});

test('getCatalogEntry: looks up a known id and returns undefined for an unknown one', () => {
  assert.ok(getCatalogEntry('engine-piston-idle'));
  assert.equal(getCatalogEntry('does-not-exist'), undefined);
});

test('catalog covers every README scope area (engine, warning, cabin, ems, balloon, wind, door, maintenance, switch, radio)', () => {
  const categoriesWithEntries = new Set(CATALOG.map((e) => e.category));
  const expected = ['engine', 'warning', 'cabin', 'ems', 'balloon', 'wind', 'door', 'maintenance', 'switch', 'radio'];
  for (const category of expected) {
    assert.ok(categoriesWithEntries.has(category), `no catalog entries for "${category}"`);
  }
});
