/**
 * The AvioWeave Sounds catalog: every effect the README's first-pass list
 * calls for, built purely from the synthesis primitives in `engine.js`.
 * No sampled audio anywhere -- each `build()` generates its sound live
 * against whatever AudioContext-like object it's given.
 *
 * Running-intake pattern (same as avioweave/signs): this list grows as
 * more effects are identified. Add new entries here, keep `CATEGORIES`
 * accurate, and the demo page / test suite pick them up automatically.
 */
import {
  engineRumble,
  pulseBeeps,
  twoToneChime,
  filteredNoiseLoop,
  noiseBurst,
  clickTick,
  sweepTone,
  detentSteps,
  monitorBeep,
  toneBeep,
} from './engine.js';

export const CATEGORIES = [
  { id: 'engine', label: 'Engines' },
  { id: 'warning', label: 'Warnings' },
  { id: 'cabin', label: 'Cabin & Ground Crew' },
  { id: 'ems', label: 'EMS / Helicopter' },
  { id: 'balloon', label: 'Balloon' },
  { id: 'wind', label: 'Wind' },
  { id: 'door', label: 'Doors' },
  { id: 'maintenance', label: 'Maintenance' },
  { id: 'switch', label: 'Switches & Dials' },
  { id: 'radio', label: 'Radio & Lighting' },
];

function engineVoice({ base, rampStart, rampShutdown }) {
  return {
    start: (ctx, dest, startTime) => engineRumble(ctx, dest, { startTime, duration: 1.6, baseFrequency: rampStart, rampTo: base, gain: 0.45 }),
    idle: (ctx, dest, startTime) => engineRumble(ctx, dest, { startTime, duration: 2.5, baseFrequency: base, gain: 0.4 }),
    cruise: (ctx, dest, startTime) => engineRumble(ctx, dest, { startTime, duration: 2.5, baseFrequency: base * 1.6, filterFrequency: 900, gain: 0.45 }),
    shutdown: (ctx, dest, startTime) => engineRumble(ctx, dest, { startTime, duration: 1.8, baseFrequency: base, rampTo: rampShutdown, gain: 0.4 }),
  };
}

const piston = engineVoice({ base: 70, rampStart: 20, rampShutdown: 15 });
const turbine = engineVoice({ base: 160, rampStart: 50, rampShutdown: 40 });

