import * as THREE from 'three';
import { Assembly } from './engine/assembly.js';
import { CameraRig } from './engine/cameraRig.js';
import { createGround, createStarfield } from './engine/stage.js';
import { SCENES, routeQuery } from './scenes/index.js';
import { createHandTracking } from './controls/handTracking.js';
import { createKeyboard } from './controls/keyboardControl.js';
import { createPointer } from './controls/pointerControl.js';
import { createVoiceControl } from './controls/voiceControl.js';
import { coerceAssembly, listSuggestions, schemaToSpec, synthesize } from './generator/proceduralModel.js';
import { createHotspotSpec, createPhotoSpec } from './generator/photoDissector.js';
import { createHud } from './ui/hud.js';

const VIEWS = {
  drone: { theta: 0.78, phi: 1.04 },
  universe: { theta: 0.35, phi: 1.12 },
  heart: { theta: 0.45, phi: 1.12 },
};

export function createApp() {
  const canvas = document.getElementById('view');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  } catch (error) {
    console.error(error);
    document.getElementById('fatal').hidden = false;
    return;
  }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.localClippingEnabled = true;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#070910');
  const camera = new THREE.PerspectiveCamera(42, 1, 0.02, 500);
  const rig = new CameraRig(camera);
  rig.allowIdle = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stars = createStarfield();
  const ground = createGround();
  scene.add(stars, ground);

  const hemi = new THREE.HemisphereLight('#e7eefb', '#2a211c', 0.85);
  const key = new THREE.DirectionalLight('#fff8f2', 2.35);
  key.position.set(5.5, 8.5, 6.5);
  const rim = new THREE.DirectionalLight('#9ec0ff', 1.15);
  rim.position.set(-7, 3.5, -4);
  const fill = new THREE.DirectionalLight('#ffd0b0', 0.55);
  fill.position.set(-2, 1.5, 6);
  const under = new THREE.DirectionalLight('#dbe7ff', 0.35);
  under.position.set(0, -6, 2);
  scene.add(hemi, key, rim, fill, under);

  const raycaster = new THREE.Raycaster();
  raycaster.params.Points.threshold = 0.18;
  const pointer = new THREE.Vector2();
  const labelAnchor = new THREE.Vector3();

  let assembly = null;
  let currentScene = 'drone';
  let requestToken = 0;
  let handNdc = null;

  const hud = createHud({
    search: (query) => runSearch(query),
    suggestions: () => listSuggestions(),
    explode: (value) => assembly?.setExplode(value),
    scene: (id) => showScene(id),
    file: (file) => loadPhoto(file),
    hand: () => toggleHand(),
    voice: () => toggleVoice(),
    crumb: (index) => {
      const path = assembly.path();
      if (!path[index]) return;
      assembly.setFocus(path[index]);
      frameAssembly();
      refreshHud();
    },
    dive: () => dive(),
    back: () => back(),
    outline: (id, deep) => {
      const node = assembly.byId.get(id);
      if (!node) return;
      if (deep && assembly.contentChildren(node).length) {
        assembly.setFocus(node);
        frameAssembly();
      } else assembly.select(node);
      refreshHud();
    },
    label: (id, deep) => {
      const node = assembly.byId.get(id);
      if (!node) return;
      if (deep && assembly.contentChildren(node).length) {
        assembly.setFocus(node);
        frameAssembly();
      } else assembly.select(node);
      refreshHud();
    },
    note: (text, id) => {
      const node = assembly?.byId.get(id);
      if (!node?.spec.annotatable) return;
      node.spec.note = text;
      node.spec.summary = text;
      node.spec.detail = text;
    },
  });

  const hand = createHandTracking({
    video: document.getElementById('pip-video'),
    canvas: document.getElementById('pip-canvas'),
    onStatus: ({ state, message }) => {
      if (state === 'live') hud.setGesture('Looking for a hand');
      if (state === 'error') hud.setHandError(message);
    },
  });
  const voice = createVoiceControl({
    onCommand: (command) => applyVoice(command),
    onTranscript: (text) => hud.setTranscript(text),
    onStatus: ({ state, message }) => {
      if (state === 'error') hud.showToast(message);
    },
  });

  createPointer(canvas, {
    onPick: (ndc, info) => onPick(ndc, info),
    onHover: (ndc, gesture) => {
      if (gesture?.orbitX || gesture?.orbitY) rig.orbit(gesture.orbitX || 0, gesture.orbitY || 0);
      if (gesture?.zoom) rig.zoom(gesture.zoom);
      if (!assembly || !ndc || handNdc) return;
      pointer.set(ndc.x, ndc.y);
      const picked = pick(pointer);
      assembly.hover(picked?.node || null);
    },
  });
  createKeyboard({
    isTyping: () => hud.isTyping(),
    helpOpen: () => hud.helpOpen(),
    handlers: {
      help: () => (hud.helpOpen() ? hud.closeHelp() : hud.openHelp()),
      closeHelp: () => hud.closeHelp(),
      toggleExplode: () => assembly?.toggleExplode(),
      orbit: (yaw, pitch) => rig.orbit(yaw, pitch),
      bumpExplode: (delta) => assembly?.setExplode((assembly.explodeTarget ?? 0) + delta),
      dive: () => dive(),
      back: () => back(),
      scene: (id) => showScene(id),
      hand: () => toggleHand(),
      voice: () => toggleVoice(),
    },
  });

  window.addEventListener('dragover', (event) => {
    if (![...event.dataTransfer.types].includes('Files')) return;
    event.preventDefault();
    hud.showDrop(true);
  });
  window.addEventListener('dragleave', (event) => {
    if (event.target === document.documentElement || event.target === document.body) hud.showDrop(false);
  });
  window.addEventListener('drop', (event) => {
    const file = event.dataTransfer?.files?.[0];
    if (!file) return;
    event.preventDefault();
    hud.showDrop(false);
    loadPhoto(file);
  });
  window.addEventListener('resize', resize);
  resize();

  showScene('drone');
  let last = performance.now();
  requestAnimationFrame(function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (hand.enabled) {
      const gesture = hand.update(now);
      if (gesture) applyGesture(gesture);
    }
    assembly?.update(dt);
    stars.rotation.y += dt * 0.008;
    rig.update(dt);
    updateLabels();
    if (assembly) hud.setExplode(assembly.explode);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  });

  function resize() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    rig.composition = width < 900 ? 0 : 0.16;
  }

  function showScene(id) {
    currentScene = id;
    requestToken += 1;
    mount(SCENES[id].create(), { frameView: VIEWS[id] });
    hud.showToast(id === 'universe' ? 'Cosmos' : id === 'heart' ? 'Heart' : 'Drone');
  }

  function mount(spec, options = {}) {
    if (assembly) {
      scene.remove(assembly.root);
      assembly.dispose();
    }
    assembly = new Assembly(spec);
    scene.add(assembly.root);
    applyEnvironment(spec);
    if (options.path?.length) assembly.focusPath(options.path);
    frameAssembly(options.frameView);
    refreshHud();
  }

  function applyEnvironment(spec) {
    const env = spec.environment || 'lab';
    if (env === 'space') {
      scene.background.set('#03040c');
      stars.visible = true;
      stars.material.opacity = 0.95;
      key.intensity = 2.05;
      hemi.intensity = 0.55;
    } else if (env === 'clinical') {
      scene.background.set('#141820');
      stars.visible = false;
      key.intensity = 2.2;
      hemi.intensity = 0.95;
    } else {
      scene.background.set('#080b12');
      stars.visible = true;
      stars.material.opacity = 0.38;
      key.intensity = 2.45;
      hemi.intensity = 0.9;
    }
    if (spec.ground) {
      ground.visible = true;
      ground.position.y = spec.ground.y;
      const scale = spec.ground.scale || 4;
      ground.scale.set(scale, scale, scale);
    } else {
      ground.visible = false;
    }
  }

  function frameAssembly(view) {
    const box = assembly.bounds();
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const radius = Math.max(size.x, size.y, size.z) * 1.25 + 0.4;
    rig.frame(center, Number.isFinite(radius) ? radius : 6, view || null);
  }

  function refreshHud() {
    if (!assembly) return;
    const path = assembly.path();
    const selected = assembly.selected;
    const subject = selected || assembly.focus;
    hud.setScene(currentScene);
    hud.setBreadcrumb(path.map((node, index) => ({
      label: node.spec.name,
      current: index === path.length - 1,
    })));
    hud.setInspector({
      kicker: subject.spec.category || assembly.spec.category || 'Unfold',
      title: subject.spec.name,
      summary: subject.spec.summary || '',
      detail: subject.spec.detail || '',
      notes: subject === assembly.focus ? assembly.spec.notes : subject.spec.notes,
      specs: subject.spec.specs || [],
      canDive: assembly.contentChildren(subject).length > 0 && subject !== assembly.focus,
      canBack: !!assembly.focus.parent,
      outline: assembly.contentChildren().map((node) => ({
        id: node.spec.id,
        name: node.spec.name,
        active: node === selected,
        dive: assembly.contentChildren(node).length > 0,
      })),
      annotatable: !!subject.spec.annotatable,
      note: subject.spec.note || '',
      noteId: subject.spec.id,
    });
    hud.setExplode(assembly.explode);
  }

  function pick(ndc) {
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObject(assembly.root, true);
    for (const hit of hits) {
      if (hit.object.userData.passive) continue;
      const node = hit.object.userData.node;
      if (!node || node.decorative) continue;
      let cursor = hit.object;
      let shown = true;
      while (cursor) {
        if (cursor.visible === false) { shown = false; break; }
        cursor = cursor.parent;
      }
      if (!shown) continue;
      return { node, hit };
    }
    return null;
  }

  function onPick(ndc, { double, shift }) {
    pointer.set(ndc.x, ndc.y);
    const picked = pick(pointer);
    if (shift && assembly.spec.photo && picked) {
      addNote(picked.hit.point);
      return;
    }
    if (!picked) {
      assembly.select(null);
      refreshHud();
      return;
    }
    if (double && assembly.contentChildren(picked.node).length) {
      assembly.setFocus(picked.node);
      frameAssembly();
      refreshHud();
      return;
    }
    assembly.select(picked.node);
    refreshHud();
  }

  function addNote(worldPoint) {
    const point = worldPoint.clone();
    assembly.node.group.worldToLocal(point);
    const index = assembly.spec.nextHotspot || 4;
    assembly.spec.nextHotspot = index + 1;
    const node = assembly.addChild(assembly.node, createHotspotSpec(
      [point.x, point.y, point.z + 0.08],
      index,
      'A note dropped on this photograph.',
    ));
    assembly.select(node);
    refreshHud();
  }

  function dive(node) {
    const target = node || assembly.selected;
    if (!target) {
      hud.showToast('Select a part, then dive in');
      return;
    }
    if (!assembly.contentChildren(target).length) {
      hud.showToast(`${target.spec.name} is a base part`);
      return;
    }
    assembly.setFocus(target);
    frameAssembly();
    refreshHud();
  }

  function back() {
    if (hud.helpOpen()) {
      hud.closeHelp();
      return;
    }
    if (assembly.back()) {
      frameAssembly();
      refreshHud();
      return;
    }
    assembly.setExplode(assembly.spec.initialExplode ?? 0.2);
    rig.resetAngles();
    frameAssembly(VIEWS[currentScene] || null);
    refreshHud();
  }

  async function runSearch(query) {
    const text = query.trim();
    if (!text) return;
    const route = routeQuery(text);
    if (route) {
      currentScene = route.scene;
      requestToken += 1;
      mount(SCENES[route.scene].create(), {
        path: route.path,
        frameView: route.path.length ? null : VIEWS[route.scene],
      });
      hud.showToast(route.path.length ? `Opened ${text}` : SCENES[route.scene].label);
      return;
    }
    const token = ++requestToken;
    currentScene = null;
    mount(schemaToSpec(synthesize(text)));
    hud.showToast(`Unfolding ${text}`);
    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ query: text }),
      });
      if (!response.ok || token !== requestToken) return;
      const data = await response.json();
      const assemblySchema = data.assembly ? coerceAssembly(data.assembly, text) : null;
      if (!assemblySchema || token !== requestToken || data.source !== 'llm') return;
      currentScene = null;
      mount(schemaToSpec(assemblySchema));
      hud.showToast('Refined with the model hook');
    } catch {
      /* The browser synthesizer already drew the assembly. */
    }
  }

  async function loadPhoto(file) {
    if (!file.type?.startsWith('image/')) {
      hud.showToast('Choose an image file');
      return;
    }
    try {
      const spec = await createPhotoSpec(file);
      currentScene = null;
      requestToken += 1;
      mount(spec, { frameView: { theta: 0.15, phi: 1.35 } });
      hud.showToast('Photograph dissected into layers');
    } catch (error) {
      console.error(error);
      hud.showToast(error.message || 'Could not read that image');
    }
  }

  async function toggleHand() {
    try {
      const on = await hand.toggle();
      hud.setHand(on);
      if (!on) {
        handNdc = null;
        hud.setReticle(0, 0, false);
      }
      hud.showToast(on ? 'Hand tracking on' : 'Hand tracking off');
    } catch (error) {
      hud.setHand(false);
      hud.setHandError(error.message);
      hud.showToast(error.message);
    }
  }

  function toggleVoice() {
    try {
      const on = voice.toggle();
      hud.setVoice(on);
      hud.showToast(on ? 'Listening' : 'Voice off');
    } catch (error) {
      hud.setVoice(false);
      hud.showToast(error.message);
    }
  }

  function applyVoice(command) {
    if (command.type === 'explode') assembly.setExplode(1);
    else if (command.type === 'assemble') assembly.setExplode(0);
    else if (command.type === 'reset') {
      assembly.setFocus(assembly.node);
      assembly.setExplode(assembly.spec.initialExplode ?? 0.18);
      rig.resetAngles();
      frameAssembly(VIEWS[currentScene] || { theta: 0.6, phi: 1.05 });
      refreshHud();
    } else if (command.type === 'dive') dive();
    else if (command.type === 'back') back();
    else if (command.type === 'zoom-in') rig.zoom(0.84);
    else if (command.type === 'zoom-out') rig.zoom(1.18);
    else if (command.type === 'rotate') rig.orbit(0.8, 0);
    else if (command.type === 'scene') showScene(command.id);
    else if (command.type === 'describe') runSearch(command.query);
  }

  function applyGesture(gesture) {
    if (gesture.explode != null) assembly.setExplode(gesture.explode);
    if (gesture.orbitX) rig.orbit(gesture.orbitX, 0);
    hud.setGesture(gesture.label || 'Hand tracked');
    if (gesture.ndc) {
      handNdc = gesture.ndc;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      hud.setReticle((gesture.ndc.x * 0.5 + 0.5) * width, (-gesture.ndc.y * 0.5 + 0.5) * height, true);
      pointer.set(gesture.ndc.x, gesture.ndc.y);
      const picked = pick(pointer);
      assembly.hover(picked?.node || null);
      if (gesture.pinchStart && picked) {
        if (assembly.selected === picked.node) dive(picked.node);
        else {
          assembly.select(picked.node);
          refreshHud();
        }
      }
    } else {
      handNdc = null;
      hud.setReticle(0, 0, false);
    }
  }

  function updateLabels() {
    if (!assembly) return;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const items = [];
    assembly.contentChildren().forEach((node) => {
      const hot = node === assembly.selected || node === assembly.hovered;
      if (!hot && assembly.explode < 0.2) return;
      node.group.getWorldPosition(labelAnchor);
      labelAnchor.project(camera);
      if (labelAnchor.z < -1 || labelAnchor.z > 1) return;
      const x = (labelAnchor.x * 0.5 + 0.5) * width;
      const y = (-labelAnchor.y * 0.5 + 0.5) * height;
      if (x < 8 || y < 8 || x > width - 8 || y > height - 8) return;
      items.push({
        id: node.spec.id || node.spec.name,
        name: node.spec.name,
        x,
        y,
        hot,
      });
    });
    hud.setLabels(items);
  }
}
