import * as THREE from 'three';
import { getTexture, glowSprite, standardMaterial } from '../engine/materials.js';
import { addMesh } from './helpers.js';

const SECTION = new THREE.Plane(new THREE.Vector3(1, 0, 0), 0.02);

function sphereMaterial(def) {
  const material = standardMaterial({
    color: def.color || '#ffffff',
    map: def.map || null,
    emissive: def.emissive || '#1c2433',
    emissiveIntensity: def.emissiveIntensity ?? 0.22,
    roughness: def.roughness ?? 0.72,
    metalness: def.metalness ?? 0.04,
    transparent: (def.opacity ?? 1) < 1,
    opacity: def.opacity ?? 1,
  });
  if ((def.opacity ?? 1) < 1) material.depthWrite = false;
  if (def.clip) {
    material.clippingPlanes = [SECTION];
    material.side = THREE.DoubleSide;
  }
  return material;
}

function pointCloud({ count, radius, height, arms = 4, core = '#fff4d2', arm = '#c9dcff', dust = '#ffb7cf', twist = 3.4 }) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < count; i += 1) {
    const armIndex = i % arms;
    const t = Math.random() ** 0.72;
    const angle = t * Math.PI * twist + (armIndex * Math.PI * 2) / arms + (Math.random() - 0.5) * 0.35;
    const r = t * radius;
    const scatter = 0.08 + (1 - t) * height;
    positions[i * 3] = Math.cos(angle) * r + (Math.random() - 0.5) * scatter;
    positions[i * 3 + 1] = (Math.random() - 0.5) * height * (0.35 + (1 - t));
    positions[i * 3 + 2] = Math.sin(angle) * r + (Math.random() - 0.5) * scatter;
    if (t < 0.16) color.set(core);
    else if (Math.random() > 0.93) color.set(dust);
    else color.set(arm);
    color.multiplyScalar(0.65 + Math.random() * 0.5);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({
    size: Math.max(0.05, radius * 0.03),
    vertexColors: true,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    sizeAttenuation: true,
  }));
  points.userData.shell = true;
  points.userData.passive = true;
  points.raycast = () => {};
  return points;
}

function hitSphere(radius) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 18, 12),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  mesh.userData.shell = true;
  return mesh;
}

