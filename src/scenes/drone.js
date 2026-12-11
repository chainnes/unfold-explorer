import * as THREE from 'three';
import { addMesh, carbon, metal, paint, physicalMaterial, standardMaterial } from './helpers.js';

const ARMS = [
  { id: 'fr', name: 'Front-right arm', angle: -Math.PI / 4, led: '#3ee58c' },
  { id: 'rr', name: 'Rear-right arm', angle: Math.PI / 4, led: '#ff5a5a' },
  { id: 'rl', name: 'Rear-left arm', angle: (3 * Math.PI) / 4, led: '#ff5a5a' },
  { id: 'fl', name: 'Front-left arm', angle: (5 * Math.PI) / 4, led: '#3ee58c' },
];

function radial(angle, radius, y = 0) {
  return [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
}

function motorChildren(id) {
  const iron = metal('#8d95a3', { roughness: 0.45, metalness: 0.7 });
  const copper = metal('#c47a45', { roughness: 0.35, metalness: 0.85, emissive: '#3a1d0c', emissiveIntensity: 0.15 });
  const steel = metal('#d5dbe3');
  return [
    {
      id: `${id}-stator`,
      name: 'Stator',
      summary: 'Laminated iron stack with slots that hold the copper windings.',
      detail: 'The stator is the stationary magnetic circuit. Alternating current in the slots produces a rotating field that drags the rotor around. A 14-pole hobby stator is built from thin electrical-steel laminations to cut eddy-current loss.',
      explode: [0, 0, 0],
      build(group) {
        addMesh(group, new THREE.CylinderGeometry(0.36, 0.36, 0.28, 28), iron);
        addMesh(group, new THREE.CylinderGeometry(0.16, 0.16, 0.32, 18), metal('#5c6570'), { position: [0, 0, 0] });
      },
    },
    {
      id: `${id}-windings`,
      name: 'Copper windings',
      summary: 'Enameled copper coils seated in the stator slots.',
      detail: 'Three phases of copper wire are wound into the slots and driven 120 degrees apart by the ESC. The enamel insulation is only micrometers thick, which is why a hot, overloaded motor smells like burnt varnish before it fails.',
      explode: [0.85, 0.1, 0],
      build(group) {
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * Math.PI * 2;
          addMesh(
            group,
            new THREE.TorusGeometry(0.11, 0.028, 10, 18),
            copper,
            { position: [Math.cos(a) * 0.24, 0, Math.sin(a) * 0.24], rotation: [Math.PI / 2, 0, a] },
          );
        }
      },
    },
    {
      id: `${id}-rotor`,
      name: 'Rotor bell',
      summary: 'Spinning steel can lined with neodymium magnets.',
      detail: 'On an outrunner the bell rotates outside the stator. Permanent magnets on the inside of the can follow the stator field and carry the propeller shaft with them. The bell also dumps heat into the slipstream.',
      explode: [0, 0.9, 0],
      build(group) {
        addMesh(group, new THREE.CylinderGeometry(0.4, 0.42, 0.16, 28), steel, { position: [0, 0.22, 0] });
        addMesh(group, new THREE.CylinderGeometry(0.42, 0.42, 0.04, 28), metal('#9aa3b0'), { position: [0, 0.3, 0] });
        addMesh(group, new THREE.CylinderGeometry(0.035, 0.035, 0.55, 12), metal('#cfd6df'), { position: [0, 0.35, 0] });
      },
    },
    {
      id: `${id}-bearings`,
      name: 'Bearings',
      summary: 'A pair of cartridge bearings on the motor shaft.',
      detail: 'Two miniature ball bearings keep the shaft concentric while the bell spins at tens of thousands of revolutions per minute. Dry or notched bearings show up first as a buzz you can feel through the arm.',
      explode: [-0.15, 0.15, 0.8],
      build(group) {
        addMesh(group, new THREE.TorusGeometry(0.09, 0.025, 10, 18), metal('#e8edf2'), { position: [0, 0.05, 0], rotation: [Math.PI / 2, 0, 0] });
        addMesh(group, new THREE.TorusGeometry(0.09, 0.025, 10, 18), metal('#e8edf2'), { position: [0, -0.16, 0], rotation: [Math.PI / 2, 0, 0] });
        addMesh(group, new THREE.CylinderGeometry(0.03, 0.03, 0.5, 12), metal('#b7c0ca'), { position: [0, -0.05, 0] });
      },
    },
  ];
}

