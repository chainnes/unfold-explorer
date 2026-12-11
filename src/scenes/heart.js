import * as THREE from 'three';
import { addMesh, physicalMaterial, standardMaterial, tube } from './helpers.js';

const SECTION = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.02);

function tissue(color, extra = {}) {
  return physicalMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.18,
    roughness: 0.58,
    metalness: 0,
    sheen: 0.55,
    sheenRoughness: 0.45,
    sheenColor: '#ffc3cc',
    clippingPlanes: [SECTION],
    side: THREE.DoubleSide,
    ...extra,
  });
}

function vessel(color) {
  return physicalMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.16,
    roughness: 0.42,
    metalness: 0.04,
    sheen: 0.35,
    sheenColor: '#fecaca',
    clearcoat: 0.18,
  });
}

function chamber(id, name, summary, detail, { position, scale, color, explode, dive }) {
  return {
    id,
    name,
    summary,
    detail,
    explode,
    initialExplode: dive ? 0.55 : undefined,
    build(group) {
      group.position.set(position[0], position[1], position[2]);
      addMesh(group, new THREE.SphereGeometry(0.55, 36, 28), tissue(color), { scale });
    },
    children: dive,
  };
}

const leftVentricleDive = [
  {
    id: 'lv-wall',
    name: 'Left ventricular myocardium',
    summary: 'The thickest muscle in the heart.',
    detail: 'The left ventricular wall is about three times thicker than the right because it must push blood through the entire systemic circulation, not just to the lungs. The fibers spiral so the chamber wrings as it shortens.',
    explode: [-0.15, -0.1, 0.2],
    build(group) {
      addMesh(group, new THREE.SphereGeometry(0.72, 36, 28), tissue('#8e1d32'), { scale: [1, 1.15, 0.86] });
    },
  },
  {
    id: 'lv-chamber',
    name: 'Left ventricular chamber',
    summary: 'The cavity that ejects into the aorta.',
    detail: 'In systole this cavity nearly empties. Its volume, compared with the filled volume, is the ejection fraction — a standard measure of pump performance.',
    explode: [0.15, 0.15, -0.35],
    build(group) {
      addMesh(group, new THREE.SphereGeometry(0.38, 28, 20), tissue('#5c1222', { emissive: '#3f0a16', emissiveIntensity: 0.25 }), { scale: [0.85, 1.2, 0.75] });
    },
  },
  {
    id: 'papillary',
    name: 'Papillary muscles',
    summary: 'Muscles that tension the mitral valve cords.',
    detail: 'Papillary muscles contract with the ventricle so the chordae tendineae keep the mitral leaflets from flipping backward into the atrium. A rupture here is a classic cause of sudden severe mitral regurgitation.',
    explode: [0.55, -0.35, 0.45],
    build(group) {
      addMesh(group, new THREE.ConeGeometry(0.08, 0.32, 12), tissue('#a12840'), { position: [-0.08, -0.05, 0], rotation: [0.4, 0, 0.2] });
      addMesh(group, new THREE.ConeGeometry(0.07, 0.28, 12), tissue('#a12840'), { position: [0.1, -0.08, 0.05], rotation: [0.2, 0, -0.4] });
    },
  },
];

const rightVentricleDive = [
  {
    id: 'rv-wall',
    name: 'Right ventricular wall',
    summary: 'A thinner, crescent-shaped pump for the lungs.',
    detail: 'The right ventricle wraps around the left. It generates much lower pressure — pulmonary arterial pressure is roughly a fifth of systemic — so the wall can be thin and still move a full cardiac output.',
    explode: [0.2, 0, 0.15],
    build(group) {
      addMesh(group, new THREE.SphereGeometry(0.62, 32, 24), tissue('#a32035'), { scale: [1.05, 1.1, 0.72] });
    },
  },
  {
    id: 'rv-chamber',
    name: 'Right ventricular chamber',
    summary: 'The cavity that feeds the pulmonary artery.',
    detail: 'Blood arrives from the right atrium through the tricuspid valve and leaves through the pulmonary valve. The chamber is bellows-like: a free wall that squeezes toward the septum.',
    explode: [-0.25, 0.1, -0.4],
    build(group) {
      addMesh(group, new THREE.SphereGeometry(0.34, 24, 18), tissue('#6b1830', { emissive: '#3f0a16', emissiveIntensity: 0.2 }), { scale: [1.1, 1.15, 0.7] });
    },
  },
];

