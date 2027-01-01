# Cross-repo audit: sounds / sound-forge / airwaves (2027-01-01)

Scope: verify each live demo actually plays real audio with no console errors, check for
overlap/duplication across the three audio repos, and check whether any consumer repo (parks,
emergency-services, carnival) uses the ambient soundscape mixer yet. Same audit doc (adapted)
lands in all three repos.

## Live demo verification (real Chromium, not code review)

Ran `npm test` (39/39 pass) and the repo's own Playwright smoke test
(`scripts/playwright-audio-smoke.mjs`, served locally + the live
`https://avioweave.github.io/sounds/` page) in a real headless/interactive Chromium session:

- Catalog buttons (engines, warnings, cabin/crew, EMS, balloon, wind, doors, maintenance,
  switches/dials, radio/lighting) play and schedule real `AudioContext` nodes.
- **Ambient soundscape mixer** (`src/soundscape.js`, added since the roadmap doc in this repo):
  clicking "Carnival midway" / "Forest trail" crossfades real looping layers in/out over 3s,
  status text updates, stop button clears all active sources. Verified via the repo's own
  smoke script against both `localhost:8943` and the live Pages URL.
- Zero `window.onerror`/`unhandledrejection`/`console.error` events in either case.
- No third-party audio file network requests (checked in sound-forge/airwaves' equivalent
  smoke tests; this repo ships no sampled audio at all, enforced by its own test design).

**Bug fixed:** `scripts/playwright-audio-smoke.mjs` existed and worked but was never wired into
`package.json` — sound-forge and airwaves both expose a `test:browser` npm script for their
equivalent smoke test, this repo didn't. Added `"test:browser": "node
scripts/playwright-audio-smoke.mjs"` to `package.json` and re-verified it runs cleanly
(`npm run test:browser -- http://localhost:8943/` → PASS). This is a genuine consistency gap,
not cosmetic: without it, nothing other than manual invocation would ever run the mixer's only
real-browser audio check.

## Overlap / duplication audit across sounds, sound-forge, airwaves

Compared the three repos' synthesis code directly (not just their READMEs):

| Repo | File | What it actually is |
|---|---|---|
| sounds | `src/engine.js` | Builds **live `AudioContext` node graphs** directly (oscillators, `BiquadFilterNode`, noise buffers) — one-shot effects + the new continuous/looping soundscape mixer. |
| sound-forge | `src/synth.js` | **Pure, AudioContext-free** sample-array math (`Float32Array` in, `Float32Array` out) — oscillator waveform shapes, ADSR envelope curve, a hand-rolled one-pole low-pass — so the exact same render function works for the live preview (fed into an `AudioBuffer`), WAV export, and plain Node tests with zero Web Audio APIs involved. |
| airwaves | `src/synth.js` | **No oscillator/waveform math at all** — pure scheduling/timing math (phrase-plan beat math, deterministic note sequence). The actual oscillator creation happens ad hoc in `docs/demo.js`, not in this module. |

**Finding:** this is *not* careless duplication of Web Audio scheduling logic — each repo solves
a genuinely different problem (live graph vs. offline deterministic render vs. timing/scheduling
math) and the AMBIENT-ROADMAP.md in this repo already called this out explicitly before building
the mixer (it checked sound-forge and airwaves first and correctly concluded neither one already
solved ambiance). However, there is a real **conceptual** overlap worth a decision: the waveform
*shapes* (sine/square/saw/triangle math) and ADSR envelope *curve* math in sound-forge's
`synth.js` are mathematically identical to what `createNoiseBuffer`/envelope scheduling in this
repo's `engine.js` effectively re-expresses through native Web Audio nodes. A shared
`@avioweave/audio-math` style package (pure waveform-shape + envelope-curve functions, no
AudioContext) could back both: sound-forge's offline renderer directly, and a thin wrapper in
`sounds/engine.js` that feeds the same curve math into live nodes where Web Audio doesn't have a
native primitive (e.g. pink/brown noise coloring, which sound-forge's noise case doesn't
implement at all — it's white noise only). **Lewis's decision needed:** is this worth the
extraction, or is the current "two independently-tested, intentionally-different implementations"
state acceptable given they serve genuinely different execution contexts?

## Consumer adoption of the ambient soundscape mixer

AMBIENT-ROADMAP.md (in this repo) names **carnival**, **parks**, and (implicitly, sim-wide)
**emergency-services** as "repos to rework once this ships." Checked all three directly
(fresh `git pull` + grep for `soundscape`/`setLayer`/`ZONES`/`SoundscapeMixer`/a
`@avioweave/sounds` dependency in `package.json`):

- **`avioweave/carnival`** — no reference to the mixer anywhere, no dependency on
  `@avioweave/sounds`. The midway ambience described in the roadmap ("carnival midway" zone
  preset) is not wired in.
- **`avioweave/parks`** — same: no reference, no dependency.
- **`avioweave/emergency-services`** — same: no reference, no dependency.

**This is the real, unresolved gap.** The mixer shipped with working tests and a working demo,
but zero consumers have adopted it yet — it's a library nobody calls. **Lewis's decision
needed:** pick which consumer to wire up first (carnival's midway scene is the most literal match
to an already-built zone preset) and whether `@avioweave/sounds` should be added as a real
`package.json` dependency there (npm/GitHub Packages, see the org's publish-readiness notes) or
vendored like the Pages demos do it.