function motorPart(arm, index) {
  const pos = radial(arm.angle, 1.42, 0.02);
  const explode = radial(arm.angle, 1.55, 0.18);
  return {
    id: `motor-${arm.id}`,
    name: `Brushless motor ${index + 1}`,
    summary: 'Outrunner brushless motor at the end of the arm.',
    detail: 'A small outrunner turns electrical phase timing from the ESC into torque on the propeller. This class of motor (about a 2207 can) is the standard powerplant on a 5-inch quad: high RPM, little mass, and a bell that doubles as a heat sink.',
    specs: [
      { k: 'Topology', v: 'Outrunner' },
      { k: 'Poles', v: '14' },
      { k: 'Cooling', v: 'Bell in prop wash' },
    ],
    explode,
    initialExplode: 0.72,
    build(group) {
      group.position.set(pos[0], pos[1], pos[2]);
      const can = metal('#c5ced8');
      const dark = metal('#2c313a', { roughness: 0.4, metalness: 0.7 });
      addMesh(group, new THREE.CylinderGeometry(0.145, 0.15, 0.16, 24), dark, { position: [0, 0.02, 0] });
      addMesh(group, new THREE.CylinderGeometry(0.155, 0.15, 0.055, 24), can, { position: [0, 0.1, 0] });
      addMesh(group, new THREE.CylinderGeometry(0.018, 0.018, 0.12, 10), metal('#eef2f6'), { position: [0, 0.16, 0] });
      addMesh(group, new THREE.CylinderGeometry(0.07, 0.09, 0.03, 16), dark, { position: [0, -0.07, 0] });
    },
    children: motorChildren(`motor-${arm.id}`),
  };
}

function armPart(arm) {
  const pos = radial(arm.angle, 0.78, 0);
  const explode = radial(arm.angle, 0.95, 0.04);
  return {
    id: `arm-${arm.id}`,
    name: arm.name,
    summary: arm.led === '#3ee58c'
      ? 'Carbon tube from the hub toward the nose, marked with a green orientation light.'
      : 'Carbon tube toward the tail, marked with a red orientation light.',
    detail: 'The arm is a stiff carbon-fiber beam. It has to hold the motor’s gyroscopic loads without twisting, because flex shows up as tuning oscillation in the flight controller. Green lights mark the nose and red lights mark the tail so the pilot can read orientation at a glance.',
    explode,
    build(group) {
      group.position.set(pos[0], pos[1], pos[2]);
      group.rotation.y = -arm.angle;
      addMesh(group, new THREE.BoxGeometry(1.08, 0.045, 0.1), carbon());
      addMesh(group, new THREE.BoxGeometry(0.16, 0.02, 0.12), paint(arm.led, { emissive: arm.led, emissiveIntensity: 0.8 }), {
        position: [0.42, 0.03, 0],
      });
    },
  };
}

function propPart(arm, index) {
  const pos = radial(arm.angle, 1.42, 0.2);
  const explode = radial(arm.angle, 1.55, 0.85);
  const dir = index % 2 === 0 ? 1 : -1;
  return {
    id: `prop-${arm.id}`,
    name: `Propeller ${index + 1}`,
    summary: dir > 0 ? 'Clockwise two-blade propeller.' : 'Counter-clockwise two-blade propeller.',
    detail: 'Adjacent rotors spin in opposite directions so their torques cancel in a hover. Pitch, roll, and yaw then come from mixing throttle across the four blades rather than from a tail rotor. A nick in a blade is enough to shake the camera.',
    specs: [
      { k: 'Blades', v: '2' },
      { k: 'Direction', v: dir > 0 ? 'Clockwise' : 'Counter-clockwise' },
    ],
    explode,
    spinSpeed: dir * 11,
    build(group) {
      group.position.set(pos[0], pos[1], pos[2]);
      const bladeMat = physicalMaterial({
        color: '#e7edf4',
        metalness: 0.15,
        roughness: 0.32,
        transparent: true,
        opacity: 0.92,
      });
      addMesh(group, new THREE.BoxGeometry(0.62, 0.014, 0.078), bladeMat, {
        position: [0.32, 0, 0],
        rotation: [0, 0, 0.34],
      });
      addMesh(group, new THREE.BoxGeometry(0.62, 0.014, 0.078), bladeMat.clone(), {
        position: [-0.32, 0, 0],
        rotation: [0, 0, 0.34],
      });
      addMesh(group, new THREE.CylinderGeometry(0.045, 0.045, 0.03, 16), metal('#d0d7e0'), { position: [0, 0, 0] });
    },
  };
}

