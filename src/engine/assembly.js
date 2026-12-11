import * as THREE from 'three';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function paintNode(node, color, intensity) {
  node.group.traverse((obj) => {
    if (!obj.isMesh || !obj.material || !obj.material.emissive) return;
    if (obj.userData.node && obj.userData.node !== node) return;
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    materials.forEach((mat) => {
      if (!mat.emissive) return;
      if (!mat.userData.baseEmissive) {
        mat.userData.baseEmissive = mat.emissive.clone();
        mat.userData.baseIntensity = mat.emissiveIntensity || 0;
      }
      if (color) {
        mat.emissive.set(color);
        mat.emissiveIntensity = Math.max(mat.userData.baseIntensity, intensity);
      } else {
        mat.emissive.copy(mat.userData.baseEmissive);
        mat.emissiveIntensity = mat.userData.baseIntensity;
      }
    });
  });
}

export class Assembly {
  constructor(spec) {
    this.spec = spec;
    this.root = new THREE.Group();
    this.root.name = spec.name || spec.id || 'assembly';
    this.nodes = [];
    this.byId = new Map();
    this.node = this._build(spec, null);
    this.root.add(this.node.group);
    this.focus = this.node;
    this.selected = null;
    this.hovered = null;
    this.explode = spec.initialExplode ?? 0.18;
    this.explodeTarget = this.explode;
    this._edges = [];
    this._applyVisibility();
    this._place(true);
  }

  _build(spec, parent) {
    const group = new THREE.Group();
    group.name = spec.id || spec.name || 'part';
    const node = {
      spec,
      group,
      parent,
      children: [],
      rest: new THREE.Vector3(),
      explodeVec: new THREE.Vector3(...(spec.explode || [0, 0, 0])),
      shells: [],
      spinners: [],
      kinematic: !!spec.kinematic,
      decorative: !!spec.decorative,
    };
    if (typeof spec.build === 'function') {
      const built = spec.build(group, node) || {};
      if (built.tick) node.tick = built.tick;
      if (built.kinematic) node.kinematic = true;
    }
    group.traverse((obj) => {
      if (obj === group) return;
      if (obj.userData.node && obj.userData.node !== node) return;
      if (obj.userData.spinSpeed) node.spinners.push(obj);
      if (obj.isMesh || obj.isPoints || obj.isSprite || obj.isLine) {
        obj.userData.node = node;
        if (obj.userData.shell) node.shells.push(obj);
      }
    });
    node.rest.copy(group.position);
    group.userData.node = node;
    this.nodes.push(node);
    if (spec.id) this.byId.set(spec.id, node);
    for (const childSpec of spec.children || []) {
      const child = this._build(childSpec, node);
      node.children.push(child);
      group.add(child.group);
    }
    return node;
  }

  path() {
    const list = [];
    let cursor = this.focus;
    while (cursor) {
      list.unshift(cursor);
      cursor = cursor.parent;
    }
    return list;
  }

  contentChildren(node = this.focus) {
    return node.children.filter((child) => !child.decorative);
  }

  _shellVisible(node, pathSet) {
    const isAncestor = pathSet.has(node) && node !== this.focus;
    if (isAncestor) return false;
    if (node === this.focus) {
      if (node.spec.keepShell) return true;
      if (this.contentChildren(node).length > 0) return false;
      return true;
    }
    return true;
  }

  _groupVisible(node, pathSet) {
    if (node === this.focus) return true;
    if (!node.parent) return true;
    if (pathSet.has(node)) return true;
    let cursor = node;
    while (cursor.parent) {
      const parent = cursor.parent;
      if (parent === this.focus) return true;
      if (pathSet.has(parent)) {
        const path = this.path();
        const next = path[path.indexOf(parent) + 1];
        return cursor === next || this._isUnder(node, next);
      }
      if ((parent.spec.stage || this.contentChildren(parent).length > 0) && parent !== this.focus) {
        if (parent.spec.stage || parent.spec.diveHidesChildren !== false) {
          if (parent !== this.focus && !pathSet.has(parent)) return false;
        }
      }
      if (parent.spec.stage && !pathSet.has(parent) && parent !== this.focus) return false;
      cursor = parent;
    }
    return false;
  }

  _isUnder(node, ancestor) {
    let cursor = node;
    while (cursor) {
      if (cursor === ancestor) return true;
      cursor = cursor.parent;
    }
    return false;
  }

  _applyVisibility() {
    const pathSet = new Set(this.path());
    for (const node of this.nodes) {
      node.group.visible = this._groupVisible(node, pathSet);
    }
    for (const node of this.nodes) {
      if (!node.group.visible) continue;
      const showShell = this._shellVisible(node, pathSet);
      node.shells.forEach((mesh) => {
        mesh.visible = showShell;
      });
      if (node !== this.focus && node.spec.stage && !pathSet.has(node)) {
        node.children.forEach((child) => {
          child.group.visible = false;
        });
      }
      if (node !== this.focus && this.contentChildren(node).length && !node.spec.stage && !pathSet.has(node)) {
        node.children.forEach((child) => {
          child.group.visible = false;
        });
      }
    }
    if (this.focus.spec.stage || this.contentChildren(this.focus).length) {
      const hideShell = !this.focus.spec.keepShell;
      if (hideShell) this.focus.shells.forEach((mesh) => { mesh.visible = false; });
      this.focus.children.forEach((child) => { child.group.visible = true; });
    }
  }

