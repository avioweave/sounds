/**
 * A minimal, faithful-enough AudioContext-like mock for exercising the
 * real synthesis code (`src/engine.js`, `src/catalog.js`) in plain Node --
 * no browser, no audio hardware, no native addon. It implements exactly
 * the surface those files call: oscillator/gain/biquad-filter/buffer-source
 * node creation, AudioParam automation methods, and buffer allocation --
 * and records every call so tests can assert on what actually happened.
 */

function createAudioParam(initial) {
  const param = {
    value: initial,
    setValueAtTime(value) {
      param.value = value;
      return param;
    },
    linearRampToValueAtTime(value) {
      param.value = value;
      return param;
    },
    exponentialRampToValueAtTime(value) {
      param.value = value;
      return param;
    },
  };
  return param;
}

function createNode(extra = {}) {
  return {
    connect(destination) {
      return destination;
    },
    disconnect() {},
    ...extra,
  };
}

export function createMockAudioContext({ sampleRate = 44100 } = {}) {
  const calls = [];
  const ctx = {
    currentTime: 0,
    sampleRate,
    destination: createNode(),
    calls,
    createGain() {
      calls.push({ kind: 'createGain' });
      return createNode({ gain: createAudioParam(1) });
    },
    createOscillator() {
      calls.push({ kind: 'createOscillator' });
      const node = createNode({
        type: 'sine',
        frequency: createAudioParam(440),
        onended: null,
        start(when = 0) {
          calls.push({ kind: 'oscillator.start', when });
        },
        stop(when = 0) {
          calls.push({ kind: 'oscillator.stop', when });
        },
      });
      return node;
    },
    createBiquadFilter() {
      calls.push({ kind: 'createBiquadFilter' });
      return createNode({ type: 'lowpass', frequency: createAudioParam(350), Q: createAudioParam(1) });
    },
    createBufferSource() {
      calls.push({ kind: 'createBufferSource' });
      const node = createNode({
        buffer: null,
        loop: false,
        start(when = 0) {
          calls.push({ kind: 'bufferSource.start', when });
        },
        stop(when = 0) {
          calls.push({ kind: 'bufferSource.stop', when });
        },
      });
      return node;
    },
    createBuffer(numberOfChannels, length, sampleRateArg) {
      calls.push({ kind: 'createBuffer', numberOfChannels, length });
      const channels = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
      return {
        numberOfChannels,
        length,
        sampleRate: sampleRateArg,
        getChannelData(channel) {
          return channels[channel];
        },
      };
    },
  };
  return ctx;
}
