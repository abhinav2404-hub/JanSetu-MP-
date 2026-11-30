import type React from 'react';
import * as THREE from 'three';
import { Activity, BarChart3, Building2, Sparkles } from 'lucide-react';

export type Graph3DMode = 'dept_matrix' | 'cluster_galaxy' | 'trend_tubes' | 'corridor_twin';

export interface CameraPreset {
  id: string;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export interface InspectSelection {
  badge: string;
  title: string;
  subtitle: string;
  stat1Label: string;
  stat1Val: string;
  stat2Label: string;
  stat2Val: string;
  stat3Label: string;
  stat3Val: string;
  clusterId?: string;
}

export const MODE_TABS: Array<{
  id: Graph3DMode;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'dept_matrix',
    label: '3D Dept Matrix',
    shortDesc: 'Extruded multi-metric towers comparing Closure %, Reopen %, & Near-Duplicate % by department',
    icon: BarChart3,
  },
  {
    id: 'cluster_galaxy',
    label: '3D Cluster Galaxy',
    shortDesc: 'Volume × Repeat % × Root-Cause orbital nodes across recurring citizen complaint clusters',
    icon: Sparkles,
  },
  {
    id: 'trend_tubes',
    label: '3D Trajectory Tubes',
    shortDesc: 'Multi-strand 3D spline ribbons tracking 8-week Repeat %, Closure %, & Block hotspots',
    icon: Activity,
  },
  {
    id: 'corridor_twin',
    label: '3D Corridor Twin',
    shortDesc: 'Central MP civic infrastructure assets & 16 instanced block pillars with raycast picking',
    icon: Building2,
  },
];

export const MODE_PRESETS: Record<Graph3DMode, CameraPreset[]> = {
  dept_matrix: [
    { id: 'iso', label: 'Isometric', position: [11.5, 9.2, 13.5], target: [0, 1.8, 0] },
    { id: 'front', label: 'Front Matrix', position: [0, 5.2, 15.5], target: [0, 1.8, 0] },
    { id: 'top', label: 'Top Audit', position: [0.5, 16.5, 4.5], target: [0, 0.5, 0] },
  ],
  cluster_galaxy: [
    { id: 'iso', label: 'Galaxy Orbit', position: [12.5, 8.6, 13.8], target: [0, 2.2, 0] },
    { id: 'high', label: 'High Repeat Focus', position: [5.5, 6.2, 8.5], target: [1.5, 2.8, -1.2] },
    { id: 'top', label: 'Plan View', position: [0, 17, 3.5], target: [0, 1.5, 0] },
  ],
  trend_tubes: [
    { id: 'iso', label: 'Ribbon Perspective', position: [11.8, 7.6, 12.6], target: [0, 2.0, 0] },
    { id: 'side', label: 'Timeline Elevation', position: [0.2, 4.8, 15.2], target: [0, 2.2, 0] },
    { id: 'end', label: 'Corridor Depth', position: [14.5, 5.2, 0.5], target: [0, 2.0, 0] },
  ],
  corridor_twin: [
    { id: 'iso', label: 'Corridor Twin', position: [14.5, 11.5, 16.5], target: [0, 1.0, 0] },
    { id: 'ashta', label: 'Ashta PHE Rig', position: [-2.2, 4.8, 6.2], target: [-5.4, 2.2, -1.2] },
    { id: 'bareli', label: 'Bareli 11kV DTR', position: [8.5, 4.4, 5.2], target: [4.6, 1.8, 0.4] },
    { id: 'obd', label: 'Obedullaganj Drain', position: [3.2, 4.5, 9.8], target: [0.4, 1.4, 3.8] },
  ],
};

export function latLngToWorld(lat: number, lng: number): [number, number] {
  const x = (lng - 77.6) * 8.2;
  const z = -(lat - 22.85) * 8.2;
  return [x, z];
}

export function createCalibratedStageTexture(maxAnisotropy: number, dark: boolean): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = dark ? '#0f1c2e' : '#e6edf6';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = dark ? 'rgba(56, 189, 248, 0.14)' : 'rgba(27, 78, 196, 0.12)';
    ctx.lineWidth = 1.5;
    for (let r = 44; r < 340; r += 44) {
      ctx.beginPath();
      ctx.ellipse(256, 256, r * 1.15, r * 0.9, 0.18, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.strokeStyle = dark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(71, 85, 105, 0.15)';
    ctx.lineWidth = 1;
    const step = 32;
    for (let i = 0; i <= 512; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function buildWaterTowerGroup(): THREE.Group {
  const group = new THREE.Group();
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.78, metalness: 0.05 });
  const tankMat = new THREE.MeshPhysicalMaterial({ color: 0x1b4ec4, roughness: 0.35, metalness: 0.12, clearcoat: 0.25 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.75 });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.25, 0.22, 16), concreteMat);
  plinth.position.y = 0.11;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const legGeom = new THREE.CylinderGeometry(0.09, 0.11, 2.2, 10);
  const offsets: Array<[number, number]> = [[0.55, 0.55], [-0.55, 0.55], [0.55, -0.55], [-0.55, -0.55]];
  for (const [lx, lz] of offsets) {
    const leg = new THREE.Mesh(legGeom, concreteMat);
    leg.position.set(lx, 1.21, lz);
    leg.castShadow = true;
    group.add(leg);
  }

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.06, 8, 24), concreteMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.4;
  ring.castShadow = true;
  group.add(ring);

  const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.3, 12), steelMat);
  riser.position.y = 1.25;
  riser.castShadow = true;
  group.add(riser);

  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.88, 1.1, 24), tankMat);
  tank.position.y = 2.85;
  tank.castShadow = true;
  tank.receiveShadow = true;
  group.add(tank);

  const dome = new THREE.Mesh(new THREE.ConeGeometry(0.96, 0.48, 24), concreteMat);
  dome.position.y = 3.64;
  dome.castShadow = true;
  group.add(dome);

  const beacon = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.16, 0.18, 12),
    new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0xd97706, emissiveIntensity: 0.45, roughness: 0.3 })
  );
  beacon.position.y = 3.96;
  group.add(beacon);

  return group;
}