  _place(snap) {
    const factorChildren = new Set(this.focus.children);
    for (const node of this.nodes) {
      const factor = factorChildren.has(node) && !node.decorative ? this.explode : 0;
      const target = node.rest.clone().addScaledVector(node.explodeVec, factor);
      if (snap || node.kinematic || node.decorative) node.group.position.copy(target);
      else node.group.position.lerp(target, 0.35);
    }
  }

  setFocus(node) {
    if (!node) return;
    this._paintClear();
    this.selected = null;
    this.hovered = null;
    this.focus = node;
    this.explodeTarget = node.spec.initialExplode ?? 0.2;
    this.explode = Math.min(this.explode, this.explodeTarget);
    this._applyVisibility();
    this._place(true);
  }

  focusPath(ids) {
    let node = this.node;
    ids.forEach((id) => {
      const next = node.children.find((child) => child.spec.id === id);
      if (next) node = next;
    });
    this.setFocus(node);
    return node;
  }

  back() {
    if (!this.focus.parent) return false;
    this.setFocus(this.focus.parent);
    return true;
  }

  select(node) {
    if (this.selected && this.selected !== node) paintNode(this.selected, null, 0);
    this._clearEdges();
    this.selected = node || null;
    if (this.hovered && this.hovered !== node) paintNode(this.hovered, null, 0);
    if (node) {
      paintNode(node, '#9be7ff', 0.45);
      this._addEdges(node);
    }
  }

  hover(node) {
    if (node === this.hovered) return;
    if (this.hovered && this.hovered !== this.selected) paintNode(this.hovered, null, 0);
    this.hovered = node || null;
    if (node && node !== this.selected) paintNode(node, '#d7fbff', 0.28);
  }

  _paintClear() {
    if (this.selected) paintNode(this.selected, null, 0);
    if (this.hovered) paintNode(this.hovered, null, 0);
    this._clearEdges();
  }

  _clearEdges() {
    this._edges.forEach((line) => {
      line.parent?.remove(line);
      line.geometry?.dispose();
      line.material?.dispose();
    });
    this._edges = [];
  }

  _addEdges(node) {
    const meshes = [];
    node.group.traverse((obj) => {
      if (!obj.isMesh || obj.userData.passive) return;
      if (obj.userData.node && obj.userData.node !== node) return;
      if (!obj.visible) return;
      meshes.push(obj);
    });
    meshes.slice(0, 10).forEach((mesh) => {
      let geometry;
      try {
        geometry = new THREE.EdgesGeometry(mesh.geometry, 28);
      } catch {
        return;
      }
      if (!geometry.getAttribute('position')?.count) {
        geometry.dispose();
        return;
      }
      const line = new THREE.LineSegments(
        geometry,
        new THREE.LineBasicMaterial({ color: 0xb7f3ff, transparent: true, opacity: 0.8 }),
      );
      line.userData.passive = true;
      line.raycast = () => {};
      mesh.add(line);
      this._edges.push(line);
    });
  }

  setExplode(value) {
    this.explodeTarget = clamp(value, 0, 1);
  }

  toggleExplode() {
    this.explodeTarget = this.explodeTarget < 0.5 ? 1 : 0;
  }

  update(dt) {
    this.explode += (this.explodeTarget - this.explode) * (1 - Math.exp(-dt * 7));
    const pathSet = new Set(this.path());
    for (const node of this.nodes) {
      if (!node.group.visible) continue;
      const isFocus = node === this.focus;
      const isAncestor = pathSet.has(node) && !isFocus;
      if (node.tick) node.tick(dt, { isFocus, isAncestor }, node);
      if (node.spec.spinSpeed && !isFocus && !isAncestor) {
        node.group.rotation.y += node.spec.spinSpeed * dt;
      }
      node.spinners.forEach((spinner) => {
        spinner.rotation.y += spinner.userData.spinSpeed * dt;
      });
    }
    const active = new Set(this.focus.children);
    for (const node of this.nodes) {
      const factor = active.has(node) && !node.decorative ? this.explode : 0;
      const target = node.rest.clone().addScaledVector(node.explodeVec, factor);
      if (node.kinematic || node.decorative) node.group.position.copy(target);
      else node.group.position.lerp(target, 1 - Math.exp(-dt * 9));
    }
  }

  bounds() {
    this.root.updateWorldMatrix(true, true);
    const box = new THREE.Box3();
    let any = false;
    const visit = (object) => {
      if (!object.visible) return;
      const isDrawn = object.isMesh || object.isSprite || object.isPoints || object.isLine;
      if (isDrawn && object.geometry) {
        const opacity = object.material && 'opacity' in object.material ? object.material.opacity : 1;
        if (opacity === 0) {
          object.children.forEach(visit);
          return;
        }
        const next = new THREE.Box3().setFromObject(object);
        if (!next.isEmpty()) {
          box.union(next);
          any = true;
        }
      }
      object.children.forEach(visit);
    };
    this.contentChildren().forEach((child) => visit(child.group));
    if (!any) this.focus.shells.forEach((mesh) => { if (mesh.visible) visit(mesh); });
    if (!any || box.isEmpty()) {
      box.setFromCenterAndSize(new THREE.Vector3(), new THREE.Vector3(2, 2, 2));
    }
    return box;
  }

  addChild(parent, spec) {
    const child = this._build(spec, parent);
    parent.children.push(child);
    parent.group.add(child.group);
    this._applyVisibility();
    this._place(true);
    return child;
  }

  dispose() {
    this._clearEdges();
    this.root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (!obj.material) return;
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      materials.forEach((mat) => {
        ['map', 'alphaMap', 'emissiveMap', 'normalMap'].forEach((key) => {
          const tex = mat[key];
          if (tex && !tex.userData?.shared) tex.dispose();
        });
        mat.dispose();
      });
    });
  }
}