function flightController() {
  return {
    id: 'fc',
    name: 'Flight controller',
    summary: 'The central PCB that stabilizes the aircraft hundreds of times a second.',
    detail: 'The flight controller reads the IMU, barometer, and radio commands, then writes a throttle to each ESC. The colored chips on this board are the parts you can open: the microcontroller, the inertial sensor, the barometer, and the regulator that feeds them.',
    specs: [
      { k: 'Loop', v: 'Gyro at hundreds of Hz' },
      { k: 'Firmware class', v: 'Betaflight-style mixer' },
    ],
    explode: [0, 0.95, 0],
    initialExplode: 0.7,
    build(group) {
      group.position.set(0, 0.11, 0);
      addMesh(group, new THREE.BoxGeometry(0.72, 0.028, 0.5), standardMaterial({ map: 'pcb', color: '#ffffff', roughness: 0.55, metalness: 0.2 }));
      addMesh(group, new THREE.BoxGeometry(0.16, 0.02, 0.16), paint('#111418'), { position: [0.02, 0.03, 0] });
      addMesh(group, new THREE.BoxGeometry(0.08, 0.015, 0.08), paint('#c0c6ce'), { position: [-0.18, 0.025, 0.1] });
      addMesh(group, new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), metal('#d7dde6'), { position: [0.2, 0.025, -0.12] });
    },
    children: [
      {
        id: 'mcu',
        name: 'Microcontroller',
        summary: '32-bit flight MCU running the control loop.',
        detail: 'The MCU fuses gyro samples with the pilot’s stick commands and emits a motor mix. It is a small 32-bit chip; the speed of this loop is what makes a quad feel locked in rather than laggy.',
        explode: [0, 0.55, 0.15],
        build(group) {
          addMesh(group, new THREE.BoxGeometry(0.42, 0.06, 0.42), paint('#1b1f27', { metalness: 0.4, roughness: 0.35 }));
          addMesh(group, new THREE.BoxGeometry(0.12, 0.02, 0.12), metal('#d4b46a'), { position: [0, 0.04, 0] });
        },
      },
      {
        id: 'imu',
        name: 'IMU',
        summary: 'Six-axis gyroscope and accelerometer.',
        detail: 'The inertial measurement unit reports angular rate and linear acceleration. Soft-mounting it on rubber is common, because frame vibration aliases into the gyro and gets amplified by the PID loop.',
        explode: [-0.7, 0.4, 0.2],
        build(group) {
          addMesh(group, new THREE.BoxGeometry(0.28, 0.05, 0.28), paint('#d9dee6', { metalness: 0.55, roughness: 0.3 }));
          addMesh(group, new THREE.BoxGeometry(0.1, 0.02, 0.1), paint('#22262e'), { position: [0, 0.035, 0] });
        },
      },
      {
        id: 'barometer',
        name: 'Barometer',
        summary: 'Pressure sensor used as a low-rate altitude estimate.',
        detail: 'A MEMS barometer measures static pressure. It is too noisy for fast altitude hold by itself, so firmware fuses it with accelerometer data. Prop wash over an unshielded sensor looks like a climb.',
        explode: [0.55, 0.35, -0.35],
        build(group) {
          addMesh(group, new THREE.CylinderGeometry(0.12, 0.12, 0.05, 20), metal('#e6ebf1'));
          addMesh(group, new THREE.CylinderGeometry(0.04, 0.04, 0.02, 12), paint('#8fd0ff', { emissive: '#1a4d66', emissiveIntensity: 0.4 }), { position: [0, 0.03, 0] });
        },
      },
      {
        id: 'regulator',
        name: 'Power regulator',
        summary: 'Buck regulator that makes a clean logic rail from the battery.',
        detail: 'The battery swings from about 16.8 V full to under 14 V under load. A switching regulator holds 5 V or 3.3 V for the MCU and sensors. A sagging rail is a classic cause of in-air reboots.',
        explode: [0.15, 0.45, 0.7],
        build(group) {
          addMesh(group, new THREE.BoxGeometry(0.34, 0.07, 0.22), paint('#2a2420'));
          addMesh(group, new THREE.CylinderGeometry(0.05, 0.05, 0.08, 12), metal('#b87333'), { position: [0.08, 0.06, 0] });
        },
      },
    ],
  };
}

