import * as THREE from 'three';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class CameraRig {
  constructor(camera) {
    this.camera = camera;
    this.target = new THREE.Vector3(0, 0.1, 0);
    this.desiredTarget = new THREE.Vector3(0, 0.1, 0);
    this.theta = 0.62;
    this.phi = 1.05;
    this.radius = 6;
    this.desiredTheta = 0.62;
    this.desiredPhi = 1.05;
    this.desiredRadius = 6;
    this.minRadius = 0.35;
    this.maxRadius = 90;
    this.idle = 0;
    this.allowIdle = true;
    this.composition = 0.2;
    this._right = new THREE.Vector3();
  }

  orbit(dTheta, dPhi) {
    this.desiredTheta += dTheta;
    this.desiredPhi = clamp(this.desiredPhi + dPhi, 0.12, Math.PI - 0.12);
    this.idle = 0;
  }

  zoom(multiplier) {
    this.desiredRadius = clamp(this.desiredRadius * multiplier, this.minRadius, this.maxRadius);
    this.idle = 0;
  }

  nudgeZoom(delta) {
    this.zoom(delta > 0 ? 1.08 : 0.92);
  }

  frame(center, radius, view) {
    if (center) this.desiredTarget.copy(center);
    if (Number.isFinite(radius)) {
      this.desiredRadius = clamp(radius, this.minRadius, this.maxRadius);
    }
    if (view?.theta != null) this.desiredTheta = view.theta;
    if (view?.phi != null) this.desiredPhi = view.phi;
    this.idle = 0;
  }

  resetAngles() {
    this.desiredTheta = 0.62;
    this.desiredPhi = 1.05;
  }

  update(dt) {
    this.idle += dt;
    if (this.allowIdle && this.idle > 5.5) {
      this.desiredTheta += dt * 0.07;
    }
    const k = 1 - Math.exp(-dt * 5.5);
    this.theta += (this.desiredTheta - this.theta) * k;
    this.phi += (this.desiredPhi - this.phi) * k;
    this.radius += (this.desiredRadius - this.radius) * k;
    this.target.lerp(this.desiredTarget, k);
    const sinPhi = Math.sin(this.phi);
    this.camera.position.set(
      this.target.x + this.radius * sinPhi * Math.sin(this.theta),
      this.target.y + this.radius * Math.cos(this.phi),
      this.target.z + this.radius * sinPhi * Math.cos(this.theta),
    );
    this.camera.lookAt(this.target);
    if (this.composition) {
      this.camera.updateMatrix();
      this._right.setFromMatrixColumn(this.camera.matrix, 0);
      this.camera.position.addScaledVector(this._right, this.radius * this.composition);
      this.camera.lookAt(this.target);
    }
  }
}
