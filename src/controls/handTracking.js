const VERSION = '0.10.17';
const CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}`;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

function dist(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function openness(landmarks) {
  const wrist = landmarks[0];
  const tips = [8, 12, 16, 20];
  const pips = [6, 10, 14, 18];
  let sum = 0;
  tips.forEach((tip, index) => {
    const reach = dist(landmarks[tip], wrist) / (dist(landmarks[pips[index]], wrist) || 0.001);
    sum += clamp((reach - 0.92) / 0.45, 0, 1);
  });
  return sum / tips.length;
}

function pinchAmount(landmarks) {
  const scale = dist(landmarks[0], landmarks[9]) || 0.2;
  return dist(landmarks[4], landmarks[8]) / scale;
}

export function createHandTracking({ video, canvas, onStatus }) {
  let landmarker = null;
  let stream = null;
  let enabled = false;
  let lastTs = 0;
  let smoothExplode = null;
  let prevWristX = null;
  let wasPinching = false;
  const ctx = canvas.getContext('2d');

  function status(state, message) {
    onStatus?.({ state, message });
  }

  async function createLandmarker(delegate) {
    const vision = await import(/* @vite-ignore */ `${CDN}/+esm`);
    const fileset = await vision.FilesetResolver.forVisionTasks(`${CDN}/wasm`);
    return vision.HandLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: MODEL, delegate },
      runningMode: 'VIDEO',
      numHands: 2,
    });
  }

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('This browser has no camera API for hand tracking.');
    }
    status('starting', 'Starting camera…');
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      });
    } catch (error) {
      const denied = error && (error.name === 'NotAllowedError' || error.name === 'SecurityError');
      const missing = error && error.name === 'NotFoundError';
      if (denied) throw new Error('Camera permission was denied. Allow the camera to track hands.');
      if (missing) throw new Error('No camera was found on this device.');
      throw new Error('The camera could not be opened.');
    }
    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    await video.play();
    status('starting', 'Loading hand model…');
    try {
      landmarker = await createLandmarker('GPU');
    } catch {
      landmarker = await createLandmarker('CPU');
    }
    enabled = true;
    smoothExplode = null;
    prevWristX = null;
    wasPinching = false;
    status('live', 'Hand tracking on');
  }

  function stop() {
    enabled = false;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    if (video) video.srcObject = null;
    landmarker?.close?.();
    landmarker = null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    status('off', 'Hand tracking off');
  }

  async function toggle() {
    if (enabled) {
      stop();
      return false;
    }
    try {
      await start();
      return true;
    } catch (error) {
      stop();
      status('error', error.message || 'Hand tracking is unavailable.');
      throw error;
    }
  }

  function draw(result) {
    const w = canvas.clientWidth || 220;
    const h = canvas.clientHeight || 148;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.clearRect(0, 0, w, h);
    const vw = video.videoWidth || 640;
    const vh = video.videoHeight || 480;
    const scale = Math.max(w / vw, h / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    const dx = (w - dw) / 2;
    const dy = (h - dh) / 2;
    ctx.save();
    ctx.translate(w, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, w - dx - dw, dy, dw, dh);
    ctx.restore();
    const hands = result?.landmarks || [];
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(126, 224, 255, 0.9)';
    ctx.fillStyle = '#ffb15e';
    const links = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [0, 9], [9, 10], [10, 11], [11, 12], [0, 13], [13, 14], [14, 15], [15, 16], [0, 17], [17, 18], [18, 19], [19, 20], [5, 9], [9, 13], [13, 17]];
    hands.forEach((landmarks) => {
      links.forEach(([a, b]) => {
        const pa = point(landmarks[a], dx, dy, dw, dh);
        const pb = point(landmarks[b], dx, dy, dw, dh);
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
      });
      landmarks.forEach((landmark) => {
        const p = point(landmark, dx, dy, dw, dh);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      });
    });
  }

  function point(landmark, dx, dy, dw, dh) {
    return { x: dx + (1 - landmark.x) * dw, y: dy + landmark.y * dh };
  }

  function update(now) {
    if (!enabled || !landmarker || video.readyState < 2) return null;
    const ts = now <= lastTs ? lastTs + 1 : now;
    lastTs = ts;
    let result;
    try {
      result = landmarker.detectForVideo(video, ts);
    } catch {
      return { label: 'Tracking paused', explode: null, orbitX: 0, ndc: null, pinchStart: false };
    }
    draw(result);
    const hands = result?.landmarks || [];
    if (!hands.length) {
      prevWristX = null;
      wasPinching = false;
      return { label: 'No hand', explode: null, orbitX: 0, ndc: null, pinchStart: false };
    }
    const primary = hands[0];
    const open = openness(primary);
    let desired;
    let label;
    if (hands.length > 1) {
      const spread = dist(primary[0], hands[1][0]);
      desired = clamp((spread - 0.18) / 0.55, 0, 1);
      label = 'Two-hand spread';
    } else if (open > 0.72) {
      desired = open;
      label = 'Open palm';
    } else if (open < 0.28) {
      desired = open;
      label = 'Closed fist';
    } else {
      desired = open;
      label = 'Hand tracked';
    }
    if (smoothExplode == null) smoothExplode = desired;
    smoothExplode += (desired - smoothExplode) * 0.22;

    const wristX = 1 - primary[0].x;
    let orbitX = 0;
    if (prevWristX != null && pinchAmount(primary) > 0.7) {
      const dx = wristX - prevWristX;
      if (Math.abs(dx) > 0.004) orbitX = -dx * 3.4;
    }
    prevWristX = wristX;

    const pinching = pinchAmount(primary) < 0.48;
    const pinchStart = pinching && !wasPinching;
    wasPinching = pinching;
    if (pinching) label = 'Pinch';

    const nx = 1 - primary[8].x;
    const ny = primary[8].y;
    const ndc = {
      x: clamp((nx - 0.5) * 2.15, -1, 1),
      y: clamp((0.5 - ny) * 2.15, -1, 1),
    };
    return { label, explode: smoothExplode, orbitX, ndc, pinchStart };
  }

  return {
    toggle,
    stop,
    update,
    get enabled() { return enabled; },
  };
}