function gimbal() {
  return {
    id: 'gimbal',
    name: '3-axis gimbal & 4K camera',
    summary: 'Brushless gimbal isolating a 4K camera under the nose.',
    detail: 'Three motorized axes — yaw, pitch, and roll — hold the camera steady while the quad pitches into a turn. The camera itself is a small 4K module: lens, shutter, and a sensor on a short flex behind the glass.',
    specs: [
      { k: 'Axes', v: 'Yaw, pitch, roll' },
      { k: 'Camera', v: '4K module' },
    ],
    explode: [0, -0.85, -0.75],
    initialExplode: 0.62,
    build(group) {
      group.position.set(0, -0.36, -0.5);
      const ring = metal('#d5dce6', { roughness: 0.32 });
      addMesh(group, new THREE.TorusGeometry(0.18, 0.012, 8, 28), ring, { rotation: [Math.PI / 2, 0, 0] });
      addMesh(group, new THREE.TorusGeometry(0.14, 0.01, 8, 24), ring.clone(), { rotation: [0.4, 0, 0] });
      addMesh(group, new THREE.BoxGeometry(0.12, 0.08, 0.1), paint('#1a1d24'), { position: [0, -0.02, 0] });
      addMesh(group, new THREE.CylinderGeometry(0.03, 0.035, 0.05, 16), paint('#0e1014'), { position: [0, -0.02, -0.07], rotation: [Math.PI / 2, 0, 0] });
      addMesh(group, new THREE.SphereGeometry(0.028, 16, 12), physicalMaterial({
        color: '#9fd7ff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.8,
      }), { position: [0, -0.02, -0.09] });
    },
    children: [
      {
        id: 'yaw-ring',
        name: 'Yaw axis',
        summary: 'The vertical axis that pans the camera.',
        detail: 'Yaw rotates the whole gimbal about the vertical axis so the lens can look left and right without the aircraft following.',
        explode: [0, 0.7, 0],
        build(group) {
          addMesh(group, new THREE.TorusGeometry(0.46, 0.03, 10, 32), metal('#dbe3ee'), { rotation: [Math.PI / 2, 0, 0] });
        },
      },
      {
        id: 'pitch-ring',
        name: 'Pitch axis',
        summary: 'Nods the lens up and down.',
        detail: 'Pitch compensation is what keeps the horizon level when the quad accelerates. The pitch motor lives on this ring.',
        explode: [0.55, 0.15, 0],
        build(group) {
          addMesh(group, new THREE.TorusGeometry(0.34, 0.028, 10, 28), metal('#c5d0dc'), { rotation: [0, 0, 0] });
        },
      },
      {
        id: 'roll-ring',
        name: 'Roll axis',
        summary: 'Keeps the horizon upright.',
        detail: 'Roll is the inner axis, closest to the camera. It cancels the aircraft’s bank so the picture stays level.',
        explode: [-0.5, -0.1, 0.2],
        build(group) {
          addMesh(group, new THREE.TorusGeometry(0.24, 0.026, 10, 24), metal('#eef3f8'));
        },
      },
      {
        id: 'camera-body',
        name: 'Camera body',
        summary: '4K camera module cradled in the inner ring.',
        detail: 'The body is a small sealed block holding the sensor board and a short lens barrel. Vibration that gets past the gimbal shows up as jello in the rolling shutter.',
        explode: [0, -0.15, 0.65],
        build(group) {
          addMesh(group, new THREE.BoxGeometry(0.28, 0.2, 0.22), paint('#16181d'));
          addMesh(group, new THREE.CylinderGeometry(0.07, 0.08, 0.12, 20), paint('#0c0e12'), { position: [0, 0, 0.16], rotation: [Math.PI / 2, 0, 0] });
        },
      },
      {
        id: 'sensor',
        name: 'Image sensor',
        summary: 'The silicon that turns the image into frames.',
        detail: 'A CMOS sensor sits at the focal plane behind the lens. 4K here describes the frame size the module records, not a separate optical part.',
        explode: [0, -0.55, 0.15],
        build(group) {
          addMesh(group, new THREE.BoxGeometry(0.22, 0.16, 0.04), paint('#1d4d34', { emissive: '#0c3b28', emissiveIntensity: 0.35 }));
          addMesh(group, new THREE.BoxGeometry(0.1, 0.08, 0.01), paint('#0a0c0e'), { position: [0, 0, 0.025] });
        },
      },
    ],
  };
}

