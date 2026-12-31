import { createDroneSpec } from './drone.js';
import { createHeartSpec } from './heart.js';
import { createUniverseSpec } from './universe.js';

export const SCENES = {
  drone: {
    id: 'drone',
    label: 'Drone',
    create: createDroneSpec,
  },
  universe: {
    id: 'universe',
    label: 'Cosmos',
    create: createUniverseSpec,
  },
  heart: {
    id: 'heart',
    label: 'Heart',
    create: createHeartSpec,
  },
};

const ROUTES = [
  { test: /^(the )?(quadcopter|drone|uav)$/i, scene: 'drone', path: [] },
  { test: /^(the )?(human heart|heart|anatomy)$/i, scene: 'heart', path: [] },
  { test: /^(the )?(universe|cosmos|observable universe)$/i, scene: 'universe', path: [] },
  { test: /^(the )?(milky way|galaxy)$/i, scene: 'universe', path: ['milky-way'] },
  { test: /^(the )?(orion nebula|orion)$/i, scene: 'universe', path: ['milky-way', 'orion'] },
  { test: /^(the )?pleiades$/i, scene: 'universe', path: ['milky-way', 'pleiades'] },
  { test: /^(the )?solar system$/i, scene: 'universe', path: ['milky-way', 'solar-system'] },
  { test: /^(the )?sun$/i, scene: 'universe', path: ['milky-way', 'solar-system', 'sun'] },
  { test: /^(the )?(earth'?s core|inner core)$/i, scene: 'universe', path: ['milky-way', 'solar-system', 'earth', 'inner-core'] },
  { test: /^(the )?(planet )?earth$/i, scene: 'universe', path: ['milky-way', 'solar-system', 'earth'] },
  { test: /^(the )?mars$/i, scene: 'universe', path: ['milky-way', 'solar-system', 'mars'] },
  { test: /^(the )?jupiter$/i, scene: 'universe', path: ['milky-way', 'solar-system', 'jupiter'] },
  { test: /^(the )?saturn$/i, scene: 'universe', path: ['milky-way', 'solar-system', 'saturn'] },
  { test: /^(the )?venus$/i, scene: 'universe', path: ['milky-way', 'solar-system', 'venus'] },
  { test: /^(the )?mercury$/i, scene: 'universe', path: ['milky-way', 'solar-system', 'mercury'] },
  { test: /^(the )?neptune$/i, scene: 'universe', path: ['milky-way', 'solar-system', 'neptune'] },
  { test: /^(the )?uranus$/i, scene: 'universe', path: ['milky-way', 'solar-system', 'uranus'] },
  { test: /^(the )?moon$/i, scene: 'universe', path: ['milky-way', 'solar-system', 'moon'] },
];

export function routeQuery(query) {
  const q = String(query || '').trim().replace(/[?.!]+$/g, '');
  if (!q) return null;
  for (const route of ROUTES) {
    if (route.test.test(q)) return { scene: route.scene, path: route.path };
  }
  return null;
}
