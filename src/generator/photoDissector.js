import * as THREE from 'three';

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read that image'));
    };
    image.src = url;
  });
}

function makeCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function textureFrom(canvas) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  return texture;
}

function planeMaterial(texture) {
  return new THREE.MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.92,
    color: new THREE.Color('#141414'),
    roughness: 1,
    metalness: 0,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function analyze(image) {
  const maxEdge = 760;
  const scale = Math.min(1, maxEdge / Math.max(image.width, image.height));
  const width = Math.max(2, Math.round(image.width * scale));
  const height = Math.max(2, Math.round(image.height * scale));
  const source = makeCanvas(width, height);
  const ctx = source.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(image, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height);
  const data = pixels.data;
  const count = width * height;
  const lum = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    lum[i] = (data[i * 4] * 0.2126 + data[i * 4 + 1] * 0.7152 + data[i * 4 + 2] * 0.0722) / 255;
  }
  const edge = new Float32Array(count);
  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      const i = y * width + x;
      const gx = lum[i + 1] - lum[i - 1];
      const gy = lum[i + width] - lum[i - width];
      edge[i] = Math.min(1, Math.hypot(gx, gy) * 2.4);
    }
  }

  const paint = (fn) => {
    const canvas = makeCanvas(width, height);
    const context = canvas.getContext('2d');
    const imageData = context.createImageData(width, height);
    const out = imageData.data;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = y * width + x;
        const cx = (x / width) - 0.5;
        const cy = (y / height) - 0.5;
        const center = Math.max(0, 1 - Math.hypot(cx, cy) * 1.35);
        fn(i, x, y, center, out);
      }
    }
    context.putImageData(imageData, 0, 0);
    return canvas;
  };

  const full = paint((i, _x, _y, _c, out) => {
    out[i * 4] = data[i * 4];
    out[i * 4 + 1] = data[i * 4 + 1];
    out[i * 4 + 2] = data[i * 4 + 2];
    out[i * 4 + 3] = 255;
  });
  const foreground = paint((i, _x, _y, center, out) => {
    const keep = lum[i] * 0.62 + center * 0.55 > 0.62;
    out[i * 4] = data[i * 4];
    out[i * 4 + 1] = data[i * 4 + 1];
    out[i * 4 + 2] = data[i * 4 + 2];
    out[i * 4 + 3] = keep ? 255 : 0;
  });
  const background = paint((i, _x, _y, center, out) => {
    const keep = lum[i] < 0.45 && center < 0.75;
    out[i * 4] = data[i * 4];
    out[i * 4 + 1] = data[i * 4 + 1];
    out[i * 4 + 2] = data[i * 4 + 2];
    out[i * 4 + 3] = keep ? 230 : 0;
  });
  const edges = paint((i, _x, _y, _c, out) => {
    const v = Math.round(edge[i] * 255);
    out[i * 4] = 190 + v * 0.25;
    out[i * 4 + 1] = 230;
    out[i * 4 + 2] = 255;
    out[i * 4 + 3] = v > 28 ? v : 0;
  });
  const palette = paint((i, _x, _y, _c, out) => {
    out[i * 4] = data[i * 4] & 0b11000000;
    out[i * 4 + 1] = data[i * 4 + 1] & 0b11000000;
    out[i * 4 + 2] = data[i * 4 + 2] & 0b11000000;
    out[i * 4 + 3] = 255;
  });

  const hotspots = [];
  const step = Math.max(8, Math.round(Math.min(width, height) / 18));
  const candidates = [];
  for (let y = step; y < height - step; y += step) {
    for (let x = step; x < width - step; x += step) {
      candidates.push({ x, y, score: edge[y * width + x] + lum[y * width + x] * 0.15 });
    }
  }
  candidates.sort((a, b) => b.score - a.score);
  candidates.forEach((candidate) => {
    if (hotspots.length >= 4) return;
    if (hotspots.some((spot) => Math.hypot(spot.x - candidate.x, spot.y - candidate.y) < step * 3)) return;
    hotspots.push(candidate);
  });

  return { width, height, full, foreground, background, edges, palette, hotspots };
}