function battery() {
  return {
    id: 'battery',
    name: 'LiPo battery',
    summary: '4-cell lithium-polymer pack slung under the frame.',
    detail: 'A 4S pack is four cells in series, nominally 14.8 volts. It is the heaviest single part on a small quad, so it sits near the center of mass. Open it in the diagram to see the cells, the balance board, and the connector.',
    specs: [
      { k: 'Chemistry', v: 'Lithium polymer' },
      { k: 'Series', v: '4S · 14.8 V nominal' },
    ],
    explode: [0, -1.15, 0],
    initialExplode: 0.6,
    build(group) {
      group.position.set(0, -0.42, 0.02);
      addMesh(group, new THREE.BoxGeometry(0.66, 0.2, 0.36), standardMaterial({ map: 'battery', color: '#ffffff', roughness: 0.7, metalness: 0.05 }));
      addMesh(group, new THREE.BoxGeometry(0.08, 0.06, 0.05), metal('#e6b15a'), { position: [0.34, -0.02, 0] });
    },
    children: [
      {
        id: 'cells',
        name: 'Cells',
        summary: 'Four pouch cells wired in series.',
        detail: 'Each LiPo cell runs from about 4.2 V full to 3.5 V empty under load. Series wiring adds the voltages. A puffed cell is gas from a damaged electrolyte and is a reason to land, not to keep flying.',
        explode: [0, 0.15, 0],
        build(group) {
          for (let i = 0; i < 4; i += 1) {
            addMesh(group, new THREE.BoxGeometry(0.16, 0.28, 0.46), paint('#f4f1ea', { roughness: 0.8 }), {
              position: [-0.3 + i * 0.2, 0, 0],
            });
          }
        },
      },
      {
        id: 'bms',
        name: 'Balance lead',
        summary: 'The small board that lets a charger see each cell.',
        detail: 'The balance connector taps the junction between cells so a charger can keep them equal. An unbalanced pack is the usual reason one cell dies early.',
        explode: [0, 0.55, 0.35],
        build(group) {
          addMesh(group, new THREE.BoxGeometry(0.36, 0.04, 0.16), standardMaterial({ map: 'pcb', color: '#ffffff' }));
        },
      },
      {
        id: 'xt60',
        name: 'Main connector',
        summary: 'High-current plug between the pack and the ESC.',
        detail: 'The yellow main lead carries the full stack current. It is polarized so the pack cannot be plugged in backwards, which would destroy the electronics immediately.',
        explode: [0.7, 0.1, 0],
        build(group) {
          addMesh(group, new THREE.BoxGeometry(0.16, 0.1, 0.12), paint('#e0a04a'));
          addMesh(group, new THREE.CylinderGeometry(0.015, 0.015, 0.22, 8), metal('#d7b15a'), { position: [-0.14, 0, 0], rotation: [0, 0, Math.PI / 2] });
        },
      },
    ],
  };
}