export function buildTransformerSubstationGroup(): THREE.Group {
  const group = new THREE.Group();
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.46, metalness: 0.6 });
  const ceramicMat = new THREE.MeshPhysicalMaterial({ color: 0x9a3412, roughness: 0.25, clearcoat: 0.6 });
  const gantryMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.8 });

  const pad = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.2, 1.8), plinthMat);
  pad.position.y = 0.1;
  pad.castShadow = true;
  pad.receiveShadow = true;
  group.add(pad);

  const tank = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.05, 0.92), bodyMat);
  tank.position.set(0, 0.72, 0);
  tank.castShadow = true;
  tank.receiveShadow = true;
  group.add(tank);

  const finGeom = new THREE.BoxGeometry(0.08, 0.85, 1.12);
  for (let i = -2; i <= 2; i++) {
    const fin = new THREE.Mesh(finGeom, bodyMat);
    fin.position.set(i * 0.22, 0.72, 0);
    fin.castShadow = true;
    group.add(fin);
  }

  const points = [
    new THREE.Vector2(0.03, 0),
    new THREE.Vector2(0.09, 0.1),
    new THREE.Vector2(0.05, 0.2),
    new THREE.Vector2(0.09, 0.3),
    new THREE.Vector2(0.04, 0.42),
  ];
  const bushingGeom = new THREE.LatheGeometry(points, 12);
  for (let i = -1; i <= 1; i++) {
    const bushing = new THREE.Mesh(bushingGeom, ceramicMat);
    bushing.position.set(i * 0.36, 1.24, 0);
    bushing.castShadow = true;
    group.add(bushing);
  }

  const postGeom = new THREE.CylinderGeometry(0.055, 0.065, 2.35, 8);
  const leftPost = new THREE.Mesh(postGeom, gantryMat);
  leftPost.position.set(-0.92, 1.27, -0.58);
  leftPost.castShadow = true;
  group.add(leftPost);

  const rightPost = new THREE.Mesh(postGeom, gantryMat);
  rightPost.position.set(0.92, 1.27, -0.58);
  rightPost.castShadow = true;
  group.add(rightPost);

  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.09, 0.1), gantryMat);
  crossbar.position.set(0, 2.4, -0.58);
  crossbar.castShadow = true;
  group.add(crossbar);

  const alertBulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 14, 14),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xb91c1c, emissiveIntensity: 0.6, roughness: 0.25 })
  );
  alertBulb.position.set(0, 2.6, -0.58);
  group.add(alertBulb);

  return group;
}

export function buildLokSevaStationGroup(): THREE.Group {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.8 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.45, metalness: 0.25 });
  const solarMat = new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.7, clearcoat: 0.5 });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 1.7), stoneMat);
  plinth.position.y = 0.11;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  group.add(plinth);

  const hall = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.95, 1.2), wallMat);
  hall.position.y = 0.69;
  hall.castShadow = true;
  hall.receiveShadow = true;
  group.add(hall);

  const colGeom = new THREE.CylinderGeometry(0.06, 0.07, 0.95, 10);
  for (let i = 0; i < 4; i++) {
    const col = new THREE.Mesh(colGeom, stoneMat);
    col.position.set(-0.72 + i * 0.48, 0.69, 0.72);
    col.castShadow = true;
    group.add(col);
  }

  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 1.6), roofMat);
  roof.position.set(0, 1.23, 0.08);
  roof.castShadow = true;
  group.add(roof);

  const solar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.75), solarMat);
  solar.position.set(0, 1.38, 0.04);
  solar.rotation.x = 0.18;
  group.add(solar);

  const channel = new THREE.Mesh(
    new THREE.BoxGeometry(2.4, 0.12, 0.36),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.2, metalness: 0.15 })
  );
  channel.position.set(0, 0.06, 1.15);
  group.add(channel);

  return group;
}

export function createCompositeBarAssembly(heightVal: number, colorHex: number): THREE.Group {
  const g = new THREE.Group();
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.75, metalness: 0.1 });
  const coreMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.36, metalness: 0.18 });
  const sleeveMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.15,
    metalness: 0.05,
    transparent: true,
    opacity: 0.22,
    clearcoat: 0.8,
  });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.32, metalness: 0.78 });

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, 0.18, 8), baseMat);
  plinth.position.y = 0.09;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  g.add(plinth);

  const w = 0.64;
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, -w / 2);
  shape.lineTo(w / 2, -w / 2);
  shape.lineTo(w / 2, w / 2);
  shape.lineTo(-w / 2, w / 2);
  shape.closePath();

  const extrudeGeom = new THREE.ExtrudeGeometry(shape, {
    steps: 1,
    depth: Math.max(0.45, heightVal),
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  extrudeGeom.rotateX(-Math.PI / 2);
  const core = new THREE.Mesh(extrudeGeom, coreMat);
  core.position.y = 0.18;
  core.castShadow = true;
  core.receiveShadow = true;
  g.add(core);

  const sleeveH = Math.max(0.6, heightVal + 0.22);
  const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.92, sleeveH, 0.92), sleeveMat);
  sleeve.position.y = 0.18 + sleeveH / 2;
  g.add(sleeve);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.52, 0.1, 8), capMat);
  cap.position.y = 0.18 + sleeveH + 0.05;
  cap.castShadow = true;
  g.add(cap);

  return g;
}
