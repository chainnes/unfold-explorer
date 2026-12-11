import * as THREE from 'three';
import { physicalMaterial, standardMaterial } from '../engine/materials.js';

export function addMesh(group, geometry, material, opts = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  if (opts.position) mesh.position.set(opts.position[0], opts.position[1], opts.position[2]);
  if (opts.rotation) mesh.rotation.set(opts.rotation[0], opts.rotation[1], opts.rotation[2]);
  if (opts.scale) mesh.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
  mesh.userData.shell = opts.shell !== false && !opts.passive;
  mesh.userData.passive = !!opts.passive;
  if (opts.passive) mesh.raycast = () => {};
  if (opts.spin) mesh.userData.spinSpeed = opts.spin;
  group.add(mesh);
  return mesh;
}

export function carbon() {
  return physicalMaterial({
    map: 'carbon',
    color: '#e6ebf2',
    metalness: 0.62,
    roughness: 0.38,
    clearcoat: 0.55,
    clearcoatRoughness: 0.35,
  });
}

export function metal(color, extra = {}) {
  return physicalMaterial({
    color,
    metalness: 0.86,
    roughness: 0.28,
    clearcoat: 0.2,
    ...extra,
  });
}

export function paint(color, extra = {}) {
  return standardMaterial({ color, roughness: 0.5, metalness: 0.08, ...extra });
}

export function tube(points, radius, material, opts = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const geometry = new THREE.TubeGeometry(curve, opts.segments || 48, radius, opts.radial || 10, false);
  return geometry;
}

export { standardMaterial, physicalMaterial };