export const CATALOG = [
  // -- Engines: piston and turbine, start/idle/cruise/shutdown -----------
  { id: 'engine-piston-start', category: 'engine', label: 'Piston engine start', build: piston.start },
  { id: 'engine-piston-idle', category: 'engine', label: 'Piston engine idle', build: piston.idle },
  { id: 'engine-piston-cruise', category: 'engine', label: 'Piston engine cruise', build: piston.cruise },
  { id: 'engine-piston-shutdown', category: 'engine', label: 'Piston engine shutdown', build: piston.shutdown },
  { id: 'engine-turbine-start', category: 'engine', label: 'Turbine engine start', build: turbine.start },
  { id: 'engine-turbine-idle', category: 'engine', label: 'Turbine engine idle', build: turbine.idle },
  { id: 'engine-turbine-cruise', category: 'engine', label: 'Turbine engine cruise', build: turbine.cruise },
  { id: 'engine-turbine-shutdown', category: 'engine', label: 'Turbine engine shutdown', build: turbine.shutdown },

  // -- Warnings ------------------------------------------------------------
  {
    id: 'warning-stall-horn',
    category: 'warning',
    label: 'Stall warning horn',
    build: (ctx, dest, startTime) => pulseBeeps(ctx, dest, { startTime, count: 6, gap: 0.08, frequency: 480, type: 'sawtooth', duration: 0.18, gain: 0.35 }),
  },
  {
    id: 'warning-overspeed-clacker',
    category: 'warning',
    label: 'Overspeed clacker',
    build: (ctx, dest, startTime) => pulseBeeps(ctx, dest, { startTime, count: 10, gap: 0.05, frequency: 1400, type: 'square', duration: 0.03, gain: 0.3 }),
  },
  {
    id: 'warning-gear-horn',
    category: 'warning',
    label: 'Landing gear warning horn',
    build: (ctx, dest, startTime) => pulseBeeps(ctx, dest, { startTime, count: 4, gap: 0.15, frequency: 350, type: 'square', duration: 0.3, gain: 0.3 }),
  },
  {
    id: 'warning-master-caution',
    category: 'warning',
    label: 'Master caution tone',
    build: (ctx, dest, startTime) => pulseBeeps(ctx, dest, { startTime, count: 2, gap: 0.2, frequency: 740, type: 'sine', duration: 0.4, gain: 0.3 }),
  },

  // -- Cabin / ground crew --------------------------------------------------
  {
    id: 'cabin-boarding-chime',
    category: 'cabin',
    label: 'Cabin boarding chime (bing-bong)',
    build: (ctx, dest, startTime) => twoToneChime(ctx, dest, { startTime, firstFrequency: 784, secondFrequency: 659, gain: 0.3 }),
  },
  {
    id: 'cabin-seatbelt-chime',
    category: 'cabin',
    label: 'Seatbelt sign chime',
    build: (ctx, dest, startTime) => twoToneChime(ctx, dest, { startTime, firstFrequency: 523, secondFrequency: 659, noteDuration: 0.25, gain: 0.28 }),
  },
  {
    id: 'cabin-pa-tone',
    category: 'cabin',
    label: 'PA announcement attention tone',
    build: (ctx, dest, startTime) => toneBeep(ctx, dest, { startTime, frequency: 600, duration: 0.5, type: 'sine', gain: 0.22, release: 0.2 }),
  },

  // -- EMS / helicopter ------------------------------------------------------
  {
    id: 'ems-rotor-thump',
    category: 'ems',
    label: 'Helicopter rotor wash',
    build: (ctx, dest, startTime) => filteredNoiseLoop(ctx, dest, { startTime, duration: 3, filterType: 'bandpass', filterFrequency: 70, filterQ: 4, gain: 0.5, noiseKind: 'brown' }),
  },
  {
    id: 'ems-medical-monitor',
    category: 'ems',
    label: 'Medical monitor beep',
    build: (ctx, dest, startTime) => pulseBeeps(ctx, dest, { startTime, count: 4, gap: 0.6, frequency: 1000, type: 'sine', duration: 0.12, gain: 0.18 }),
  },

  // -- Balloon -----------------------------------------------------------
  {
    id: 'balloon-burner-short',
    category: 'balloon',
    label: 'Balloon burner, short blast',
    build: (ctx, dest, startTime) => filteredNoiseLoop(ctx, dest, { startTime, duration: 0.8, filterType: 'bandpass', filterFrequency: 300, filterQ: 0.6, gain: 0.55, noiseKind: 'pink' }),
  },
  {
    id: 'balloon-burner-long',
    category: 'balloon',
    label: 'Balloon burner, sustained roar',
    build: (ctx, dest, startTime) => filteredNoiseLoop(ctx, dest, { startTime, duration: 3, filterType: 'bandpass', filterFrequency: 300, filterQ: 0.6, gain: 0.55, noiseKind: 'pink' }),
  },

  // -- Wind -----------------------------------------------------------------
  {
    id: 'wind-paraglider-open',
    category: 'wind',
    label: 'Wind, open paraglider',
    build: (ctx, dest, startTime) => filteredNoiseLoop(ctx, dest, { startTime, duration: 3, filterType: 'highpass', filterFrequency: 600, filterQ: 0.5, gain: 0.35, noiseKind: 'white' }),
  },
  {
    id: 'wind-window-cracked',
    category: 'wind',
    label: 'Wind, cracked side window',
    build: (ctx, dest, startTime) => filteredNoiseLoop(ctx, dest, { startTime, duration: 3, filterType: 'bandpass', filterFrequency: 1200, filterQ: 2, gain: 0.18, noiseKind: 'white' }),
  },

  // -- Doors -----------------------------------------------------------------
  {
    id: 'door-jet-open',
    category: 'door',
    label: 'Private jet door open',
    build: (ctx, dest, startTime) => noiseBurst(ctx, dest, { startTime, duration: 0.6, filterType: 'lowpass', filterFrequency: 500, gain: 0.5, noiseKind: 'brown' }),
  },
  {
    id: 'door-jet-close',
    category: 'door',
    label: 'Private jet door close',
    build: (ctx, dest, startTime) => noiseBurst(ctx, dest, { startTime, duration: 0.35, filterType: 'lowpass', filterFrequency: 350, gain: 0.6, noiseKind: 'brown' }),
  },

  // -- Maintenance -------------------------------------------------------
  {
    id: 'maintenance-ratchet',
    category: 'maintenance',
    label: 'Hand ratchet',
    build: (ctx, dest, startTime) => detentSteps(ctx, dest, { startTime, steps: 8, gap: 0.09, gain: 0.35 }),
  },
  {
    id: 'maintenance-impact-wrench',
    category: 'maintenance',
    label: 'Impact wrench',
    build: (ctx, dest, startTime) => detentSteps(ctx, dest, { startTime, steps: 20, gap: 0.035, gain: 0.45 }),
  },

  // -- Switches & dials -------------------------------------------------
  {
    id: 'switch-magneto-left',
    category: 'switch',
    label: 'Magneto switch: L',
    build: (ctx, dest, startTime) => clickTick(ctx, dest, { startTime, gain: 0.45, filterFrequency: 2000 }),
  },
  {
    id: 'switch-magneto-right',
    category: 'switch',
    label: 'Magneto switch: R',
    build: (ctx, dest, startTime) => clickTick(ctx, dest, { startTime, gain: 0.45, filterFrequency: 2200 }),
  },
  {
    id: 'switch-magneto-both',
    category: 'switch',
    label: 'Magneto switch: BOTH',
    build: (ctx, dest, startTime) => clickTick(ctx, dest, { startTime, gain: 0.5, filterFrequency: 2400 }),
  },
  {
    id: 'switch-toggle-on',
    category: 'switch',
    label: 'Toggle switch on-click',
    build: (ctx, dest, startTime) => clickTick(ctx, dest, { startTime, gain: 0.5, duration: 0.015, filterFrequency: 3000 }),
  },
  {
    id: 'switch-toggle-off',
    category: 'switch',
    label: 'Toggle switch off-click',
    build: (ctx, dest, startTime) => clickTick(ctx, dest, { startTime, gain: 0.5, duration: 0.015, filterFrequency: 2600 }),
  },
  {
    id: 'switch-dial-detent',
    category: 'switch',
    label: 'Dial, click-detent',
    build: (ctx, dest, startTime) => detentSteps(ctx, dest, { startTime, steps: 6, gap: 0.12, gain: 0.4 }),
  },
  {
    id: 'switch-dial-sweep',
    category: 'switch',
    label: 'Dial, smooth sweep',
    build: (ctx, dest, startTime) => sweepTone(ctx, dest, { startTime, duration: 1.2, startFrequency: 150, endFrequency: 900, gain: 0.18 }),
  },

  // -- Radio & lighting -----------------------------------------------------
  {
    id: 'radio-click',
    category: 'radio',
    label: 'Radio transmit click',
    build: (ctx, dest, startTime) => clickTick(ctx, dest, { startTime, gain: 0.4, duration: 0.01, filterFrequency: 3500 }),
  },
  {
    id: 'radio-landing-light-activate',
    category: 'radio',
    label: 'CTAF click-to-activate landing lights',
    build: (ctx, dest, startTime) => {
      const click = clickTick(ctx, dest, { startTime, gain: 0.45, duration: 0.012, filterFrequency: 3200 });
      const buzz = toneBeep(ctx, dest, { startTime: startTime + 0.02, frequency: 180, type: 'square', duration: 0.1, gain: 0.12, release: 0.03 });
      return { nodes: [...click.nodes, ...buzz.nodes], duration: 0.02 + 0.1 };
    },
  },
];

export function getCatalogEntry(id) {
  return CATALOG.find((entry) => entry.id === id);
}

export function getCategoryEntries(categoryId) {
  return CATALOG.filter((entry) => entry.category === categoryId);
}
