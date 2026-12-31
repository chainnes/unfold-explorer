# Unfold

Unfold is an interactive 3D exploded-view explorer. Open a quadcopter, the cosmos, or a human heart, then separate every part and dive into the ones that have an interior. The same controls work on a model you describe in the search bar and on a photograph you drop in.

Geometry is built in the browser with Three.js. There are no external model files to fail at runtime.

## Features

- **Drone.** Carbon chassis, four arms, four brushless motors, four spinning propellers, flight controller, ESC, LiPo pack, GPS mast, and a 3-axis gimbal with a 4K camera. Open a motor (stator, windings, rotor bell, bearings) or the flight controller (MCU, IMU, barometer, regulator).
- **Cosmos.** Observable universe to the Milky Way and Andromeda, then star clusters, the solar system, and planetary interiors. Earth separates into crust, mantle, outer core, and inner core. Saturn keeps its rings. The breadcrumb reads `Universe › Milky Way › Solar System › Earth`.
- **Heart.** Left and right atria and ventricles, aorta, pulmonary artery, vena cava, the four valves, coronary vessels, plus the lungs and trachea. A frontal clip shows the chambers. The left ventricle and the aorta open one level deeper.
- **Search and describe.** Presets include solar panel, jet engine, camera lens, bicycle, plant cell, volcano, eye, watch, and rocket. Anything else gets a structured multi-part diagram synthesized in the browser, with one part that opens further.
- **Photograph.** Drag in an image or use Image. It becomes stacked planes: subject estimate, source print, background, edge trace, and posterized color. Shift-click to drop a note. The file never leaves the browser.
- **Hands, voice, pointer, and keys** all drive the same explode factor, orbit, selection, and dive stack.

## Controls

### Hands

Turn on **Hands** (or press `H`). The first launch loads MediaPipe Hands from a CDN and asks for the camera. A corner picture-in-picture shows the mirrored camera with the hand skeleton and a gesture badge.

| Gesture | Result |
| --- | --- |
| Open palm | Explode |
| Closed fist | Assemble |
| Two-hand spread | Explode by the distance between your hands |
| Slide sideways | Orbit |
| Point and pinch | Select the part under your index finger. Pinch the same part again to dive in |

If the camera is missing or permission is denied, the panel explains that instead of failing silently.

### Voice

Turn on **Voice** (or press `V`). Chrome and Edge expose the Web Speech API this uses. A pill shows the live transcript.

Say `explode`, `expand`, `assemble`, `reset`, `show drone`, `show universe`, `show heart`, `dive in`, `go back`, `rotate`, `zoom in`, `zoom out`, or `describe` followed by an object (`describe a solar panel`).

### Pointer

Drag to orbit. Scroll, or pinch with two fingers, to zoom. Hover shows a callout. Click inspects a part. Double-click dives into it. The slider at the bottom is the same explode value the gestures write. The breadcrumb jumps back up the hierarchy.

On a photograph, Shift-click drops an annotation hotspot. Edit the note in the inspector.

### Keyboard

| Key | Action |
| --- | --- |
| `Space` | Toggle explode and assemble |
| Arrow keys | Rotate |
| `+` / `-` | Adjust explode |
| `Enter` | Dive into the selected part |
| `Backspace` or `Esc` | Step back up. `Esc` also closes this help panel |
| `1` `2` `3` | Drone, cosmos, heart |
| `H` | Hand tracking |
| `V` | Voice |
| `?` | Shortcuts |

## Local development

```bash
npm install
npm run dev
```

Vite serves the app at `http://127.0.0.1:5173`. In dev and in `npm run preview`, `POST /api/generate` answers locally so the search bar never depends on a missing function. The response leaves the diagram to the in-browser synthesizer.

```bash
npm run build
npm run preview
```

The production build is written to `dist/`.

## Cloudflare Pages

Connect this repository to Cloudflare Pages:

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Functions | `functions/` (Pages picks this up from the project root) |

`functions/api/generate.js` is the optional model hook.

- `GET /api/generate` reports whether a key is configured.
- `POST /api/generate` with `{ "query": "jet engine" }` calls an OpenAI-compatible chat API when `OPENAI_API_KEY` or `LLM_API_KEY` is set.
- Optional: `LLM_API_BASE` (default `https://api.openai.com/v1`) and `LLM_MODEL` (default `gpt-4o-mini`).
- With no key, the function returns `{ "source": "client", "assembly": null }` and the page keeps the diagram it already built.

Set the key in the Pages project environment. It is read only inside the function and is not shipped to the browser.

Direct-upload deploys of the `dist/` folder alone do not include Pages Functions. Use a Git-connected project so `functions/` is deployed next to the static build.

## Project layout

```
index.html
functions/api/generate.js    optional LLM hook
src/main.js
src/app.js                   scene, loop, and the four inputs
src/engine/                  assembly graph, camera, materials
src/scenes/                  drone, universe, heart
src/controls/handTracking.js
src/controls/voiceControl.js
src/controls/keyboardControl.js
src/controls/pointerControl.js
src/generator/proceduralModel.js
src/generator/knowledge.js
src/generator/photoDissector.js
src/ui/hud.js
```

## Notes

Hand tracking and voice both need a secure context (`https` or `localhost`) and a user gesture, which the toggle buttons provide. The 3D scenes do not. Search, explode, dive, and photograph dissection run with no API key and no camera.

---

## Portfolio summary

**Unfold** is listed on [charlenecordero.com/portfolio](https://charlenecordero.com/portfolio) under **AR/VR & Spatial 3D**.

An interactive exploded-view spatial explorer with hand-wave camera and voice controls. Open a machine, body, or system from a preset, search, photo, or prompt.

- **Portfolio status:** Prototype (demo deployment coming soon)
- **Live demo:** None published yet
- **Portfolio tags:** Three.js, MediaPipe Hands, Web Speech API, JavaScript

## Architecture

```mermaid
flowchart LR
  I[Preset, search, photo, or prompt] --> G[Procedural model generator]
  H[Hands, voice, pointer, keyboard] --> A[App loop]
  G --> A
  A --> E[Assembly graph and camera rig]
  E --> S[Three.js scene]
  A -. optional .-> F[Pages Function /api/generate]
```

## Tech stack

- Three.js
- MediaPipe Hands
- Web Speech API
- JavaScript and Vite
- Cloudflare Pages Functions (optional model hook)

## Status

Prototype. The source in this repository came from the `cursor/unfold-3d-explorer-c7d3` branch. No public demo is deployed yet.

## Roadmap

- Publish a demo deployment
- More preset objects
- Phone-friendly hand and voice controls

## License

No license file is included yet. Until one is added, all rights are reserved by the author. Ask before reusing the code or content.

## Author

Charlene Cordero — [charlenecordero.com](https://charlenecordero.com) · [Portfolio](https://charlenecordero.com/portfolio) · GitHub [@chainnes](https://github.com/chainnes)