export function createDroneSpec() {
  return {
    id: 'drone',
    name: 'Drone',
    category: 'Machine',
    environment: 'lab',
    ground: { y: -1.2, scale: 4.4 },
    stage: true,
    initialExplode: 0.24,
    summary: 'A 5-inch class quadcopter, opened into its airframe, power system, and camera.',
    detail: 'Every part on this aircraft has a job you can separate: the carbon chassis, four arms, four motors and propellers, the flight controller, a 4-in-1 ESC, the LiPo pack, the GPS mast, and a 3-axis gimbal with a 4K camera. Double-click a motor or the flight controller to go inside it.',
    notes: [
      'Green arm lights mark the nose. Red lights mark the tail.',
      'Opposite propellers spin in opposite directions so torque cancels in a hover.',
      'Space explodes the airframe. Enter dives into the selected part.',
    ],
    specs: [
      { k: 'Layout', v: 'X-configuration quad' },
      { k: 'Power', v: '4S LiPo' },
      { k: 'Payload', v: '3-axis gimbal, 4K camera' },
    ],
    build(group) {
      group.position.y = 0.05;
    },
    children: [
      {
        id: 'chassis',
        name: 'Carbon-fiber chassis',
        summary: 'Twin plates and standoffs that are the aircraft’s backbone.',
        detail: 'The chassis is a pair of carbon plates separated by aluminum standoffs. The flight controller bolts to the top plate, the battery straps to the bottom, and the four arms clamp into the center. Carbon’s stiffness-to-weight ratio is why it replaced plastic frames.',
        explode: [0, 0.05, 0],
        build(group) {
          addMesh(group, new THREE.CylinderGeometry(0.36, 0.36, 0.03, 8), carbon(), { position: [0, 0.04, 0] });
          addMesh(group, new THREE.CylinderGeometry(0.34, 0.34, 0.025, 8), carbon(), { position: [0, -0.08, 0] });
          for (let i = 0; i < 4; i += 1) {
            const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
            addMesh(group, new THREE.CylinderGeometry(0.015, 0.015, 0.12, 8), metal('#c5ccd4'), {
              position: [Math.cos(a) * 0.22, -0.02, Math.sin(a) * 0.22],
            });
          }
        },
      },
      ...ARMS.map((arm) => armPart(arm)),
      ...ARMS.map((arm, index) => motorPart(arm, index)),
      ...ARMS.map((arm, index) => propPart(arm, index)),
      flightController(),
      {
        id: 'esc',
        name: 'ESC board',
        summary: '4-in-1 electronic speed controller under the flight stack.',
        detail: 'Each corner of this board is a three-phase inverter for one motor: MOSFETs switching the battery onto the windings in a sequence the flight controller requests. A 4-in-1 puts all four ESCs on one PCB so the power wiring stays short.',
        specs: [
          { k: 'Channels', v: '4' },
          { k: 'Role', v: 'Battery DC to motor phase AC' },
        ],
        explode: [0, -0.42, 0.25],
        build(group) {
          group.position.set(0, -0.18, 0);
          addMesh(group, new THREE.BoxGeometry(0.56, 0.02, 0.4), paint('#14181f', { metalness: 0.3, roughness: 0.45 }));
          [[-0.18, -0.12], [0.18, -0.12], [-0.18, 0.12], [0.18, 0.12]].forEach(([x, z]) => {
            addMesh(group, new THREE.BoxGeometry(0.1, 0.025, 0.08), paint('#2c333d'), { position: [x, 0.02, z] });
          });
          addMesh(group, new THREE.CylinderGeometry(0.03, 0.03, 0.04, 10), metal('#d9c7a2'), { position: [0, 0.03, 0] });
        },
      },
      battery(),
      gimbal(),
      {
        id: 'gps',
        name: 'GPS / telemetry mast',
        summary: 'GNSS puck and radio antenna raised above the frame.',
        detail: 'The mast lifts the GPS patch antenna out of the carbon shadow and away from motor noise. A small telemetry radio shares the mast so the ground station can see position, battery, and attitude without using the video link.',
        specs: [
          { k: 'Fix', v: 'GNSS patch antenna' },
          { k: 'Link', v: 'Telemetry radio' },
        ],
        explode: [0, 1.25, 0.1],
        build(group) {
          group.position.set(0, 0.16, 0.02);
          addMesh(group, new THREE.CylinderGeometry(0.012, 0.014, 0.55, 10), carbon(), { position: [0, 0.28, 0] });
          addMesh(group, new THREE.CylinderGeometry(0.09, 0.09, 0.035, 24), paint('#f2f4f7', { roughness: 0.4 }), { position: [0, 0.56, 0] });
          addMesh(group, new THREE.SphereGeometry(0.045, 16, 12), paint('#e8eef5'), { position: [0, 0.6, 0] });
          addMesh(group, new THREE.CylinderGeometry(0.004, 0.004, 0.16, 6), metal('#d0d5dc'), { position: [0.1, 0.62, 0] });
        },
      },
    ],
  };
}