const aortaDive = [
  {
    id: 'aortic-wall',
    name: 'Aortic wall',
    summary: 'Elastic artery that smooths the pulse.',
    detail: 'The aorta’s elastic lamellae stretch in systole and recoil in diastole, so flow to the body continues between heartbeats. That Windkessel effect is why arterial pressure never falls to zero.',
    explode: [0.15, 0.25, 0],
    build(group) {
      addMesh(group, tube([
        [0, -0.2, 0], [0.1, 0.25, 0.05], [0.55, 0.55, 0.08], [1.05, 0.15, 0],
      ], 0.16, null), vessel('#e24b4b'));
    },
  },
  {
    id: 'aortic-leaflets',
    name: 'Aortic valve leaflets',
    summary: 'Three cusps that stop blood falling back into the ventricle.',
    detail: 'The aortic valve has three semilunar cusps and no chordae. Coronary arteries open just above the cusps, so they fill during diastole when the valve is closed and aortic pressure is still high.',
    explode: [0, -0.55, 0.35],
    build(group) {
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * Math.PI * 2;
        addMesh(group, new THREE.SphereGeometry(0.1, 16, 12), standardMaterial({
          color: '#f6ddd4', roughness: 0.45,
        }), {
          position: [Math.cos(a) * 0.12, -0.15, Math.sin(a) * 0.12],
          scale: [1, 0.45, 0.7],
        });
      }
    },
  },
];

function valve(id, name, summary, detail, position, explode) {
  return {
    id,
    name,
    summary,
    detail,
    explode,
    build(group) {
      group.position.set(position[0], position[1], position[2]);
      addMesh(group, new THREE.TorusGeometry(0.09, 0.02, 10, 22), standardMaterial({
        color: '#f3ddd4', roughness: 0.42, metalness: 0.02,
      }), { rotation: [Math.PI / 2.4, 0.2, 0] });
    },
  };
}

