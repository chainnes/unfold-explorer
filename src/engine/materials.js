import * as THREE from 'three';

const cache = new Map();

function canvas(width, height, draw) {
  const el = document.createElement('canvas');
  el.width = width;
  el.height = height;
  const ctx = el.getContext('2d');
  draw(ctx, width, height);
  return el;
}

function textureFrom(el, { wrap = false, anisotropy = 8 } = {}) {
  const texture = new THREE.CanvasTexture(el);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  if (wrap) {
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
  }
  texture.userData.shared = true;
  return texture;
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

const painters = {
  carbon() {
    const el = canvas(256, 256, (ctx) => {
      ctx.fillStyle = '#3a4458';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#6d7c96';
      ctx.lineWidth = 2;
      for (let i = -256; i < 512; i += 8) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 256, 256);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(i, 256);
        ctx.lineTo(i + 256, 0);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(180, 200, 220, 0.18)';
      ctx.lineWidth = 1;
      for (let i = -256; i < 512; i += 8) {
        ctx.beginPath();
        ctx.moveTo(i + 2, 0);
        ctx.lineTo(i + 258, 256);
        ctx.stroke();
      }
    });
    const tex = textureFrom(el, { wrap: true });
    tex.repeat.set(2, 2);
    return tex;
  },
  pcb() {
    return textureFrom(canvas(256, 256, (ctx) => {
      ctx.fillStyle = '#0c5a34';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#d7b25a';
      ctx.lineWidth = 2;
      ctx.strokeRect(10, 10, 236, 236);
      ctx.lineWidth = 1.4;
      const traces = [
        [20, 40, 180, 40], [180, 40, 180, 120], [40, 80, 140, 80],
        [40, 80, 40, 180], [90, 140, 220, 140], [140, 40, 140, 200],
        [30, 210, 200, 210], [200, 80, 230, 180],
      ];
      traces.forEach(([x1, y1, x2, y2]) => {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      });
      ctx.fillStyle = '#8fd0ff';
      for (let i = 0; i < 18; i += 1) ctx.fillRect(24 + i * 8, 24, 3, 6);
      for (let i = 0; i < 18; i += 1) ctx.fillRect(24 + i * 8, 226, 3, 6);
    }));
  },
  battery() {
    return textureFrom(canvas(256, 128, (ctx) => {
      ctx.fillStyle = '#1a1c22';
      ctx.fillRect(0, 0, 256, 128);
      ctx.fillStyle = '#ff7a1a';
      ctx.fillRect(0, 0, 18, 128);
      ctx.fillRect(238, 0, 18, 128);
      ctx.fillStyle = '#f2f4f8';
      ctx.font = '700 28px sans-serif';
      ctx.fillText('LiPo  4S', 48, 58);
      ctx.font = '500 16px sans-serif';
      ctx.fillStyle = '#c5ccd6';
      ctx.fillText('14.8V   1500mAh', 48, 88);
    }));
  },
  pv() {
    return textureFrom(canvas(256, 256, (ctx) => {
      ctx.fillStyle = '#10284f';
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = '#8ec6ff';
      ctx.lineWidth = 3;
      for (let y = 8; y < 256; y += 32) {
        for (let x = 8; x < 256; x += 32) {
          ctx.strokeRect(x, y, 26, 26);
          ctx.fillStyle = 'rgba(180, 220, 255, 0.18)';
          ctx.fillRect(x + 2, y + 2, 10, 22);
        }
      }
    }));
  },
  earth() {
    return textureFrom(canvas(512, 256, (ctx, w, h) => {
      const ocean = ctx.createLinearGradient(0, 0, 0, h);
      ocean.addColorStop(0, '#d8e6f2');
      ocean.addColorStop(0.18, '#1d5a92');
      ocean.addColorStop(0.5, '#17467a');
      ocean.addColorStop(0.82, '#1d5a92');
      ocean.addColorStop(1, '#eef3f7');
      ctx.fillStyle = ocean;
      ctx.fillRect(0, 0, w, h);
      const land = [
        [70, 78, 34, 48], [108, 150, 22, 42], [96, 118, 16, 20],
        [248, 118, 36, 48], [236, 78, 28, 22],
        [310, 78, 70, 36], [360, 118, 40, 28],
        [430, 168, 28, 16], [200, 150, 18, 14],
      ];
      land.forEach(([x, y, rx, ry], i) => {
        ctx.fillStyle = i % 3 === 0 ? '#2f7a45' : i % 3 === 1 ? '#3e8f52' : '#c2a15a';
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, 0.2, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(0, 0, w, 22);
      ctx.fillRect(0, h - 22, w, 22);
    }));
  },
  mars() {
    return textureFrom(canvas(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#b55238';
      ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(9);
      for (let i = 0; i < 40; i += 1) {
        ctx.fillStyle = rng() > 0.5 ? '#8d3b2c' : '#d47858';
        ctx.beginPath();
        ctx.ellipse(rng() * w, rng() * h, 8 + rng() * 28, 6 + rng() * 14, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f4f7fb';
      ctx.fillRect(0, 0, w, 10);
    }));
  },
  jupiter() {
    return textureFrom(canvas(256, 128, (ctx, w, h) => {
      const bands = ['#e6d2b2', '#c9a27a', '#efe6d6', '#b8876a', '#f3eee4', '#d7b48a', '#a87858', '#eadcc4'];
      bands.forEach((color, i) => {
        ctx.fillStyle = color;
        ctx.fillRect(0, (h / bands.length) * i, w, h / bands.length + 1);
      });
      ctx.fillStyle = '#c45a4a';
      ctx.beginPath();
      ctx.ellipse(170, 78, 28, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }), { wrap: true });
  },
  saturn() {
    return textureFrom(canvas(256, 128, (ctx, w, h) => {
      const bands = ['#f3e6c8', '#e4d2a4', '#f7f1e2', '#d9c49a', '#fbf6ea', '#e7d7b0'];
      bands.forEach((color, i) => {
        ctx.fillStyle = color;
        ctx.fillRect(0, (h / bands.length) * i, w, h / bands.length + 1);
      });
    }));
  },
  venus() {
    return textureFrom(canvas(256, 128, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#f0e2b8');
      g.addColorStop(1, '#c9a36a');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      for (let i = 0; i < 8; i += 1) ctx.fillRect(0, 10 + i * 14, w, 4);
    }));
  },
  mercury() {
    return textureFrom(canvas(128, 64, (ctx, w, h) => {
      ctx.fillStyle = '#b7aea4';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#8d8680';
      for (let i = 0; i < 18; i += 1) {
        ctx.beginPath();
        ctx.arc((i * 37) % w, (i * 19) % h, 3 + (i % 4), 0, Math.PI * 2);
        ctx.fill();
      }
    }));
  },
  uranus() {
    return textureFrom(canvas(128, 64, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#d9fffb');
      g.addColorStop(1, '#7fd0d4');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }));
  },
  neptune() {
    return textureFrom(canvas(128, 64, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#6d8ef0');
      g.addColorStop(1, '#243e86');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(0, 28, w, 6);
    }));
  },
  moon() {
    return textureFrom(canvas(128, 64, (ctx, w, h) => {
      ctx.fillStyle = '#c8c6c2';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#9a9894';
      for (let i = 0; i < 16; i += 1) {
        ctx.beginPath();
        ctx.arc((i * 29) % w, (i * 17) % h, 2 + (i % 5), 0, Math.PI * 2);
        ctx.fill();
      }
    }));
  },
  sun() {
    return textureFrom(canvas(256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#ffcf6b';
      ctx.fillRect(0, 0, w, h);
      const rng = mulberry32(3);
      for (let i = 0; i < 50; i += 1) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255, 90, 20, 0.45)' : 'rgba(255, 250, 220, 0.5)';
        ctx.beginPath();
        ctx.ellipse(rng() * w, rng() * h, 10 + rng() * 40, 6 + rng() * 16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }));
  },
  rings() {
    const el = canvas(8, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      for (let y = 0; y < h; y += 1) {
        const band = Math.sin(y * 0.45) * 0.5 + 0.5;
        const gap = y % 17 < 2 || y % 29 < 1;
        const alpha = gap ? 0.05 : 0.35 + band * 0.6;
        ctx.fillStyle = `rgba(230, 214, 180, ${alpha})`;
        ctx.fillRect(0, y, w, 1);
      }
    });
    const texture = textureFrom(el);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  },
  soft() {
    return textureFrom(canvas(128, 128, (ctx) => {
      const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,0.95)');
      g.addColorStop(0.3, 'rgba(255,255,255,0.35)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
    }));
  },
};

export function getTexture(key) {
  if (!key) return null;
  if (cache.has(key)) return cache.get(key);
  const painter = painters[key];
  if (!painter) return null;
  const texture = painter();
  cache.set(key, texture);
  return texture;
}

export function glowSprite(color, size) {
  const material = new THREE.SpriteMaterial({
    map: getTexture('soft'),
    color,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(size, size, 1);
  sprite.userData.passive = true;
  sprite.raycast = () => {};
  return sprite;
}

export function standardMaterial(opts = {}) {
  const { map, ...rest } = opts;
  return new THREE.MeshStandardMaterial({
    roughness: 0.48,
    metalness: 0.18,
    map: map ? getTexture(map) : null,
    ...rest,
  });
}

export function physicalMaterial(opts = {}) {
  const { map, ...rest } = opts;
  return new THREE.MeshPhysicalMaterial({
    roughness: 0.4,
    metalness: 0.25,
    map: map ? getTexture(map) : null,
    ...rest,
  });
}