function clusterPoints(count, radius, colorHex) {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const color = new THREE.Color(colorHex);
  for (let i = 0; i < count; i += 1) {
    const r = Math.random() * radius;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.55;
    positions[i * 3 + 2] = r * Math.cos(phi);
    const c = color.clone().multiplyScalar(0.6 + Math.random() * 0.7);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const points = new THREE.Points(geometry, new THREE.PointsMaterial({
    size: 0.06,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    sizeAttenuation: true,
  }));
  points.userData.shell = true;
  points.userData.passive = true;
  points.raycast = () => {};
  return points;
}

function makeCluster(def) {
  return {
    id: def.id,
    name: def.name,
    summary: def.summary,
    detail: def.detail,
    stage: true,
    initialExplode: 0.45,
    explode: def.explode,
    build(group) {
      group.position.set(def.position[0], def.position[1], def.position[2]);
      group.add(clusterPoints(def.count || 420, 1.15, def.color));
      const glow = glowSprite(def.color, 2.6);
      glow.userData.shell = true;
      group.add(glow);
      group.add(hitSphere(1.2));
    },
    children: (def.stars || []).map((star, index) => ({
      id: `${def.id}-star-${index}`,
      name: star.name,
      summary: star.summary,
      detail: star.detail,
      explode: star.explode,
      build(group) {
        const glow = glowSprite(star.color || def.color, star.size || 0.7);
        glow.userData.shell = false;
        glow.userData.passive = false;
        glow.raycast = undefined;
        group.add(glow);
        addMesh(group, new THREE.SphereGeometry((star.size || 0.7) * 0.18, 16, 12), standardMaterial({
          color: star.color || '#fff6dd',
          emissive: star.color || '#ffd9a0',
          emissiveIntensity: 0.8,
          roughness: 0.4,
        }));
      },
    })),
  };
}

const BODIES = [
  {
    id: 'sun',
    name: 'Sun',
    summary: 'The G-type star that holds the system together.',
    detail: 'The Sun contains more than 99% of the solar system’s mass. Hydrogen fusion in the core releases the energy that eventually leaves as sunlight. Open it to separate the core, the radiative and convective zones, the photosphere, and the corona.',
    icon: 1.05,
    orbit: 0,
    spin: 0.18,
    map: 'sun',
    color: '#ffe0a6',
    emissive: '#ff8a2a',
    emissiveIntensity: 0.55,
    explodeMag: 0,
    speed: 0,
    initialExplode: 0.62,
    layers: [
      { id: 'corona', name: 'Corona', radius: 1.65, color: '#ffb15a', emissive: '#ff7a2a', emissiveIntensity: 0.7, opacity: 0.22, explode: [0, 1.35, 0], summary: 'The Sun’s outer atmosphere, millions of degrees hot.', detail: 'The corona is far hotter than the photosphere beneath it, a puzzle still studied as the coronal heating problem. We see it unaided only during a total eclipse. The solar wind streams outward from here.' },
      { id: 'photosphere', name: 'Photosphere', radius: 1.15, color: '#ffd27a', emissive: '#ff9a32', emissiveIntensity: 0.45, map: 'sun', explode: [0, 0.55, 0], summary: 'The visible surface, about 5,500 °C.', detail: 'The photosphere is the layer that emits the light we see. Sunspots are cooler magnetic knots in this layer. Granules are the tops of convection cells.' },
      { id: 'convective', name: 'Convective zone', radius: 0.92, color: '#ff8a3d', emissive: '#c2410c', emissiveIntensity: 0.25, explode: [0, -0.05, 0], summary: 'Where hot plasma rises and cooler plasma sinks.', detail: 'In the outer third of the Sun, energy travels mainly by convection. Those motions, twisted by rotation, help power the solar dynamo.' },
      { id: 'radiative', name: 'Radiative zone', radius: 0.62, color: '#ffb020', emissive: '#ea580c', emissiveIntensity: 0.3, explode: [0, -0.55, 0], summary: 'A dense shell where photons diffuse outward.', detail: 'A photon created in the core can take tens of thousands of years to random-walk through the radiative zone. The gas here is too stable for convection.' },
      { id: 'sun-core', name: 'Core', radius: 0.32, color: '#fff4d5', emissive: '#fff1c2', emissiveIntensity: 0.9, explode: [0, -1.15, 0], summary: 'The fusion furnace, around 15 million °C.', detail: 'Hydrogen nuclei fuse into helium in the inner quarter of the Sun’s radius. That reaction is what the rest of the system, including Earth, ultimately runs on.' },
    ],
  },
  {
    id: 'mercury',
    name: 'Mercury',
    summary: 'The smallest planet and the one nearest the Sun.',
    detail: 'Mercury has almost no atmosphere, so dayside temperatures soar and the night side plunges. Its oversized metal core is a clue to a violent early collision that stripped much of the mantle.',
    icon: 0.18,
    orbit: 2.15,
    speed: 0.55,
    spin: 0.4,
    map: 'mercury',
    color: '#ffffff',
    explodeMag: 0.7,
    layers: [
      { id: 'mercury-crust', name: 'Crust', radius: 0.85, color: '#c4bbb2', map: 'mercury', clip: true, explode: [0, 0.7, 0], summary: 'A thin, heavily cratered silicate crust.', detail: 'With no weather and almost no air, Mercury’s crust keeps scars from the early solar system. Ice hides in permanently shadowed polar craters.' },
      { id: 'mercury-mantle', name: 'Mantle', radius: 0.62, color: '#a15b3a', explode: [0, 0.1, 0], clip: true, summary: 'A relatively thin rocky mantle.', detail: 'Mercury’s mantle is thinner, compared with its core, than Earth’s. That is why the planet is so dense for its size.' },
      { id: 'mercury-core', name: 'Core', radius: 0.4, color: '#f0c14a', emissive: '#b45309', emissiveIntensity: 0.25, explode: [0, -0.65, 0], summary: 'A huge iron core, partly molten.', detail: 'The core is about 85% of Mercury’s radius. A still-liquid outer portion sustains a weak magnetic field, which surprised early flybys.' },
    ],
  },
  {
    id: 'venus',
    name: 'Venus',
    summary: 'Earth’s size, wrapped in a runaway greenhouse.',
    detail: 'Venus is similar to Earth in mass and radius, but a dense carbon-dioxide atmosphere presses on the surface at about 90 times Earth’s pressure and holds the ground near 460 °C.',
    icon: 0.28,
    orbit: 2.95,
    speed: 0.42,
    spin: 0.15,
    map: 'venus',
    color: '#fff6e4',
    explodeMag: 0.75,
    layers: [
      { id: 'venus-atm', name: 'Atmosphere', radius: 1.15, color: '#f3e2b0', opacity: 0.35, explode: [0, 0.9, 0], summary: 'Thick carbon-dioxide air and sulfuric clouds.', detail: 'The visible “surface” of Venus from space is the cloud deck, not the rock. Those clouds are sulfuric acid. The greenhouse effect here is the textbook runaway case.' },
      { id: 'venus-crust', name: 'Crust', radius: 0.9, color: '#d2a15a', map: 'venus', clip: true, explode: [0, 0.25, 0], summary: 'A basaltic crust reshaped by volcanism.', detail: 'Venus has no plate tectonics like Earth’s. Its surface appears to have been resurfaced by vast volcanic episodes and is studded with coronae and lava plains.' },
      { id: 'venus-core', name: 'Core', radius: 0.42, color: '#e8b15a', emissive: '#9a3412', emissiveIntensity: 0.2, explode: [0, -0.7, 0], summary: 'An iron-rich core without a global magnetic field.', detail: 'Venus spins so slowly that it does not sustain an Earth-like dynamo, even though a metal core is likely still there.' },
    ],
  },
  {
    id: 'earth',
    name: 'Earth',
    summary: 'A layered rocky planet with liquid water and a magnetic field.',
    detail: 'From the outside Earth is oceans, continents, clouds, and a thin atmosphere. Inside, a silicate mantle convects over a liquid iron outer core and a solid inner core. Explode the layers, or open the inner core.',
    icon: 0.32,
    orbit: 3.8,
    speed: 0.32,
    spin: 0.55,
    map: 'earth',
    color: '#ffffff',
    explodeMag: 0.85,
    initialExplode: 0.58,
    layers: [
      { id: 'crust', name: 'Crust', radius: 1.02, color: '#ffffff', map: 'earth', clip: true, explode: [0, 0.95, 0], summary: 'The thin outer shell: ocean basins and continents.', detail: 'Oceanic crust is mostly basalt, about 5–10 km thick. Continental crust is thicker, often 30–70 km, and richer in granite. Both float on the mantle as tectonic plates. The breathable atmosphere is a film far thinner than this shell.' },
      { id: 'mantle', name: 'Mantle', radius: 0.86, color: '#d4652e', emissive: '#7c2d12', emissiveIntensity: 0.12, clip: true, explode: [0, 0.32, 0], summary: 'Hot silicate rock, solid but slowly flowing.', detail: 'The mantle reaches about 2,900 km down. It is not a magma ocean. Solid rock creeps over millions of years, and that convection is the engine of plate tectonics. Partial melt at the top feeds volcanoes.' },
      { id: 'outer-core', name: 'Outer core', radius: 0.52, color: '#f0a03a', emissive: '#c2410c', emissiveIntensity: 0.35, clip: true, explode: [0, -0.28, 0], summary: 'Liquid iron-nickel that generates the magnetic field.', detail: 'Between roughly 2,900 and 5,150 km depth the core is molten metal. Its motion, twisted by Earth’s rotation, is the geodynamo. The magnetic field it makes steers compasses and shields the surface from much of the solar wind.' },
      { id: 'inner-core', name: 'Inner core', radius: 0.28, color: '#fff3c4', emissive: '#fde68a', emissiveIntensity: 0.7, explode: [0, -0.95, 0], summary: 'A solid iron-nickel sphere about 1,220 km in radius.', detail: 'Pressure at the center keeps the inner core solid even though it is about as hot as the surface of the Sun, near 5,400 °C. It grows slowly as the outer core freezes onto it, releasing latent heat that helps drive the dynamo. Seismic waves show it is anisotropic: crystals aligned by the planet’s rotation.' },
    ],
  },
  {
    id: 'moon',
    name: 'Moon',
    summary: 'Earth’s companion, a differentiated rocky satellite.',
    detail: 'The Moon is airless and tidally locked. Its bright highlands are ancient crust, and the dark maria are lava plains from giant impacts. It likely formed from debris after a collision between early Earth and a Mars-sized body.',
    icon: 0.11,
    orbit: 4.45,
    speed: 0.9,
    spin: 0.2,
    map: 'moon',
    color: '#ffffff',
    explodeMag: 0.55,
    layers: [
      { id: 'moon-crust', name: 'Crust', radius: 0.85, map: 'moon', color: '#ffffff', clip: true, explode: [0, 0.55, 0], summary: 'Anorthosite highlands over basaltic maria.', detail: 'The crust is thicker on the far side. Maria — the dark “seas” — are later lava flows that pooled in impact basins on the near side.' },
      { id: 'moon-core', name: 'Core', radius: 0.28, color: '#d6d3d1', explode: [0, -0.5, 0], summary: 'A small iron core.', detail: 'The Moon’s core is only a few hundred kilometers across. A weak remnant magnetism in some rocks is the trace of an early field that has since died.' },
    ],
  },
  {
    id: 'mars',
    name: 'Mars',
    summary: 'A cold desert world with the largest volcano in the solar system.',
    detail: 'Mars is about half Earth’s diameter. Olympus Mons and Valles Marineris record a volcanic and tectonic past. Today the air is thin carbon dioxide, and liquid water is not stable on the surface.',
    icon: 0.22,
    orbit: 5.2,
    speed: 0.26,
    spin: 0.5,
    map: 'mars',
    color: '#ffffff',
    explodeMag: 0.8,
    initialExplode: 0.5,
    layers: [
      { id: 'mars-crust', name: 'Crust', radius: 0.95, map: 'mars', color: '#ffffff', clip: true, explode: [0, 0.7, 0], summary: 'A thick basaltic crust under red dust.', detail: 'Iron oxide in the dust gives Mars its color. The crust is rigid enough to support Olympus Mons, which would sink through a thinner, hotter plate like Earth’s.' },
      { id: 'mars-mantle', name: 'Mantle', radius: 0.72, color: '#c2410c', clip: true, explode: [0, 0.1, 0], summary: 'Silicate mantle, mostly quiet today.', detail: 'Mars cooled faster than Earth because it is smaller. Mantle convection is feeble now, which is why it has no global plate tectonics and only a patchy magnetic field frozen into old crust.' },
      { id: 'mars-core', name: 'Core', radius: 0.4, color: '#f59e0b', emissive: '#b45309', emissiveIntensity: 0.25, explode: [0, -0.65, 0], summary: 'An iron core, at least partly liquid.', detail: 'InSight’s seismic data point to a large, lighter-than-expected core, probably molten and alloyed with sulfur and other light elements. It does not power a global dynamo today.' },
    ],
  },
  {
    id: 'jupiter',
    name: 'Jupiter',
    summary: 'The dominant gas giant, more massive than the other planets combined.',
    detail: 'Jupiter is mostly hydrogen and helium. The visible bands and the Great Red Spot are weather in the outer atmosphere. Deeper, hydrogen becomes a liquid metal around a dense core.',
    icon: 0.7,
    orbit: 7.35,
    speed: 0.16,
    spin: 0.9,
    map: 'jupiter',
    color: '#ffffff',
    explodeMag: 1.05,
    initialExplode: 0.5,
    layers: [
      { id: 'jupiter-clouds', name: 'Cloud deck', radius: 1.05, map: 'jupiter', color: '#ffffff', explode: [0, 0.85, 0], summary: 'Ammonia clouds, belts, and the Great Red Spot.', detail: 'The stripes are alternating jet streams. The Great Red Spot is a storm wider than Earth that has been observed for centuries. These clouds are only the skin of the planet.' },
      { id: 'jupiter-metal', name: 'Metallic hydrogen', radius: 0.72, color: '#d6e2f0', emissive: '#64748b', emissiveIntensity: 0.15, explode: [0, 0.05, 0], summary: 'Hydrogen squeezed until it conducts like a metal.', detail: 'Under megabar pressures, hydrogen becomes a liquid metal. Electrical currents in that layer generate Jupiter’s enormous magnetic field.' },
      { id: 'jupiter-core', name: 'Core', radius: 0.32, color: '#f2d3a2', explode: [0, -0.8, 0], summary: 'A dense mixture of rock, ice, and metal.', detail: 'Jupiter’s core is diluted rather than a clean ball of rock. Formation models still argue about how much solid material sits at the center, but a heavy element enrichment is required to match gravity data from Juno.' },
    ],
  },
  {
    id: 'saturn',
    name: 'Saturn',
    summary: 'A gas giant wrapped in the solar system’s brightest rings.',
    detail: 'Saturn is less dense than water and banded more softly than Jupiter. The rings are a thin disk of ice and rock, only tens of meters thick in places and hundreds of thousands of kilometers across. Open the planet to separate clouds, metallic hydrogen, the core, and the rings.',
    icon: 0.58,
    orbit: 9.55,
    speed: 0.12,
    spin: 0.8,
    map: 'saturn',
    color: '#fff8ea',
    explodeMag: 1.15,
    ring: true,
    initialExplode: 0.55,
    layers: [
      { id: 'saturn-clouds', name: 'Cloud deck', radius: 1.0, map: 'saturn', color: '#ffffff', explode: [0, 0.7, 0], summary: 'Pale ammonia clouds and faint belts.', detail: 'Saturn’s clouds look smoother than Jupiter’s because a high-altitude haze mutes the contrast. Winds here are among the fastest in the solar system.' },
      { id: 'saturn-rings', name: 'Ring system', kind: 'ring', inner: 1.25, outer: 2.15, explode: [0, -0.15, 0.9], summary: 'Ice and rock in a disk only meters to a kilometer thick.', detail: 'The rings are countless particles, mostly water ice, each on its own orbit. Gaps such as the Cassini Division are cleared by moons and orbital resonances. They may be much younger than Saturn itself.' },
      { id: 'saturn-metal', name: 'Metallic hydrogen', radius: 0.68, color: '#efe6d4', explode: [0, -0.15, 0], summary: 'A conducting hydrogen mantle.', detail: 'As on Jupiter, extreme pressure turns hydrogen metallic. The layer is smaller because Saturn is less massive, and it still helps drive a magnetic field.' },
      { id: 'saturn-core', name: 'Core', radius: 0.3, color: '#e7c8a0', explode: [0, -0.85, 0], summary: 'Rock and ice beneath the hydrogen envelope.', detail: 'A dense core of roughly 10–20 Earth masses anchors the planet. The exact boundary is fuzzy: heavy elements are mixed upward into the envelope.' },
    ],
  },
  {
    id: 'uranus',
    name: 'Uranus',
    summary: 'An ice giant tipped on its side.',
    detail: 'Uranus rolls around the Sun with its axis almost in the plane of its orbit, so seasons last decades. A hydrogen atmosphere hides a mantle of water, ammonia, and methane ices around a rocky core.',
    icon: 0.38,
    orbit: 11.45,
    speed: 0.08,
    spin: 0.45,
    map: 'uranus',
    color: '#ffffff',
    explodeMag: 0.9,
    layers: [
      { id: 'uranus-atm', name: 'Atmosphere', radius: 1.0, map: 'uranus', color: '#ffffff', explode: [0, 0.6, 0], summary: 'Hydrogen, helium, and methane that tints the planet blue-green.', detail: 'Methane absorbs red light, which is why Uranus looks cyan. The extreme tilt means one pole can face the Sun for half a Uranian year.' },
      { id: 'uranus-ice', name: 'Ice mantle', radius: 0.7, color: '#99f6e4', explode: [0, 0, 0], summary: 'A hot, dense mix of water, ammonia, and methane.', detail: '“Ice” here means volatile compounds, not a frozen shell. Under pressure they form a supercritical fluid that may be electrically conductive.' },
      { id: 'uranus-core', name: 'Core', radius: 0.32, color: '#d6d3d1', explode: [0, -0.6, 0], summary: 'A rocky, metal-bearing core.', detail: 'The core is a few Earth masses. Uranus radiates very little internal heat compared with Neptune, a difference formation models still try to explain.' },
    ],
  },
  {
    id: 'neptune',
    name: 'Neptune',
    summary: 'The outermost planet, an ice giant with furious winds.',
    detail: 'Neptune is slightly smaller than Uranus but denser, and it radiates more internal heat. Voyager 2 saw a dark storm and the fastest winds measured on any planet.',
    icon: 0.36,
    orbit: 13.15,
    speed: 0.06,
    spin: 0.5,
    map: 'neptune',
    color: '#ffffff',
    explodeMag: 0.95,
    layers: [
      { id: 'neptune-atm', name: 'Atmosphere', radius: 1.0, map: 'neptune', color: '#ffffff', explode: [0, 0.6, 0], summary: 'A deep blue hydrogen atmosphere stained by methane.', detail: 'A higher-altitude haze is thinner than Uranus’s, so Neptune’s methane blue looks richer. The Great Dark Spot was a storm system seen by Voyager 2.' },
      { id: 'neptune-ice', name: 'Ice mantle', radius: 0.68, color: '#67e8f9', explode: [0, 0, 0], summary: 'Superionic or fluid ices under the atmosphere.', detail: 'Models put a thick mantle of water, ammonia, and methane between the clouds and the core. It may conduct electricity and help generate the offset magnetic field.' },
      { id: 'neptune-core', name: 'Core', radius: 0.3, color: '#e7e5e4', explode: [0, -0.6, 0], summary: 'Rock and metal at the center.', detail: 'Neptune’s core is similar in scale to Uranus’s. Internal heat leaking through the mantle helps drive the extreme weather above.' },
    ],
  },
];

function ringMesh(inner, outer, shell) {
  const geometry = new THREE.RingGeometry(inner, outer, 96);
  geometry.rotateX(-Math.PI / 2.15);
  const material = new THREE.MeshBasicMaterial({
    map: getTexture('rings'),
    color: '#fff4dd',
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData.shell = shell;
  mesh.userData.passive = shell;
  if (shell) mesh.raycast = () => {};
  return mesh;
}

function makeBody(def) {
  return {
    id: def.id,
    name: def.name,
    summary: def.summary,
    detail: def.detail,
    stage: true,
    kinematic: true,
    spinSpeed: def.spin || 0,
    initialExplode: def.initialExplode ?? 0.48,
    explode: [def.explodeMag || 0, 0, 0],
    build(group, node) {
      const orbit = def.orbit || 0;
      node.orbit = orbit;
      node.orbitSpeed = def.speed || 0;
      node.explodeMag = def.explodeMag || 0;
      node.angle = def.id.length * 0.35;
      if (orbit > 0) group.position.set(Math.cos(node.angle) * orbit, 0, Math.sin(node.angle) * orbit);
      addMesh(group, new THREE.SphereGeometry(def.icon, 36, 24), sphereMaterial({
        color: def.color,
        map: def.map,
        emissive: def.emissive,
        emissiveIntensity: def.emissiveIntensity,
      }));
      if (def.id === 'sun') {
        const glow = glowSprite('#ffb15a', 3.4);
        glow.userData.shell = true;
        group.add(glow);
      }
      if (def.ring) group.add(ringMesh(def.icon * 1.35, def.icon * 2.15, true));
      return {
        kinematic: true,
        tick(dt, ctx, n) {
          if (n.orbit > 0 && !ctx.isFocus && !ctx.isAncestor) {
            n.angle += dt * n.orbitSpeed;
            n.rest.set(Math.cos(n.angle) * n.orbit, 0, Math.sin(n.angle) * n.orbit);
          }
          if (n.orbit > 0) {
            n.explodeVec.set(n.rest.x, 0, n.rest.z);
            if (n.explodeVec.lengthSq() > 1e-6) n.explodeVec.normalize().multiplyScalar(n.explodeMag);
          }
        },
      };
    },
    children: def.layers.map((layer) => ({
      id: layer.id,
      name: layer.name,
      summary: layer.summary,
      detail: layer.detail,
      explode: layer.explode,
      build(group) {
        if (layer.kind === 'ring') {
          group.add(ringMesh(layer.inner, layer.outer, false));
          return;
        }
        const geometry = layer.clip
          ? new THREE.SphereGeometry(layer.radius, 48, 32, Math.PI, Math.PI)
          : new THREE.SphereGeometry(layer.radius, 40, 28);
        const material = sphereMaterial({ ...layer, clip: false });
        material.side = THREE.DoubleSide;
        addMesh(group, geometry, material);
      },
    })),
  };
}

function orbitGuides() {
  return {
    id: 'orbit-guides',
    name: 'Orbits',
    decorative: true,
    build(group) {
      BODIES.filter((body) => body.orbit > 0).forEach((body) => {
        const points = [];
        for (let i = 0; i <= 144; i += 1) {
          const a = (i / 144) * Math.PI * 2;
          points.push(new THREE.Vector3(Math.cos(a) * body.orbit, 0, Math.sin(a) * body.orbit));
        }
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(points),
          new THREE.LineBasicMaterial({ color: 0xb7c6da, transparent: true, opacity: 0.32 }),
        );
        line.userData.passive = true;
        line.raycast = () => {};
        group.add(line);
      });
    },
  };
}

function asteroidBelt() {
  return {
    id: 'asteroids',
    name: 'Asteroid belt',
    decorative: true,
    summary: 'Rocky leftovers between Mars and Jupiter.',
    build(group) {
      const count = 700;
      const positions = new Float32Array(count * 3);
      for (let i = 0; i < count; i += 1) {
        const r = 6.05 + Math.random() * 0.7;
        const a = Math.random() * Math.PI * 2;
        positions[i * 3] = Math.cos(a) * r;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 0.18;
        positions[i * 3 + 2] = Math.sin(a) * r;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const points = new THREE.Points(geometry, new THREE.PointsMaterial({
        color: '#d9c7a4',
        size: 0.035,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        sizeAttenuation: true,
      }));
      points.userData.passive = true;
      points.raycast = () => {};
      group.add(points);
    },
  };
}

export function createUniverseSpec() {
  return {
    id: 'universe',
    name: 'Universe',
    category: 'Cosmos',
    environment: 'space',
    ground: null,
    stage: true,
    keepShell: true,
    initialExplode: 0.28,
    summary: 'The observable universe, with a path inward through the Milky Way to a single planet.',
    detail: 'Start at the scale of galaxies, then open the Milky Way, choose the Solar System or a star cluster, and keep going until a planet’s interior is separated into layers. The breadcrumb above is the path back out.',
    notes: [
      'Double-click the Milky Way, then the Solar System, then Earth.',
      'Earth’s layers explode from crust to inner core.',
      'Saturn’s rings are a separate part once you enter the planet.',
    ],
    specs: [
      { k: 'Observable diameter', v: '~93 billion light-years' },
      { k: 'Path', v: 'Universe › Milky Way › Solar System › Earth' },
    ],
    build(group) {
      const bubble = new THREE.Mesh(
        new THREE.SphereGeometry(18, 48, 32),
        new THREE.MeshBasicMaterial({
          color: '#9eb4d4',
          transparent: true,
          opacity: 0.045,
          side: THREE.BackSide,
          depthWrite: false,
        }),
      );
      bubble.userData.shell = true;
      bubble.userData.passive = true;
      bubble.raycast = () => {};
      group.add(bubble);
      const count = 500;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const color = new THREE.Color();
      for (let i = 0; i < count; i += 1) {
        const r = 8 + Math.random() * 9;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
        positions[i * 3 + 2] = r * Math.cos(phi);
        color.setHSL(Math.random() > 0.8 ? 0.08 : 0.62, 0.35, 0.75);
        colors[i * 3] = color.r;
        colors[i * 3 + 1] = color.g;
        colors[i * 3 + 2] = color.b;
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const points = new THREE.Points(geometry, new THREE.PointsMaterial({
        size: 0.12,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        sizeAttenuation: true,
      }));
      points.userData.shell = true;
      points.userData.passive = true;
      points.raycast = () => {};
      group.add(points);
    },
    children: [
      {
        id: 'milky-way',
        name: 'Milky Way',
        summary: 'A barred spiral galaxy of a few hundred billion stars.',
        detail: 'We live in a thin disk about 100,000 light-years across. From outside you would see spiral arms of young stars and dust wrapped around a yellowish bulge. Open the galaxy to visit the core, the Orion Nebula, the Pleiades, and the Solar System.',
        stage: true,
        initialExplode: 0.42,
        explode: [-1.4, 0.2, 0],
        specs: [
          { k: 'Span', v: '~100,000 light-years' },
          { k: 'Type', v: 'Barred spiral' },
        ],
        build(group) {
          group.position.set(-3.4, 0, 0);
          const disk = pointCloud({ count: 6500, radius: 3.3, height: 0.45 });
          disk.rotation.x = 0.62;
          disk.rotation.z = 0.28;
          group.add(disk);
          const glow = glowSprite('#ffe7c2', 2.2);
          glow.userData.shell = true;
          glow.position.y = 0.05;
          group.add(glow);
          const dust = glowSprite('#ff9eb8', 1.6);
          dust.userData.shell = true;
          dust.position.set(1.1, -0.05, 0.4);
          group.add(dust);
          group.add(hitSphere(3.15));
        },
        children: [
          makeCluster({
            id: 'galactic-core',
            name: 'Galactic core',
            color: '#ffd7a1',
            position: [0, 0, 0],
            explode: [0, 0.2, 0],
            count: 700,
            summary: 'The dense, bright center of the Milky Way.',
            detail: 'The bulge is an old population of stars packed around a supermassive black hole, Sagittarius A*. Dust hides the center from optical telescopes; infrared and radio see through.',
            stars: [
              { name: 'Sagittarius A*', summary: 'The supermassive black hole at the galactic center.', detail: 'Four million solar masses sit in a region smaller than Mercury’s orbit. Stars have been watched completing orbits around it, which is how its mass was weighed.', color: '#fff7e8', size: 0.55, explode: [0, 0.4, 0] },
              { name: 'Nuclear star cluster', summary: 'A tight swarm of stars around the black hole.', detail: 'The nuclear cluster is one of the densest stellar environments in the galaxy. Stars there move so fast that their orbits map the spacetime near the black hole.', color: '#ffe1b0', size: 0.8, explode: [0.7, 0.1, 0] },
            ],
          }),
          makeCluster({
            id: 'orion',
            name: 'Orion Nebula',
            color: '#f9a8d4',
            position: [2.5, 0.25, 1.1],
            explode: [1.3, 0.3, 0.6],
            count: 380,
            summary: 'The nearest large stellar nursery.',
            detail: 'About 1,300 light-years away, the Orion Nebula is a cloud of gas lit by newborn stars. The Trapezium, a handful of massive stars, provides most of the ultraviolet light that makes the nebula glow.',
            stars: [
              { name: 'Trapezium', summary: 'The massive stars lighting the nebula.', detail: 'These young O and B stars are carving a cavity in the molecular cloud and will die as supernovae long before the Sun does.', color: '#fff1f2', size: 0.7, explode: [0, 0.35, 0] },
              { name: 'Proplyds', summary: 'Protoplanetary disks around still-forming stars.', detail: 'Hubble resolved teardrop-shaped disks in Orion: solar systems in the middle of being built, some already being eroded by the Trapezium’s radiation.', color: '#fbcfe8', size: 0.55, explode: [0.55, -0.1, 0.2] },
            ],
          }),
          makeCluster({
            id: 'pleiades',
            name: 'Pleiades',
            color: '#bfdbfe',
            position: [-2.3, 0.35, 1.5],
            explode: [-1.2, 0.45, 0.7],
            count: 260,
            summary: 'A young open cluster, the Seven Sisters.',
            detail: 'The Pleiades are hot blue stars that formed together about 100 million years ago, still loosely bound. They are a classic naked-eye cluster and a benchmark for stellar distance.',
            stars: [
              { name: 'Alcyone', summary: 'The brightest of the Seven Sisters.', detail: 'Alcyone is a multiple star system. Its light, with the rest of the cluster, is still partly scattered by a passing dust cloud.', color: '#e0f2fe', size: 0.7, explode: [0.2, 0.3, 0] },
              { name: 'Merope', summary: 'A blue star with a reflection nebula.', detail: 'Dust near Merope reflects its light, which is why photographs show a blue haze that is not an emission nebula.', color: '#dbeafe', size: 0.55, explode: [-0.45, 0.1, 0.3] },
            ],
          }),
          {
            id: 'solar-system',
            name: 'Solar System',
            summary: 'One ordinary star, eight planets, and a belt of leftovers.',
            detail: 'The Solar System sits in a quiet stretch of the Orion Spur. The Sun dominates the mass; Jupiter dominates the planets. Open any world to separate its interior. Earth continues inward to the inner core.',
            stage: true,
            initialExplode: 0.16,
            explode: [0.4, -0.15, -1.5],
            specs: [
              { k: 'Star', v: 'Sun, G2V' },
              { k: 'Planets', v: '8, plus the Moon' },
            ],
            build(group) {
              group.position.set(0.4, -0.15, -2.5);
              const glow = glowSprite('#ffcc80', 1.5);
              glow.userData.shell = true;
              group.add(glow);
              addMesh(group, new THREE.SphereGeometry(0.22, 20, 16), sphereMaterial({
                color: '#ffe0a6', emissive: '#ff8a2a', emissiveIntensity: 0.7, map: 'sun',
              }));
              [[0.55, 0.08], [0.8, 0.12], [1.05, 0.1]].forEach(([r, s], i) => {
                addMesh(group, new THREE.SphereGeometry(s, 12, 10), sphereMaterial({
                  color: i === 2 ? '#8eb4e8' : '#d6d3d1',
                }), { position: [r, 0, 0.1 * i] });
              });
              group.add(hitSphere(1.35));
            },
            children: [orbitGuides(), asteroidBelt(), ...BODIES.map((body) => makeBody(body))],
          },
        ],
      },
      {
        id: 'andromeda',
        name: 'Andromeda',
        summary: 'The nearest large galaxy, on a collision course with ours.',
        detail: 'Andromeda (M31) is a spiral a little larger than the Milky Way, about 2.5 million light-years away. The two galaxies are falling toward each other and will merge in roughly four billion years.',
        stage: true,
        initialExplode: 0.4,
        explode: [1.6, 0.35, -0.4],
        build(group) {
          group.position.set(5.4, 0.6, -1.2);
          const disk = pointCloud({
            count: 4200,
            radius: 2.5,
            height: 0.28,
            core: '#fff6e5',
            arm: '#dbe7ff',
            dust: '#fecdd3',
            twist: 3.1,
          });
          disk.rotation.x = 1.05;
          disk.rotation.z = -0.35;
          group.add(disk);
          const glow = glowSprite('#e8eeff', 1.8);
          glow.userData.shell = true;
          group.add(glow);
          group.add(hitSphere(2.4));
        },
        children: [
          {
            id: 'andromeda-core',
            name: 'Andromeda core',
            summary: 'A double nucleus around a supermassive black hole.',
            detail: 'Andromeda’s nucleus looks doubled because a disk of stars is packed into eccentric orbits around the black hole. The black hole itself is on the order of a hundred million solar masses.',
            explode: [0, 0.4, 0],
            build(group) {
              const glow = glowSprite('#fff3d6', 1.4);
              glow.userData.shell = false;
              glow.userData.passive = false;
              glow.raycast = undefined;
              group.add(glow);
              addMesh(group, new THREE.SphereGeometry(0.35, 20, 16), sphereMaterial({ color: '#fff1d0', emissive: '#fbbf24', emissiveIntensity: 0.4 }));
            },
          },
          {
            id: 'andromeda-disk',
            name: 'Star-forming disk',
            summary: 'Spiral arms still making stars.',
            detail: 'Andromeda’s disk holds the same mix we live in: gas, dust, open clusters, and a halo of older stars. Several of its globular clusters are visible in amateur telescopes.',
            explode: [0.8, 0, 0.2],
            build(group) {
              group.add(pointCloud({ count: 900, radius: 1.4, height: 0.12, arms: 2 }));
            },
          },
          {
            id: 'm32',
            name: 'M32',
            summary: 'A compact elliptical satellite galaxy.',
            detail: 'M32 is a dwarf elliptical glued to Andromeda’s disk in photographs. It is the remnant of a small galaxy that Andromeda has already mostly consumed.',
            explode: [-0.7, -0.2, 0.4],
            build(group) {
              addMesh(group, new THREE.SphereGeometry(0.28, 18, 14), sphereMaterial({ color: '#fde68a', emissive: '#f59e0b', emissiveIntensity: 0.2 }));
            },
          },
        ],
      },
    ],
  };
}
