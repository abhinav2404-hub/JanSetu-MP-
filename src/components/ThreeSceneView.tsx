import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  RotateCcw,
} from 'lucide-react';
import type {
  BlockHotspot,
  DataEnvironmentMode,
  DepartmentQualitySignal,
  PilotDistrict,
  RootCauseCluster,
} from '../types/grievance';
import {
  buildLokSevaStationGroup,
  buildTransformerSubstationGroup,
  buildWaterTowerGroup,
  createCalibratedStageTexture,
  createCompositeBarAssembly,
  latLngToWorld,
  MODE_PRESETS,
  MODE_TABS,
  type CameraPreset,
  type Graph3DMode,
  type InspectSelection,
} from './three/sceneBuilders';

export type { Graph3DMode };

interface ThreeSceneViewProps {
  districts: PilotDistrict[];
  clusters: RootCauseCluster[];
  departmentSignals?: DepartmentQualitySignal[];
  dataMode?: DataEnvironmentMode;
  onInspectCluster: (clusterId: string) => void;
}

// Module-scope scratch math objects — ZERO allocations inside requestAnimationFrame tick
const _desiredPos = new THREE.Vector3();
const _desiredTarget = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export const ThreeSceneView: React.FC<ThreeSceneViewProps> = ({
  districts,
  clusters,
  departmentSignals,
  dataMode = 'demo',
  onInspectCluster,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const targetPresetRef = useRef<CameraPreset | null>(null);

  const [graphMode, setGraphMode] = useState<Graph3DMode>('dept_matrix');
  const [activePresetId, setActivePresetId] = useState<string>('iso');
  const [hudCollapsed, setHudCollapsed] = useState(false);
  const [cinemaFullscreen, setCinemaFullscreen] = useState(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const allBlocks = useMemo(() => districts.flatMap((d) => d.blocks), [districts]);

  const deptRows = useMemo(() => {
    if (departmentSignals && departmentSignals.length > 0) return departmentSignals;
    return [
      {
        department: 'Public Health Engineering',
        shortName: 'PHE Water',
        sampleTickets: 1420,
        paperClosureRatePct: 86,
        thirtyDayReopenRatePct: 24,
        nearDuplicateRatePct: 29,
        acceptedRootCauses: 3,
        totalRootCauses: 4,
      },
      {
        department: 'Energy / DISCOM',
        shortName: 'Energy',
        sampleTickets: 1180,
        paperClosureRatePct: 82,
        thirtyDayReopenRatePct: 21,
        nearDuplicateRatePct: 26,
        acceptedRootCauses: 2,
        totalRootCauses: 3,
      },
      {
        department: 'Urban Administration',
        shortName: 'Urban',
        sampleTickets: 1090,
        paperClosureRatePct: 79,
        thirtyDayReopenRatePct: 19,
        nearDuplicateRatePct: 24,
        acceptedRootCauses: 2,
        totalRootCauses: 3,
      },
      {
        department: 'Revenue Department',
        shortName: 'Revenue',
        sampleTickets: 960,
        paperClosureRatePct: 74,
        thirtyDayReopenRatePct: 16,
        nearDuplicateRatePct: 18,
        acceptedRootCauses: 2,
        totalRootCauses: 2,
      },
      {
        department: 'Food & Civil Supplies',
        shortName: 'Food PDS',
        sampleTickets: 820,
        paperClosureRatePct: 88,
        thirtyDayReopenRatePct: 14,
        nearDuplicateRatePct: 15,
        acceptedRootCauses: 2,
        totalRootCauses: 2,
      },
    ];
  }, [departmentSignals]);

  const defaultSelection = useMemo<InspectSelection>(() => {
    if (graphMode === 'dept_matrix' && deptRows[0]) {
      return {
        badge: 'DEPT MATRIX',
        title: deptRows[0].department,
        subtitle: `Paper SLA Closure vs 30-Day Reopen & Near-Duplicate signals (${deptRows[0].sampleTickets} tickets)`,
        stat1Label: 'Paper Closure',
        stat1Val: `${deptRows[0].paperClosureRatePct}%`,
        stat2Label: '30d Reopen',
        stat2Val: `${deptRows[0].thirtyDayReopenRatePct}%`,
        stat3Label: 'Near-Dup',
        stat3Val: `${deptRows[0].nearDuplicateRatePct}%`,
      };
    }
    if (graphMode === 'cluster_galaxy' && clusters[0]) {
      return {
        badge: clusters[0].clusterCode,
        title: clusters[0].title,
        subtitle: `${clusters[0].district} · ${clusters[0].department}`,
        stat1Label: 'Volume',
        stat1Val: `${clusters[0].ticketCount}`,
        stat2Label: 'Repeat %',
        stat2Val: `${clusters[0].repeatRatePct}%`,
        stat3Label: 'Near-Dups',
        stat3Val: `${clusters[0].nearDuplicateCount}`,
        clusterId: clusters[0].id,
      };
    }
    if (graphMode === 'trend_tubes') {
      return {
        badge: '8-WEEK SPLINES',
        title: 'Trajectory Comparison Ribbons',
        subtitle: 'Hover or click any milestone ring along the 8-week curves to inspect longitudinal shift',
        stat1Label: 'Strands',
        stat1Val: '4 Metrics',
        stat2Label: 'Window',
        stat2Val: 'Weeks 1–8',
        stat3Label: 'Districts',
        stat3Val: `${districts.length} Pilot`,
      };
    }
    const blk: BlockHotspot | undefined = allBlocks[0];
    return {
      badge: 'CORRIDOR TWIN',
      title: blk ? `${blk.name} (${blk.district})` : 'Central MP Corridor',
      subtitle: blk?.topIssueSummary || 'Click any 3D block pillar to inspect hotspot metrics',
      stat1Label: 'Volume',
      stat1Val: blk ? `${blk.grievanceVolume}` : '—',
      stat2Label: 'Repeat',
      stat2Val: blk ? `${blk.repeatRatePct}%` : '—',
      stat3Label: 'Closure',
      stat3Val: blk ? `${blk.actionClosurePct}%` : '—',
      clusterId: blk?.topClusterId,
    };
  }, [allBlocks, clusters, deptRows, districts.length, graphMode]);

  const [selectedItem, setSelectedItem] = useState<InspectSelection>(defaultSelection);

  useEffect(() => {
    setSelectedItem(defaultSelection);
    const firstPreset = MODE_PRESETS[graphMode][0];
    setActivePresetId(firstPreset.id);
    targetPresetRef.current = firstPreset;
  }, [defaultSelection, graphMode]);

  const handleSelectPreset = (preset: CameraPreset) => {
    setActivePresetId(preset.id);
    targetPresetRef.current = preset;
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    while (container.firstChild) {
      container.removeChild(container.firstChild);
    }
    setWebglError(null);

    const width = Math.max(320, container.clientWidth);
    const height = Math.max(420, container.clientHeight);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      setWebglError(
        err instanceof Error
          ? err.message
          : 'WebGL 3D context is unavailable in this browser session.'
      );
      return;
    }

    // Software WebGL guard + afterDraw fenceSync pacing
    let isSoftwareGl = false;
    let gl: WebGLRenderingContext | WebGL2RenderingContext | null = null;
    try {
      gl = renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const unmasked = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
      if (/swiftshader|llvmpipe|software|angle.*warp/i.test(unmasked)) {
        isSoftwareGl = true;
      }
    } catch {
      // ignore GPU string failure
    }

    const dpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xeef3fa);
    scene.fog = new THREE.FogExp2(0xeef3fa, 0.011);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const initialPreset = MODE_PRESETS[graphMode][0];
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 160);
    camera.position.set(...initialPreset.position);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.47;
    controls.minDistance = 4.5;
    controls.maxDistance = 34;
    controls.target.set(...initialPreset.target);

    // 3-point balanced studio lighting
    const hemi = new THREE.HemisphereLight(0xdbeafe, 0x475569, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.15);
    keyLight.position.set(12, 18, 10);
    keyLight.castShadow = true;
    const shadowSize = isSoftwareGl ? 512 : 1024;
    keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 48;
    keyLight.shadow.camera.left = -16;
    keyLight.shadow.camera.right = 16;
    keyLight.shadow.camera.top = 16;
    keyLight.shadow.camera.bottom = -16;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
    rimLight.position.set(-14, 9, -12);
    scene.add(rimLight);

    // Calibrated Stage Plinth
    const gridTexture = createCalibratedStageTexture(
      renderer.capabilities.getMaxAnisotropy(),
      false
    );
    const terrainSlab = new THREE.Mesh(
      new THREE.BoxGeometry(22, 0.42, 22),
      new THREE.MeshStandardMaterial({ map: gridTexture, roughness: 0.86, metalness: 0.05 })
    );
    terrainSlab.position.y = -0.21;
    terrainSlab.receiveShadow = true;
    scene.add(terrainSlab);

    const apron = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90),
      new THREE.MeshStandardMaterial({ color: 0xe4ecf6, roughness: 0.95, depthWrite: false })
    );
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.44;
    apron.receiveShadow = true;
    scene.add(apron);

    // Track clickable raycast targets (mapped back to InspectSelection)
    const clickableMeshes: THREE.Object3D[] = [];
    const animatedGrowGroups: Array<{ obj: THREE.Object3D; targetScaleY: number }> = [];
    const orbitalNodes: Array<{ ring: THREE.Mesh; speed: number }> = [];

    // -------------------------------------------------------------
    // BUILD SELECTED 3D GRAPH MODE
    // -------------------------------------------------------------
    let corridorInstancedPillars: THREE.InstancedMesh | null = null;

    if (graphMode === 'dept_matrix') {
      const metricDefs: Array<{
        key: 'paperClosureRatePct' | 'thirtyDayReopenRatePct' | 'nearDuplicateRatePct';
        label: string;
        color: number;
      }> = [
        { key: 'paperClosureRatePct', label: 'Paper Closure %', color: 0x1b4ec4 },
        { key: 'thirtyDayReopenRatePct', label: '30d Reopen %', color: 0xb54747 },
        { key: 'nearDuplicateRatePct', label: 'Near-Duplicate %', color: 0xd97706 },
      ];

      deptRows.forEach((dept, dIdx) => {
        const xPos = (dIdx - (deptRows.length - 1) / 2) * 3.1;
        metricDefs.forEach((mDef, mIdx) => {
          const zPos = (mIdx - 1) * 2.5;
          const rawVal = dept[mDef.key];
          const barH = Math.max(0.6, (rawVal / 100) * 6.2);

          const tower = createCompositeBarAssembly(barH, mDef.color);
          tower.position.set(xPos, 0, zPos);
          tower.scale.set(1, 0.05, 1);
          scene.add(tower);
          animatedGrowGroups.push({ obj: tower, targetScaleY: 1 });

          const hitSelection: InspectSelection = {
            badge: mDef.label.toUpperCase(),
            title: dept.department,
            subtitle: `${mDef.label}: ${rawVal}% across ${dept.sampleTickets.toLocaleString()} de-identified records`,
            stat1Label: 'Paper Closure',
            stat1Val: `${dept.paperClosureRatePct}%`,
            stat2Label: '30d Reopen',
            stat2Val: `${dept.thirtyDayReopenRatePct}%`,
            stat3Label: 'Near-Dup',
            stat3Val: `${dept.nearDuplicateRatePct}%`,
          };
          tower.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              child.userData.selection = hitSelection;
              clickableMeshes.push(child);
            }
          });
        });
      });
    } else if (graphMode === 'cluster_galaxy') {
      const maxVol = Math.max(60, ...clusters.map((c) => c.ticketCount));
      clusters.forEach((c, idx) => {
        const angle = (idx / Math.max(1, clusters.length)) * Math.PI * 2;
        const radius = 3.2 + (c.ticketCount / maxVol) * 4.4;
        const px = Math.cos(angle) * radius;
        const pz = Math.sin(angle) * radius;
        const py = 1.4 + (c.repeatRatePct / 35) * 4.8;

        const beaconColor =
          c.repeatRatePct >= 26 ? 0xb54747 : c.repeatRatePct >= 20 ? 0xd97706 : 0x1b4ec4;

        const nodeGroup = new THREE.Group();
        nodeGroup.position.set(px, 0, pz);

        // 1. Ground anchor pad
        const pad = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.55, 0.14, 16),
          new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.75 })
        );
        pad.position.y = 0.07;
        pad.receiveShadow = true;
        nodeGroup.add(pad);

        // 2. Vertical drop stem
        const stem = new THREE.Mesh(
          new THREE.CylinderGeometry(0.055, 0.075, py, 10),
          new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.4, metalness: 0.7 })
        );
        stem.position.y = py / 2;
        stem.castShadow = true;
        nodeGroup.add(stem);

        // 3. Glossy core sphere sized by ticket volume
        const sphereR = Math.max(0.42, Math.min(0.88, 0.36 + (c.ticketCount / maxVol) * 0.52));
        const sphere = new THREE.Mesh(
          new THREE.SphereGeometry(sphereR, 24, 24),
          new THREE.MeshPhysicalMaterial({
            color: beaconColor,
            roughness: 0.22,
            metalness: 0.18,
            clearcoat: 0.65,
          })
        );
        sphere.position.y = py;
        sphere.castShadow = true;
        nodeGroup.add(sphere);

        // 4. Inclined orbital ring
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(sphereR * 1.42, 0.045, 10, 32),
          new THREE.MeshStandardMaterial({ color: 0x0d2b4e, roughness: 0.35, metalness: 0.75 })
        );
        ring.position.y = py;
        ring.rotation.set(0.55, idx * 0.6, 0.25);
        nodeGroup.add(ring);
        orbitalNodes.push({ ring, speed: 0.5 + idx * 0.12 });

        scene.add(nodeGroup);

        const sel: InspectSelection = {
          badge: c.clusterCode,
          title: c.title,
          subtitle: `${c.district} · ${c.department} · ${c.affectedBlocks.join(', ')}`,
          stat1Label: 'Volume',
          stat1Val: `${c.ticketCount}`,
          stat2Label: 'Repeat %',
          stat2Val: `${c.repeatRatePct}%`,
          stat3Label: 'Near-Dups',
          stat3Val: `${c.nearDuplicateCount}`,
          clusterId: c.id,
        };
        nodeGroup.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.userData.selection = sel;
            clickableMeshes.push(child);
          }
        });
      });
    } else if (graphMode === 'trend_tubes') {
      const strands = [
        {
          name: 'Repeat Rate % Trajectory',
          z: -3.2,
          color: 0x1b4ec4,
          values: [26.4, 25.1, 24.3, 23.0, 21.8, 20.6, 19.8, 19.1],
        },
        {
          name: 'Reopened Rate % Trajectory',
          z: -1.1,
          color: 0xb54747,
          values: [16.8, 16.4, 15.9, 15.5, 14.8, 14.2, 13.7, 13.4],
        },
        {
          name: 'Near-Duplicate Detection %',
          z: 1.1,
          color: 0xd97706,
          values: [19.0, 21.5, 22.8, 24.1, 25.4, 26.2, 27.0, 27.4],
        },
        {
          name: 'Intervention Action Closure %',
          z: 3.2,
          color: 0x13855c,
          values: [48.0, 52.5, 57.0, 61.2, 65.5, 69.0, 72.8, 75.4],
        },
      ];

      const ringLathePts = [
        new THREE.Vector2(0.14, -0.06),
        new THREE.Vector2(0.24, -0.03),
        new THREE.Vector2(0.24, 0.03),
        new THREE.Vector2(0.14, 0.06),
      ];
      const milestoneGeom = new THREE.LatheGeometry(ringLathePts, 16);

      strands.forEach((strand) => {
        const pts = strand.values.map((v, i) => {
          const wx = (i - 3.5) * 2.1;
          const wy = 0.55 + (v / 80) * 5.2;
          return new THREE.Vector3(wx, wy, strand.z);
        });
        const curve = new THREE.CatmullRomCurve3(pts);
        const tubeGeom = new THREE.TubeGeometry(curve, 56, 0.16, 14, false);
        const tubeMat = new THREE.MeshPhysicalMaterial({
          color: strand.color,
          roughness: 0.28,
          metalness: 0.22,
          clearcoat: 0.45,
        });
        const tube = new THREE.Mesh(tubeGeom, tubeMat);
        tube.castShadow = true;
        scene.add(tube);

        pts.forEach((pt, wIdx) => {
          const node = new THREE.Mesh(
            milestoneGeom,
            new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.6 })
          );
          node.position.copy(pt);
          node.castShadow = true;
          scene.add(node);

          const post = new THREE.Mesh(
            new THREE.CylinderGeometry(0.03, 0.03, pt.y, 8),
            new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.6 })
          );
          post.position.set(pt.x, pt.y / 2, pt.z);
          scene.add(post);

          const sel: InspectSelection = {
            badge: `WEEK ${wIdx + 1}`,
            title: strand.name,
            subtitle: `8-Week shadow-mode longitudinal trend across 5 central MP pilot districts`,
            stat1Label: 'Week Value',
            stat1Val: `${strand.values[wIdx]}%`,
            stat2Label: 'Week 1 Base',
            stat2Val: `${strand.values[0]}%`,
            stat3Label: 'Week 8 Latest',
            stat3Val: `${strand.values[strand.values.length - 1]}%`,
          };
          node.userData.selection = sel;
          tube.userData.selection = sel;
          clickableMeshes.push(node, tube);
        });
      });
    } else {
      // CORRIDOR TWIN
      const waterTower = buildWaterTowerGroup();
      waterTower.position.set(-5.4, 0, -1.2);
      scene.add(waterTower);

      const substation = buildTransformerSubstationGroup();
      substation.position.set(4.6, 0, 0.4);
      scene.add(substation);

      const lokSeva = buildLokSevaStationGroup();
      lokSeva.position.set(0.4, 0, 3.8);
      scene.add(lokSeva);

      const pillarGeom = new THREE.CylinderGeometry(0.24, 0.34, 1.0, 14);
      pillarGeom.translate(0, 0.5, 0);
      const pillarMat = new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.25 });
      const instancedPillars = new THREE.InstancedMesh(pillarGeom, pillarMat, allBlocks.length);
      instancedPillars.castShadow = true;
      instancedPillars.receiveShadow = true;

      allBlocks.forEach((blk, idx) => {
        const [wx, wz] = latLngToWorld(blk.lat, blk.lng);
        const scaleH = Math.max(0.7, Math.min(3.1, blk.repeatRatePct / 9.5));
        _dummy.position.set(wx, 0, wz);
        _dummy.scale.set(1, scaleH, 1);
        _dummy.updateMatrix();
        instancedPillars.setMatrixAt(idx, _dummy.matrix);

        if (blk.repeatRatePct >= 22) {
          _color.set(0xb54747);
        } else if (blk.repeatRatePct >= 18) {
          _color.set(0xd97706);
        } else {
          _color.set(0x1b4ec4);
        }
        instancedPillars.setColorAt(idx, _color);
      });

      instancedPillars.instanceMatrix.needsUpdate = true;
      if (instancedPillars.instanceColor) {
        instancedPillars.instanceColor.needsUpdate = true;
      }
      instancedPillars.computeBoundingSphere();
      scene.add(instancedPillars);
      corridorInstancedPillars = instancedPillars;

      const districtPoints = districts.map((d) => {
        const [dx, dz] = latLngToWorld(d.lat, d.lng);
        return new THREE.Vector3(dx, 0.08, dz);
      });
      const corridorLine = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(districtPoints),
        new THREE.LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.45 })
      );
      scene.add(corridorLine);
    }

    // -------------------------------------------------------------
    // ANIMATION LOOP (Zero allocations, afterDraw GPU fenceSync wait)
    // -------------------------------------------------------------
    let rafId = 0;
    let renderScheduled = false;
    let cancelled = false;
    let lastTime = performance.now();

    const afterDraw = (callback: () => void) => {
      if (
        isSoftwareGl &&
        gl &&
        typeof WebGL2RenderingContext !== 'undefined' &&
        gl instanceof WebGL2RenderingContext
      ) {
        const gl2 = gl;
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        if (!sync) {
          requestAnimationFrame(callback);
          return;
        }
        gl2.flush();
        const checkSync = () => {
          if (cancelled) {
            gl2.deleteSync(sync);
            return;
          }
          const status = gl2.clientWaitSync(sync, 0, 0);
          if (status === gl2.TIMEOUT_EXPIRED) {
            setTimeout(checkSync, 0);
          } else {
            gl2.deleteSync(sync);
            callback();
          }
        };
        setTimeout(checkSync, 0);
      } else {
        requestAnimationFrame(callback);
      }
    };

    const requestRender = () => {
      if (renderScheduled || cancelled) return;
      renderScheduled = true;
      afterDraw(() => {
        if (!cancelled) {
          rafId = requestAnimationFrame(tick);
        }
      });
    };

    const tick = (now: number) => {
      renderScheduled = false;
      if (cancelled) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      let needsMoreFrames = false;

      // Damped Bar Matrix elevation
      for (const item of animatedGrowGroups) {
        if (Math.abs(item.obj.scale.y - item.targetScaleY) > 0.005) {
          item.obj.scale.y = THREE.MathUtils.damp(item.obj.scale.y, item.targetScaleY, 6.5, dt);
          needsMoreFrames = true;
        } else {
          item.obj.scale.y = item.targetScaleY;
        }
      }

      // Gentle orbital ring rotation on Galaxy view (only while active or orbiting)
      if (orbitalNodes.length > 0 && !isSoftwareGl) {
        for (const node of orbitalNodes) {
          node.ring.rotation.z += dt * node.speed * 0.45;
        }
        needsMoreFrames = true;
      }

      // Smooth damped camera preset transitions
      if (targetPresetRef.current) {
        const preset = targetPresetRef.current;
        _desiredPos.set(...preset.position);
        _desiredTarget.set(...preset.target);

        camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredPos.x, 5.5, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredPos.y, 5.5, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredPos.z, 5.5, dt);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _desiredTarget.x, 5.5, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _desiredTarget.y, 5.5, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _desiredTarget.z, 5.5, dt);

        if (
          camera.position.distanceTo(_desiredPos) < 0.04 &&
          controls.target.distanceTo(_desiredTarget) < 0.04
        ) {
          targetPresetRef.current = null;
        } else {
          needsMoreFrames = true;
        }
      }

      if (controls.update()) {
        needsMoreFrames = true;
      }

      renderer.render(scene, camera);

      if (needsMoreFrames) {
        requestRender();
      }
    };

    controls.addEventListener('change', requestRender);
    const onControlStart = () => {
      targetPresetRef.current = null;
    };
    controls.addEventListener('start', onControlStart);

    // Raycast click picking across all 4 3D graph modes
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);

      if (corridorInstancedPillars) {
        const hits = raycaster.intersectObject(corridorInstancedPillars);
        if (hits.length > 0 && hits[0].instanceId !== undefined) {
          const blk = allBlocks[hits[0].instanceId];
          if (blk) {
            setSelectedItem({
              badge: `${blk.district.toUpperCase()} BLOCK`,
              title: `${blk.name} (${blk.district})`,
              subtitle: blk.topIssueSummary,
              stat1Label: 'Volume',
              stat1Val: `${blk.grievanceVolume}`,
              stat2Label: 'Repeat %',
              stat2Val: `${blk.repeatRatePct}%`,
              stat3Label: 'Closure %',
              stat3Val: `${blk.actionClosurePct}%`,
              clusterId: blk.topClusterId,
            });
          }
        }
        return;
      }

      if (clickableMeshes.length > 0) {
        const hits = raycaster.intersectObjects(clickableMeshes, false);
        if (hits.length > 0) {
          const sel = hits[0].object.userData.selection as InspectSelection | undefined;
          if (sel) {
            setSelectedItem(sel);
          }
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const ro = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(320, Math.floor(entry.contentRect.width));
      const h = Math.max(400, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      requestRender();
    });
    ro.observe(container);

    // Kick initial draw
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.removeEventListener('change', requestRender);
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();

      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) {
          (obj as THREE.Mesh).geometry.dispose();
        }
        const mat = (obj as THREE.Mesh).material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else if (mat) {
          mat.dispose();
        }
      });

      gridTexture.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [allBlocks, clusters, deptRows, districts, graphMode]);

  const activeModeMeta = MODE_TABS.find((m) => m.id === graphMode) ?? MODE_TABS[0];
  const presets = MODE_PRESETS[graphMode];

  return (
    <div
      className={
        cinemaFullscreen
          ? 'fixed inset-0 z-50 h-screen w-screen overflow-hidden bg-[#F7F5EE]'
          : 'relative h-[calc(100vh-7rem)] min-h-[560px] w-full overflow-hidden rounded-2xl border border-[#DDD7C8] bg-[#F7F5EE] shadow-sm dark:border-[#1E3B42]'
      }
    >
      {/* Three.js Canvas Mount */}
      <div
        ref={containerRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
        aria-label="Interactive JanSetu MP 3D Graphs Studio"
      />

      {webglError && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#FAF8F3]/95 p-6 text-center">
          <div className="civic-card max-w-md rounded-xl p-6">
            <h3 className="font-display text-base font-bold text-[#0B2545]">
              3D WebGL View Unavailable in This Browser Context
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-[#475569]">
              {webglError} All department analytics, district maps, and cluster tables remain fully accessible in the 2D Analytics &amp; Maps modules.
            </p>
          </div>
        </div>
      )}

      {/* Top-Left Floating Graph Selector & Header (Solid opaque surface, ZERO backdrop-filter over WebGL) */}
      <div className="absolute top-3 left-3 z-10 flex max-w-[calc(100%-6rem)] flex-col gap-2">
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#DDD7C8] bg-[#FAF8F3] p-1.5 shadow-sm">
          {MODE_TABS.map((mode) => {
            const Icon = mode.icon;
            const isActive = graphMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setGraphMode(mode.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-[#0F353A] text-white shadow-xs'
                    : 'text-[#142A2E] hover:bg-[#EFECE3]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>

        <div className="pointer-events-none hidden rounded-xl border border-[#DDD7C8] bg-[#FAF8F3] px-3 py-1.5 shadow-2xs sm:block">
          <div className="text-[11px] font-medium text-[#4F5D5A]">
            {activeModeMeta.shortDesc} ·{' '}
            <span
              className={`font-mono font-semibold ${
                dataMode === 'real' ? 'text-[#15803D]' : 'text-[#D9823B]'
              }`}
            >
              {dataMode === 'real' ? 'REAL DATA' : 'DEMO DATA'}
            </span>
          </div>
        </div>
      </div>

      {/* Top-Right Fullscreen Cinema Toggle (Zero backdrop-filter) */}
      <button
        type="button"
        onClick={() => setCinemaFullscreen((v) => !v)}
        title={cinemaFullscreen ? 'Exit Full-Screen 3D View' : 'Expand Full-Screen 3D View'}
        className="absolute top-3 right-3 z-10 inline-flex items-center gap-1.5 rounded-2xl border border-[#DDD7C8] bg-[#FAF8F3] px-3.5 py-2 text-xs font-semibold text-[#0F353A] shadow-sm hover:bg-[#EFECE3]"
      >
        {cinemaFullscreen ? (
          <>
            <Minimize2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Exit Full Screen</span>
          </>
        ) : (
          <>
            <Maximize2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Full Screen</span>
          </>
        )}
      </button>

      {/* Collapsible Bottom Dock (<= 15% height, solid opaque bg, ZERO backdrop-filter) */}
      <div className="absolute right-3 bottom-3 left-3 z-10 rounded-2xl border border-[#DDD7C8] bg-[#FAF8F3] shadow-md">
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectPreset(preset)}
                className={`rounded-xl px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activePresetId === preset.id
                    ? 'bg-[#1B6B46] text-white'
                    : 'bg-[#EFECE3] text-[#142A2E] hover:bg-[#E5E0D5]'
                }`}
              >
                {preset.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleSelectPreset(presets[0])}
              title="Reset camera angle"
              className="rounded-xl border border-[#DDD7C8] bg-white p-1.5 text-[#142A2E] hover:bg-[#EFECE3]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 text-xs sm:flex">
              <span className="rounded-lg bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#1B6B46]">
                {selectedItem.badge}
              </span>
              <span className="font-bold text-[#0F353A]">{selectedItem.title}</span>
              {selectedItem.clusterId && (
                <button
                  type="button"
                  onClick={() => onInspectCluster(selectedItem.clusterId!)}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#0F353A] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#1B6B46]"
                >
                  <span>Inspect</span>
                  <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setHudCollapsed((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl border border-[#DDD7C8] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#142A2E] hover:bg-[#EFECE3]"
            >
              <span>{hudCollapsed ? 'Details' : 'Minimize'}</span>
              {hudCollapsed ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>
          </div>
        </div>

        {!hudCollapsed && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EAE5D8] px-3.5 py-2 text-xs text-[#4F5D5A]">
            <p className="min-w-0 flex-1 truncate">{selectedItem.subtitle}</p>
            <div className="flex items-center gap-4 font-mono text-[11px] tabular-nums shrink-0">
              <span>
                {selectedItem.stat1Label}:{' '}
                <strong className="text-[#0F353A]">{selectedItem.stat1Val}</strong>
              </span>
              <span>
                {selectedItem.stat2Label}:{' '}
                <strong className="text-[#B54747]">{selectedItem.stat2Val}</strong>
              </span>
              <span>
                {selectedItem.stat3Label}:{' '}
                <strong className="text-[#1B6B46]">{selectedItem.stat3Val}</strong>
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
