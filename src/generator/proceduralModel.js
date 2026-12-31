import * as THREE from 'three';
import { physicalMaterial } from '../engine/materials.js';
import { PRESETS } from './knowledge.js';

const SHAPES = new Set(['box', 'sphere', 'cylinder', 'cone', 'torus', 'capsule', 'disc', 'tube', 'fan', 'wheel', 'iris', 'helix', 'ring']);

export function normalizeQuery(query) {
  return String(query || '').toLowerCase().replace(/[^a-z0-9\s'-]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function findPreset(query) {
  const q = normalizeQuery(query);
  if (!q) return null;
  let best = null;
  let bestLen = 0;
  PRESETS.forEach((preset) => {
    preset.aliases.forEach((alias) => {
      if (q.includes(alias) && alias.length > bestLen) {
        best = preset;
        bestLen = alias.length;
      }
    });
  });
  return best ? best.create() : null;
}

export function listSuggestions() {
  return PRESETS.map((preset) => preset.create().name);
}

function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hsl(h, s, l) {
  return `#${new THREE.Color().setHSL(h, s, l).getHexString()}`;
}

function titleCase(text) {
  const clean = String(text || '').trim().replace(/\s+/g, ' ');
  if (!clean) return 'Custom assembly';
  return clean.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function clipText(value, max) {
  const text = String(value || '').replace(/\s+/g, ' ').trim();
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1).trim()}…`;
}

function num(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function vec(value, fallback) {
  if (!Array.isArray(value) || value.length < 3) return fallback;
  return [num(value[0], fallback[0]), num(value[1], fallback[1]), num(value[2], fallback[2])];
}

function layoutParts(parts) {
  const count = parts.length;
  parts.forEach((part, index) => {
    const angle = (index / Math.max(count, 1)) * Math.PI * 2;
    const ring = index === 0 ? 0 : 0.95;
    if (!part.position) {
      part.position = [Math.cos(angle) * ring, (index - (count - 1) / 2) * 0.04, Math.sin(angle) * ring];
    }
    if (!part.explode) {
      part.explode = [Math.cos(angle) * 1.25, (index - (count - 1) / 2) * 0.32, Math.sin(angle) * 1.25];
    }
  });
  return parts;
}

const ARCHETYPES = [
  {
    test: /electric|motor|rotor|coil|winding/,
    parts: [
      ['Housing', 'box', 'The enclosure that locates every other part of the {name}.'],
      ['Stator', 'cylinder', 'The stationary magnetic circuit.'],
      ['Rotor', 'cylinder', 'The part that turns.'],
      ['Windings', 'helix', 'Copper that carries the working current.'],
      ['Shaft', 'cylinder', 'Delivers torque out of the housing.'],
      ['Bearings', 'torus', 'Keep the shaft concentric while it spins.'],
    ],
  },
  {
    test: /optic|telescope|microscope|prism/,
    parts: [
      ['Objective', 'disc', 'The first optical surface of the {name}.'],
      ['Barrel', 'cylinder', 'Holds the elements on a common axis.'],
      ['Focus group', 'disc', 'Moves to place the image.'],
      ['Aperture', 'iris', 'Limits the bundle of rays.'],
      ['Eyepiece', 'disc', 'The element nearest the eye or the sensor.'],
      ['Mount', 'cylinder', 'The mechanical interface.'],
    ],
  },
  {
    test: /cell|organ|tissue|bio|leaf|root/,
    parts: [
      ['Outer wall', 'sphere', 'The boundary that gives the {name} its shape.'],
      ['Membrane', 'sphere', 'Controls what crosses into the interior.'],
      ['Nucleus', 'sphere', 'Holds the genetic material.'],
      ['Energy organelle', 'capsule', 'Where the {name} produces usable energy.'],
      ['Fluid volume', 'sphere', 'The aqueous interior the other parts float in.'],
      ['Transport stack', 'disc', 'Sorts and packages material for delivery.'],
    ],
  },
  {
    test: /planet|moon|crust|geology|asteroid/,
    parts: [
      ['Crust', 'sphere', 'The outer shell of the {name}.'],
      ['Mantle', 'sphere', 'The thick rocky or icy middle.'],
      ['Core', 'sphere', 'The dense interior.'],
      ['Atmosphere', 'sphere', 'The gas bound to the {name}, if it can hold one.'],
      ['Field', 'torus', 'A stand-in for a magnetic field or ring system.'],
    ],
  },
  {
    test: /engine|turbine|combust|piston/,
    parts: [
      ['Intake', 'cone', 'Where the working fluid enters the {name}.'],
      ['Compressor', 'cylinder', 'Raises pressure before combustion.'],
      ['Combustor', 'torus', 'Where chemical energy is released.'],
      ['Turbine', 'fan', 'Extracts work from the hot flow.'],
      ['Exhaust', 'cone', 'Where the flow leaves.'],
      ['Accessory drive', 'box', 'Powers pumps and control hardware.'],
    ],
  },
  {
    test: /computer|phone|circuit|pcb|laptop|processor/,
    parts: [
      ['Chassis', 'box', 'The body of the {name}.'],
      ['Main board', 'box', 'The substrate everything else is soldered to.'],
      ['Processor', 'box', 'The part that executes the work.'],
      ['Memory', 'box', 'Short-term storage beside the processor.'],
      ['Power stage', 'box', 'Regulates voltage for the logic.'],
      ['Display', 'box', 'The surface a person looks at.'],
    ],
  },
];

function grammar(query) {
  const name = titleCase(query);
  const rng = mulberry32(hashString(normalizeQuery(query) || 'object'));
  const hue = rng();
  const archetype = ARCHETYPES.find((entry) => entry.test.test(normalizeQuery(query)));
  const templates = archetype ? archetype.parts : [
    ['Housing', 'box', 'The outer shell of the {name}.'],
    ['Primary mechanism', 'cylinder', 'The part that does the main job of the {name}.'],
    ['Power unit', 'box', 'Stores or delivers the energy the {name} runs on.'],
    ['Control module', 'box', 'Decides how the other parts behave.'],
    ['Interface', 'disc', 'The surface a person or the environment touches.'],
    ['Sensor', 'sphere', 'Measures something the {name} has to know.'],
    ['Output stage', 'cone', 'Where the result of the {name} leaves the assembly.'],
  ];
  const shapes = ['box', 'sphere', 'cylinder', 'cone', 'torus', 'capsule', 'disc'];
  const parts = templates.map(([label, shape, blurb], index) => {
    const useShape = archetype ? shape : shapes[(index + Math.floor(rng() * 3)) % shapes.length];
    const scale = 0.45 + rng() * 0.35;
    return {
      name: label,
      summary: blurb.replaceAll('{name}', name),
      detail: `${blurb.replaceAll('{name}', name)} This breakdown is a structured diagram synthesized in the browser from the description “${query.trim()}”. Names follow the object’s function rather than a scanned mesh.`,
      shape: useShape,
      size: useShape === 'sphere' || useShape === 'cone' || useShape === 'disc' ? [scale] : [scale, scale * (0.4 + rng() * 0.5), scale * (0.6 + rng() * 0.4)],
      color: hsl((hue + index * 0.13) % 1, 0.45, 0.45 + (index % 3) * 0.08),
      metalness: rng() * 0.6,
      roughness: 0.3 + rng() * 0.4,
      spin: index === 1 ? 0.8 : 0,
    };
  });
  parts[1].children = [
    {
      name: 'Drive',
      summary: `The active element inside the primary mechanism of the ${name}.`,
      detail: 'A deeper layer of the same diagram: the piece that moves, heats, or computes.',
      shape: 'cylinder',
      size: [0.28, 0.2, 0.28],
      color: hsl((hue + 0.08) % 1, 0.5, 0.55),
      explode: [0, 0.45, 0],
    },
    {
      name: 'Coupling',
      summary: 'Connects the drive to the rest of the assembly.',
      detail: 'The interface between the core mechanism and the parts around it.',
      shape: 'torus',
      size: [0.2, 0.04],
      color: hsl((hue + 0.2) % 1, 0.35, 0.6),
      explode: [0.4, 0.1, 0],
    },
    {
      name: 'Bearing',
      summary: 'Lets the moving part turn without shaking the housing apart.',
      detail: 'A support that takes load while allowing the intended motion.',
      shape: 'torus',
      size: [0.16, 0.03],
      color: '#e5e7eb',
      metalness: 0.8,
      explode: [-0.35, 0.1, 0.2],
    },
  ];
  layoutParts(parts);
  return {
    id: `synth-${hashString(name).toString(16)}`,
    name,
    category: 'Synthesized',
    environment: 'lab',
    summary: `A multi-part exploded diagram of ${name}.`,
    detail: `No preset matched “${query.trim()}”, so Unfold built a labeled assembly from a parts grammar: housing, mechanism, power, control, and the interfaces between them. One part opens into a deeper layer. A Pages function at /api/generate can replace this diagram later if an LLM key is configured.`,
    notes: ['Generated entirely in the browser.', 'Drag the explode slider or open your hand to separate the parts.'],
    source: 'grammar',
    initialExplode: 0.48,
    parts,
  };
}

export function synthesize(query) {
  const text = String(query || '').trim();
  if (!text) return grammar('custom object');
  const preset = findPreset(text);
  if (preset) return { ...preset, source: 'preset' };
  return grammar(text);
}

function cleanPart(raw, index) {
  if (!raw || typeof raw !== 'object') return null;
  const name = clipText(raw.name || raw.label, 60);
  if (!name) return null;
  const shape = SHAPES.has(raw.shape) ? raw.shape : 'box';
  const part = {
    name,
    summary: clipText(raw.summary || raw.description, 220) || `${name} is one layer of this assembly.`,
    detail: clipText(raw.detail || raw.description, 500) || `${name} is drawn as a ${shape} so it can be selected, exploded, and read on its own.`,
    shape,
    size: Array.isArray(raw.size) ? raw.size.slice(0, 3).map((value, i) => Math.min(4, Math.max(0.02, num(value, 0.4)))) : [0.45, 0.3, 0.45],
    color: /^#[0-9a-fA-F]{6}$/.test(raw.color || '') ? raw.color : hsl((index * 0.17) % 1, 0.4, 0.55),
    metalness: Math.min(1, Math.max(0, num(raw.metalness, 0.3))),
    roughness: Math.min(1, Math.max(0, num(raw.roughness, 0.45))),
  };
  if (Array.isArray(raw.position)) part.position = vec(raw.position, [0, 0, 0]);
  if (Array.isArray(raw.explode)) part.explode = vec(raw.explode, [0, 0.4, 0]);
  if (Array.isArray(raw.rotation)) part.rotation = vec(raw.rotation, [0, 0, 0]);
  if (Array.isArray(raw.children)) {
    part.children = raw.children.slice(0, 6).map((child, childIndex) => cleanPart(child, childIndex)).filter(Boolean);
  }
  return part;
}

export function coerceAssembly(raw, query) {
  if (!raw || typeof raw !== 'object') return null;
  const incoming = Array.isArray(raw.parts) ? raw.parts : Array.isArray(raw.children) ? raw.children : null;
  if (!incoming?.length) return null;
  const parts = incoming.slice(0, 14).map((part, index) => cleanPart(part, index)).filter(Boolean);
  if (parts.length < 2) return null;
  layoutParts(parts.filter((part) => !part.position));
  parts.forEach((part) => {
    if (!part.position || !part.explode) layoutParts([part]);
  });
  if (parts.some((part) => !part.position)) layoutParts(parts);
  return {
    id: `llm-${hashString(String(query || raw.name || 'llm')).toString(16)}`,
    name: clipText(raw.name, 80) || titleCase(query),
    category: 'Synthesized',
    environment: 'lab',
    summary: clipText(raw.summary, 280) || `An exploded study of ${query}.`,
    detail: clipText(raw.detail, 700) || 'This breakdown was returned by /api/generate.',
    notes: ['Returned by the optional /api/generate hook.'],
    source: 'llm',
    initialExplode: 0.45,
    parts,
  };
}

function materialFor(part) {
  const material = physicalMaterial({
    color: part.color || '#cbd5e1',
    map: part.map || null,
    emissive: part.emissive || '#000000',
    emissiveIntensity: part.emissiveIntensity || 0,
    metalness: part.metalness ?? 0.28,
    roughness: part.roughness ?? 0.42,
    transparent: part.opacity != null && part.opacity < 0.98,
    opacity: part.opacity ?? 1,
  });
  if (part.opacity != null && part.opacity < 1) material.depthWrite = false;
  if (part.clip) {
    material.clippingPlanes = [new THREE.Plane(new THREE.Vector3(1, 0, 0), 0.05)];
    material.side = THREE.DoubleSide;
  }
  return material;
}

function tag(mesh) {
  mesh.userData.shell = true;
  return mesh;
}

function addGeometry(host, geometry, material) {
  host.add(tag(new THREE.Mesh(geometry, material)));
}

function buildFan(host, size, material) {
  const radius = size[0] || 0.6;
  const thick = size[1] || 0.06;
  const blades = Math.max(3, Math.round(size[2] || 12));
  addGeometry(host, new THREE.CylinderGeometry(radius * 0.16, radius * 0.2, thick, 18), material);
  for (let i = 0; i < blades; i += 1) {
    const angle = (i / blades) * Math.PI * 2;
    const blade = tag(new THREE.Mesh(new THREE.BoxGeometry(radius * 0.72, thick * 0.28, radius * 0.1), material.clone()));
    blade.position.set(Math.cos(angle) * radius * 0.45, 0, Math.sin(angle) * radius * 0.45);
    blade.rotation.y = -angle;
    blade.rotation.x = 0.45;
    host.add(blade);
  }
}

function buildWheel(host, size, material) {
  const radius = size[0] || 0.45;
  const tube = size[1] || 0.07;
  addGeometry(host, new THREE.TorusGeometry(radius, tube, 12, 28), material);
  addGeometry(host, new THREE.TorusGeometry(radius * 0.78, tube * 0.28, 8, 24), material.clone());
  const hub = tag(new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.12, radius * 0.12, tube * 2.4, 16), material.clone()));
  hub.rotation.x = Math.PI / 2;
  host.add(hub);
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const spoke = tag(new THREE.Mesh(new THREE.BoxGeometry(radius * 0.72, tube * 0.18, tube * 0.18), material.clone()));
    spoke.position.set(Math.cos(angle) * radius * 0.36, Math.sin(angle) * radius * 0.36, 0);
    spoke.rotation.z = angle;
    host.add(spoke);
  }
}

function buildIris(host, size, material) {
  const radius = size[0] || 0.3;
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2;
    const blade = tag(new THREE.Mesh(new THREE.BoxGeometry(radius * 0.16, radius * 0.62, size[1] || 0.03), material.clone()));
    blade.position.set(Math.cos(angle) * radius * 0.28, Math.sin(angle) * radius * 0.28, 0);
    blade.rotation.z = angle + 0.6;
    host.add(blade);
  }
  const hole = tag(new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, 0.02, 20), material.clone()));
  hole.rotation.x = Math.PI / 2;
  host.add(hole);
}

function buildHelix(host, size, material) {
  const radius = size[0] || 0.28;
  const height = size[1] || 0.6;
  const turns = size[2] || 5;
  const points = [];
  for (let i = 0; i <= 80; i += 1) {
    const t = i / 80;
    points.push(new THREE.Vector3(Math.cos(t * turns * Math.PI * 2) * radius, (t - 0.5) * height, Math.sin(t * turns * Math.PI * 2) * radius));
  }
  addGeometry(host, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 100, Math.max(0.015, radius * 0.12), 8, false), material);
}

function buildTube(host, part, material) {
  const points = (part.points || [[0, 0, 0], [0.4, 0.6, 0], [0.8, 0.2, 0]]).map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  if (points.length < 2) return;
  addGeometry(host, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 40, part.size?.[0] || 0.04, 8, false), material);
}

function geometryFor(part) {
  const size = part.size || [0.5, 0.4, 0.5];
  const a = size[0] || 0.4;
  const b = size[1] || a;
  const c = size[2] || a;
  switch (part.shape) {
    case 'sphere':
      return new THREE.SphereGeometry(a, 28, 20);
    case 'cylinder':
      return new THREE.CylinderGeometry(a, c || a, b, 28);
    case 'cone':
      return new THREE.ConeGeometry(a, b, 28);
    case 'torus':
      return new THREE.TorusGeometry(a, b || a * 0.15, 12, 28);
    case 'capsule':
      return new THREE.CapsuleGeometry(a, b, 6, 12);
    case 'disc': {
      const disc = new THREE.CylinderGeometry(a, a, b || 0.06, 32);
      disc.rotateX(Math.PI / 2);
      return disc;
    }
    case 'ring':
      return new THREE.RingGeometry(a, b || a * 1.4, 48);
    case 'box':
    default:
      return new THREE.BoxGeometry(a, b, c);
  }
}

function buildShape(group, part) {
  const host = new THREE.Group();
  if (part.spin) host.userData.spinSpeed = part.spin;
  group.add(host);
  const material = materialFor(part);
  if (part.scale) host.scale.set(part.scale[0] || 1, part.scale[1] || 1, part.scale[2] || 1);
  switch (part.shape) {
    case 'fan':
      buildFan(host, part.size || [0.6, 0.08, 12], material);
      break;
    case 'wheel':
      buildWheel(host, part.size || [0.45, 0.07], material);
      break;
    case 'iris':
      buildIris(host, part.size || [0.3, 0.03], material);
      break;
    case 'helix':
      buildHelix(host, part.size || [0.28, 0.6, 5], material);
      break;
    case 'tube':
      buildTube(host, part, material);
      break;
    default:
      addGeometry(host, geometryFor(part), material);
  }
}

function partToNode(part, index) {
  const id = part.id || `${(part.name || 'part').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${index}`;
  return {
    id,
    name: part.name,
    summary: part.summary,
    detail: part.detail,
    explode: part.explode || [0, 0, 0],
    initialExplode: part.initialExplode,
    specs: part.specs,
    notes: part.notes,
    stage: !!(part.children && part.children.length),
    build(group) {
      if (part.position) group.position.set(part.position[0], part.position[1], part.position[2]);
      if (part.rotation) group.rotation.set(part.rotation[0], part.rotation[1], part.rotation[2]);
      buildShape(group, part);
    },
    children: (part.children || []).map((child, childIndex) => partToNode(child, childIndex)),
  };
}

export function schemaToSpec(schema) {
  return {
    id: schema.id || 'assembly',
    name: schema.name || 'Assembly',
    category: schema.category || 'Synthesized',
    environment: schema.environment || 'lab',
    ground: schema.ground === undefined ? { y: -1.65, scale: 4.8 } : schema.ground,
    stage: true,
    initialExplode: schema.initialExplode ?? 0.4,
    summary: schema.summary || '',
    detail: schema.detail || '',
    notes: schema.notes || [],
    specs: schema.specs || (schema.source ? [{ k: 'Source', v: schema.source }] : []),
    build(group) {
      if (schema.rootRotation) group.rotation.set(schema.rootRotation[0], schema.rootRotation[1], schema.rootRotation[2]);
    },
    children: (schema.parts || []).map((part, index) => partToNode(part, index)),
  };
}
