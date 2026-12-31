# Sounds: ambient soundscape layer (next module)

## Why this belongs here, not a new repo
Sounds already has real, tested content: a 32-entry catalog (`src/catalog.js`) of fully
synthesized (no sampled audio, no licensing risk) discrete sound effects — engines, warnings, crew
voices, vehicle detail — built on live Web Audio synthesis in `src/engine.js`. What's missing is a
different *kind* of audio: continuous, layered, crossfading **environmental ambiance** (wind
through trees, distant crowd murmur, birds, water, midway music bleed) that plays underneath the
discrete effects rather than as a one-shot triggered sound. This is a genuinely wanted feature for
any open-world/walking-sim game and a natural extension of this repo's existing synthesis engine,
not a new problem domain.

## What to build
An **ambient soundscape mixer** (`src/soundscape.js` or similar), built on the existing
`src/engine.js` synthesis primitives (don't add a second audio engine):
1. **Layer definitions**: named continuous beds (e.g. `wind-light`, `wind-gusty`, `crowd-distant`,
   `birds-daytime`, `water-flowing`) each built from the same oscillator/filtered-noise techniques
   already in `engine.js`, looping seamlessly (no audible seam/click at loop point — test this
   explicitly).
2. **Crossfade/mix API**: `setLayer(name, weight)` or similar, so a consumer can smoothly blend
   between e.g. calm and gusty wind as conditions change, without retriggering/restarting layers.
3. **Zone presets**: a few named combinations (e.g. "carnival midway" = crowd-distant + midway
   music bleed + occasional barker voice; "forest trail" = wind-light + birds + distant water) as
   working examples, not an exhaustive catalog — this proves the API, it doesn't need to cover
   every AvioWeave scene type yet.
4. Keep the existing "all synthesized, fully licensed, no sample files" discipline from the
   current catalog — this is the repo's stated differentiator, don't quietly import sampled audio
   to shortcut this.

## What to look at first (don't start from scratch)
- `sounds/src/engine.js` — the synthesis primitives (oscillators, envelopes, filtered noise) this
  new module must reuse, not duplicate.
- `sounds/src/catalog.js` — the existing per-effect catalog pattern (entry shape, metadata) to
  follow for the new layer/zone-preset catalog so the two feel like one coherent API, not two.
- `avioweave/sound-forge` — the sibling synthesis *tool* repo; check whether it already has
  layering/crossfade logic that should be reused rather than reimplemented here (read its
  `src/` before writing new mixer code).
- `avioweave/airwaves` — audio-focused repo (radio-adjacent per the org's earlier batch);
  check it isn't already solving ambiance from a different angle (e.g. background radio chatter as
  pseudo-ambiance) before treating this as entirely greenfield.

## Repos to rework once this ships
- **`avioweave/carnival`** — the midway could use the "carnival midway" zone preset for real
  background ambiance instead of silence or a single looping track.
- **`avioweave/parks`** — camping/playground/pool scenes are an obvious consumer for
  nature-ambiance zone presets.
- **`avioweave/caverns`** — the mirror-maze/cavern repo (grounded in Skyline Caverns) could use a
  distinct damp/echo-cavern ambiance preset.
- **`avioweave/sim`** — the county sim broadly, once there's a real "what ambiance plays where"
  API to hook into.

## Done means
- Real test coverage: loop-seam continuity (no click), crossfade correctness (weights sum/behave
  as documented), at least 2 working zone presets.
- A live demo page addition (or extension of the existing one) that actually lets someone hear a
  crossfade between two zone presets, not just read about it.
- Push to `main`, no PR. Commit as Lewis Moten with
  `Co-authored-by: Claude Sonnet 5 <noreply@anthropic.com>`.