function hotspotNode(position, index, note) {
  return {
    id: `hotspot-${index}`,
    name: `Hotspot ${index + 1}`,
    summary: note,
    detail: note,
    note,
    annotatable: true,
    explode: [0, 0.15 + index * 0.05, 0.55],
    build(group) {
      group.position.set(position[0], position[1], position[2]);
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.07, 0.012, 8, 20),
        new THREE.MeshStandardMaterial({ color: '#7ee0ff', emissive: '#083344', emissiveIntensity: 0.6, roughness: 0.3, metalness: 0.4 }),
      );
      ring.userData.shell = true;
      group.add(ring);
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.025, 12, 10),
        new THREE.MeshStandardMaterial({ color: '#ffb15e', emissive: '#ffb15e', emissiveIntensity: 0.5 }),
      );
      dot.userData.shell = true;
      group.add(dot);
    },
  };
}

export function createHotspotSpec(position, index, note = 'Marked on the photograph.') {
  return hotspotNode(position, index, note);
}

export async function createPhotoSpec(file) {
  const image = await loadImage(file);
  const analysis = analyze(image);
  const planeW = 3.5;
  const planeH = planeW * (analysis.height / analysis.width);
  const layers = [
    ['foreground', 'Foreground subject', analysis.foreground, [0, 0.05, 0.7], 'Pixels biased toward the bright center of the frame, lifted off the print as a subject estimate.', 'This is a luminance-and-center mask, not a trained cutout. It lifts the likely subject so the same explode controls used on machines work on a photograph.'],
    ['print', 'Source print', analysis.full, [0, 0, 0], 'The photograph, unmodified, as the middle plane.', 'Every other layer is derived from this bitmap in the browser. Nothing is uploaded.'],
    ['background', 'Background field', analysis.background, [0, -0.04, -0.65], 'Darker pixels pulled behind the print.', 'The background plane keeps context when the subject lifts away. Shift-click the picture to drop your own note.'],
    ['edges', 'Edge analysis', analysis.edges, [0.18, 0.22, 1.05], 'A Sobel edge trace of the luminance.', 'Hard brightness changes become a wireframe of the picture: contours, text, and occlusion boundaries.'],
    ['palette', 'Color analysis', analysis.palette, [-0.18, -0.18, 1.2], 'The same pixels posterized to a coarse palette.', 'Quantizing each channel shows the big color decisions in the picture without the fine texture.'],
  ];

  const children = layers.map(([id, name, canvas, explode, summary, detail]) => ({
    id,
    name,
    summary,
    detail,
    explode,
    build(group) {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(planeW, planeH), planeMaterial(textureFrom(canvas)));
      mesh.userData.shell = true;
      group.add(mesh);
    },
  }));

  analysis.hotspots.forEach((spot, index) => {
    const u = spot.x / analysis.width;
    const v = spot.y / analysis.height;
    children.push(hotspotNode(
      [(u - 0.5) * planeW, (0.5 - v) * planeH, 0.2],
      index,
      'A high-contrast point in the photograph. Edit this note in the inspector.',
    ));
  });

  return {
    id: 'photo',
    name: file.name || 'Photograph',
    category: 'Photograph',
    environment: 'lab',
    ground: { y: -1.7, scale: 4.2 },
    stage: true,
    photo: true,
    initialExplode: 0.42,
    summary: 'An uploaded photograph pulled into depth layers.',
    detail: 'The picture stays on your machine. Unfold slices it into a subject estimate, the original print, a background field, an edge trace, and a posterized color plate. Explode them like any other assembly. Shift-click to drop a note.',
    notes: [
      'Processed locally from the file you chose.',
      'Shift-click the picture to add a hotspot.',
      'Hand, voice, click, and keyboard controls all move these layers.',
    ],
    specs: [
      { k: 'Source', v: file.name || 'Local image' },
      { k: 'Layers', v: '5 analysis planes' },
    ],
    plane: { width: planeW, height: planeH },
    nextHotspot: analysis.hotspots.length,
    children,
  };
}