export function createHeartSpec() {
  return {
    id: 'heart',
    name: 'Heart',
    category: 'Anatomy',
    environment: 'clinical',
    ground: { y: -1.85, scale: 4.6 },
    stage: true,
    initialExplode: 0.28,
    summary: 'A four-chamber human heart with the great vessels, valves, coronaries, and the lungs beside it.',
    detail: 'A frontal clip keeps the chambers readable while the model is assembled. Explode it to separate atria, ventricles, aorta, pulmonary artery, venae cavae, valves, and coronary vessels. The lungs and trachea are the neighboring organs in this assembly. Open the left ventricle or the aorta to go one level deeper.',
    notes: [
      'Right heart (viewer’s left in a true anterior view is the patient’s right) pumps to the lungs.',
      'Left heart pumps to the body and has the thicker wall.',
      'Coronary arteries fill when the aortic valve is closed, during diastole.',
    ],
    specs: [
      { k: 'Chambers', v: 'RA, LA, RV, LV' },
      { k: 'Valves', v: 'Tricuspid, pulmonary, mitral, aortic' },
      { k: 'View', v: 'Frontal section + exploded' },
    ],
    build(group) {
      group.position.y = 0.05;
    },
    children: [
      chamber('right-atrium', 'Right atrium', 'Receives systemic venous blood.', 'The right atrium collects the superior and inferior venae cavae and the coronary sinus. A small contraction tops up the right ventricle just before it contracts. The sinoatrial node, the heart’s pacemaker, sits in this chamber’s wall.', {
        position: [0.38, 0.58, 0.12],
        scale: [0.78, 0.7, 0.72],
        color: '#c4475c',
        explode: [0.55, 0.85, 0.15],
      }),
      chamber('left-atrium', 'Left atrium', 'Receives oxygenated blood from the lungs.', 'Four pulmonary veins enter the left atrium. It is a low-pressure chamber; most ventricular filling is passive before the atrium contracts. The mitral valve hangs from its floor.', {
        position: [-0.36, 0.64, -0.06],
        scale: [0.82, 0.68, 0.7],
        color: '#d45268',
        explode: [-0.6, 0.9, -0.1],
      }),
      chamber('right-ventricle', 'Right ventricle', 'Pumps blood into the pulmonary artery.', 'The right ventricle is the anterior chamber. It generates just enough pressure to cross the lungs. Open it to separate the free wall from the cavity.', {
        position: [0.34, -0.12, 0.2],
        scale: [0.95, 1.05, 0.72],
        color: '#b12338',
        explode: [0.85, -0.25, 0.35],
        dive: rightVentricleDive,
      }),
      chamber('left-ventricle', 'Left ventricle', 'The systemic pump, forming the apex.', 'The left ventricle forms the apex of the heart and the left border. It ejects into the aorta at systemic pressure. Open it to see the thick myocardium, the chamber, and the papillary muscles of the mitral valve.', {
        position: [-0.22, -0.22, 0.02],
        scale: [1.05, 1.28, 0.9],
        color: '#8f1d30',
        explode: [-0.55, -0.45, 0.05],
        dive: leftVentricleDive,
      }),
      {
        id: 'aorta',
        name: 'Aorta',
        summary: 'The great artery leaving the left ventricle.',
        detail: 'The ascending aorta arches over the pulmonary trunk and descends. Its first branches are the coronary arteries; the arch then gives off the vessels to the head and arms. Open the aorta to separate the wall from the three valve leaflets.',
        explode: [0.35, 1.15, 0.1],
        initialExplode: 0.5,
        build(group) {
          addMesh(group, tube([
            [-0.05, 0.32, 0.08],
            [0.05, 0.85, 0.12],
            [0.45, 1.2, 0.12],
            [0.95, 1.05, 0.06],
            [1.1, 0.55, 0.02],
          ], 0.11), vessel('#e2534c'));
        },
        children: aortaDive,
      },
      {
        id: 'pulmonary-artery',
        name: 'Pulmonary artery',
        summary: 'Carries deoxygenated blood to the lungs.',
        detail: 'The pulmonary trunk leaves the right ventricle, passes in front of the aorta, and splits into right and left pulmonary arteries. It is the only artery in the adult that carries deoxygenated blood.',
        explode: [-0.15, 1.05, 0.45],
        build(group) {
          addMesh(group, tube([
            [0.18, 0.22, 0.22],
            [0.08, 0.7, 0.32],
            [-0.25, 1.02, 0.22],
            [-0.7, 0.82, 0.08],
          ], 0.1), vessel('#3d6fbf'));
        },
      },
      {
        id: 'vena-cava',
        name: 'Vena cava',
        summary: 'Superior and inferior venae cavae returning blood to the right atrium.',
        detail: 'The superior vena cava drains the head and arms. The inferior vena cava drains the trunk and legs and is the largest vein in the body. Both empty into the right atrium without valves that can hold systemic pressure.',
        explode: [0.85, 0.15, 0.25],
        build(group) {
          addMesh(group, tube([[0.4, 0.85, 0.12], [0.42, 1.45, 0.1]], 0.09), vessel('#3e5f9e'));
          addMesh(group, tube([[0.36, 0.35, 0.1], [0.42, -0.15, 0.12], [0.48, -0.7, 0.16]], 0.09), vessel('#34558f'));
        },
      },
      {
        id: 'coronaries',
        name: 'Coronary vessels',
        summary: 'The heart’s own arterial supply, running on the surface.',
        detail: 'The left coronary artery divides into the anterior interventricular (left anterior descending) and circumflex branches. The right coronary artery supplies the right heart and, in most people, the inferior wall. They fill in diastole.',
        explode: [0.1, 0.15, 0.85],
        build(group) {
          const mat = vessel('#ff5d6c');
          mat.emissive = new THREE.Color('#7f1d1d');
          mat.emissiveIntensity = 0.25;
          addMesh(group, tube([
            [-0.02, 0.28, 0.32],
            [-0.28, 0.05, 0.48],
            [-0.12, -0.4, 0.42],
            [0.05, -0.7, 0.28],
          ], 0.028), mat);
          addMesh(group, tube([
            [0.08, 0.26, 0.3],
            [0.42, 0.02, 0.4],
            [0.35, -0.45, 0.32],
          ], 0.024), mat.clone());
        },
      },
      valve('tricuspid', 'Tricuspid valve', 'Three leaflets between the right atrium and right ventricle.', 'The tricuspid valve is anchored by chordae to papillary muscles so ventricular pressure cannot drive it backward. It closes as the right ventricle begins to contract.', [0.32, 0.28, 0.18], [0.45, 0.15, 0.7]),
      valve('pulmonary-valve', 'Pulmonary valve', 'Three cusps at the exit of the right ventricle.', 'The pulmonary valve opens when right-ventricular pressure exceeds pulmonary arterial pressure, then shuts so blood does not fall back from the lungs. Like the aortic valve, it has no chordae.', [0.16, 0.34, 0.24], [0.1, 0.35, 0.75]),
      valve('mitral', 'Mitral valve', 'Two leaflets between the left atrium and left ventricle.', 'The mitral valve is named for a bishop’s miter. Its anterior leaflet also forms part of the outflow path toward the aorta. Mitral stenosis and regurgitation are the two classic ways it fails.', [-0.28, 0.3, 0.08], [-0.35, 0.2, 0.7]),
      valve('aortic-valve', 'Aortic valve', 'Three cusps between the left ventricle and the aorta.', 'Each cusp has a sinus just above it. Two of those sinuses give rise to the coronary arteries. A bicuspid aortic valve, present from birth in some people, wears out earlier than a three-cusp valve.', [-0.02, 0.4, 0.1], [0.15, 0.55, 0.55]),
      {
        id: 'trachea',
        name: 'Trachea',
        summary: 'The airway that splits into the two bronchi.',
        detail: 'The trachea is held open by C-shaped cartilage rings and divides at the carina into left and right main bronchi. The right bronchus is steeper, which is why inhaled objects more often enter the right lung.',
        explode: [0, 1.35, -0.25],
        build(group) {
          const mat = standardMaterial({ color: '#f0d7c8', roughness: 0.62 });
          addMesh(group, tube([[0.02, 0.95, -0.05], [0.02, 1.55, -0.08]], 0.07), mat);
          addMesh(group, tube([[0.02, 0.98, -0.05], [-0.55, 0.62, -0.12]], 0.045), mat.clone());
          addMesh(group, tube([[0.02, 0.98, -0.05], [0.6, 0.58, -0.08]], 0.05), mat.clone());
        },
      },
      {
        id: 'right-lung',
        name: 'Right lung',
        summary: 'Three lobes, sitting beside the right heart.',
        detail: 'The right lung has upper, middle, and lower lobes, separated by the horizontal and oblique fissures. It is shorter than the left because the liver lifts the diaphragm on this side, and it has no cardiac notch.',
        explode: [1.35, 0.1, -0.15],
        build(group) {
          group.position.set(1.15, 0.15, -0.15);
          addMesh(group, new THREE.SphereGeometry(0.62, 28, 22), physicalMaterial({
            color: '#e7b7be', roughness: 0.72, metalness: 0, transparent: true, opacity: 0.78, sheen: 0.3, sheenColor: '#fecdd3',
          }), { scale: [0.85, 1.25, 0.7] });
        },
      },
      {
        id: 'left-lung',
        name: 'Left lung',
        summary: 'Two lobes, with a notch for the heart.',
        detail: 'The left lung has upper and lower lobes only. The cardiac notch on its medial side makes room for the apex of the heart, which is why the left lung’s volume is a little smaller.',
        explode: [-1.4, 0.15, -0.2],
        build(group) {
          group.position.set(-1.2, 0.12, -0.12);
          addMesh(group, new THREE.SphereGeometry(0.58, 28, 22), physicalMaterial({
            color: '#e7b7be', roughness: 0.72, metalness: 0, transparent: true, opacity: 0.78, sheen: 0.3, sheenColor: '#fecdd3',
          }), { scale: [0.8, 1.3, 0.68] });
        },
      },
    ],
  };
}
