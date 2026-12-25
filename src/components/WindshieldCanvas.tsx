import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { AirportInfo } from '../utils/airports';
import { AirportWeather } from '../utils/weather';
import { AiTrafficPlane } from '../utils/traffic';
import { BIOME_PALETTES, createSkyTexture } from './three/biomes';
import { BuiltAirport, buildAirportScene } from './three/airportBuilder';
import { TrafficAircraftHandle, createTrafficAircraft } from './three/trafficMesh';

export interface WindshieldCanvasProps {
  pitch: number; // deg (+ nose up)
  roll: number; // deg (+ bank right)
  heading: number; // deg 0-359
  speed: number; // kt
  altitude: number; // ft MSL
  aglFt: number; // ft AGL
  distanceNm: number; // NM to arrival
  crossTrackNm: number; // NM right of arrival centerline
  depLocalX: number; // m right of departure centerline
  depLocalZ: number; // m ahead of departure threshold
  depAirport: AirportInfo;
  arrAirport: AirportInfo;
  isFullWindow?: boolean;
  pushbackActive?: boolean;
  wxOverlay?: boolean;
  landingLightsOn?: boolean;
  verticalSpeed?: number;
  weather?: AirportWeather;
  aiTraffic?: AiTrafficPlane[];
}

const toWorldX = (simX: number) => -simX;

function detectSoftwareWebGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const rendererStr = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software|Mesa/i.test(rendererStr);
  } catch {
    return false;
  }
}

export const WindshieldCanvas: React.FC<WindshieldCanvasProps> = (props) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const mountRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef(props);

  // Direct DOM refs for 60 FPS HUD/wiper updates without triggering React re-renders
  const wiperRef = useRef<SVGGElement>(null);
  const airportBadgeRef = useRef<HTMLDivElement>(null);
  const pushbackBadgeRef = useRef<HTMLDivElement>(null);
  const papiBoxRef = useRef<HTMLDivElement>(null);
  const papiLabelRef = useRef<HTMLSpanElement>(null);
  const papiDotRefs = useRef<Array<HTMLSpanElement | null>>([null, null, null, null]);
  const telemetryRef = useRef<HTMLDivElement>(null);

  const smoothRef = useRef({
    pitch: props.pitch,
    roll: props.roll,
    heading: props.heading,
    aglFt: props.aglFt,
    distanceNm: props.distanceNm,
    crossTrackNm: props.crossTrackNm,
    depLocalX: props.depLocalX,
    depLocalZ: props.depLocalZ,
    speed: props.speed,
  });

  useEffect(() => {
    targetRef.current = props;
  }, [props]);

  useEffect(() => {
    const container = containerRef.current;
    const mount = mountRef.current;
    if (!container || !mount) return;

    // 1. WebGL Renderer with software-GL cost guard
    const tempCanvas = document.createElement('canvas');
    const probeGl = tempCanvas.getContext('webgl2') || tempCanvas.getContext('webgl');
    const isSoftwareGl = probeGl ? detectSoftwareWebGL(probeGl) : false;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    mount.appendChild(renderer.domElement);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    // 2. Scene, Camera, Fog, PMREM Environment
    const scene = new THREE.Scene();
    const fog = new THREE.FogExp2(0xdbe7f0, 0.00012);
    scene.fog = fog;

    const camera = new THREE.PerspectiveCamera(54, 16 / 9, 0.8, 28000);
    camera.rotation.order = 'YXZ';

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;

    // 3. Lighting (Hemisphere + Warm Key Sun + Subtle Fill)
    const hemiLight = new THREE.HemisphereLight(0xa7d2f5, 0x6f6538, 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff5e0, 1.45);
    sunLight.position.set(1400, 1800, 1200);
    if (!isSoftwareGl) {
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.set(1024, 1024);
      sunLight.shadow.camera.near = 100;
      sunLight.shadow.camera.far = 6500;
      sunLight.shadow.camera.left = -450;
      sunLight.shadow.camera.right = 450;
      sunLight.shadow.camera.top = 450;
      sunLight.shadow.camera.bottom = -450;
      sunLight.shadow.bias = -0.0005;
    }
    scene.add(sunLight);

    // 4. Sky Dome (follows camera position)
    const skyGeo = new THREE.SphereGeometry(20000, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    });
    const skyMesh = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyMesh);
    let currentSkyTex: THREE.CanvasTexture | null = null;

    // 5. Drifting 3D Cloud Clusters (InstancedMesh)
    const cloudCount = 26;
    const cloudGeo = new THREE.DodecahedronGeometry(1, 0);
    cloudGeo.scale(2.8, 0.55, 1.8);
    const cloudMat = new THREE.MeshBasicMaterial({
      color: 0xf4f8ff,
      transparent: true,
      opacity: 0.55,
      fog: true,
    });
    const cloudInst = new THREE.InstancedMesh(cloudGeo, cloudMat, cloudCount);
    cloudInst.frustumCulled = false;
    const cloudSeeds = Array.from({ length: cloudCount }, (_, i) => ({
      baseX: Math.sin(i * 2.39996) * (2400 + (i % 5) * 1650),
      baseZ: Math.cos(i * 2.39996) * (2400 + (i % 4) * 1850) + 1200,
      altY: 420 + (i % 5) * 340,
      scale: 95 + (i % 4) * 58,
      speed: 8 + (i % 3) * 5,
    }));
    scene.add(cloudInst);

    // 6. 3D Rain Streak Particle System (camera-relative)
    const rainCount = 220;
    const rainPositions = new Float32Array(rainCount * 2 * 3);
    const rainOffsets = Array.from({ length: rainCount }, (_, i) => ({
      x: ((i * 19.37) % 140) - 70,
      y: ((i * 11.73) % 80) - 25,
      z: 6 + ((i * 29.11) % 95),
      speed: 75 + (i % 5) * 16,
    }));
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.42,
      fog: false,
    });
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.visible = false;
    rainLines.frustumCulled = false;
    scene.add(rainLines);

    // 7. Aircraft Landing-Light Ground Beam
    const beamGeo = new THREE.PlaneGeometry(52, 185);
    beamGeo.rotateX(-Math.PI / 2);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfff7d6,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    beamMesh.visible = false;
    scene.add(beamMesh);

    // 8. 3 AI Traffic Aircraft Multi-Part Models
    const trafficMap = new Map<string, TrafficAircraftHandle>();

    // Dynamic airport state
    let builtAirport: BuiltAirport | null = null;
    let builtAirportKey = '';

    const rebuildAirport = (airport: AirportInfo, isNight: boolean, isRaining: boolean) => {
      if (builtAirport) {
        scene.remove(builtAirport.group);
        builtAirport.dispose();
        builtAirport = null;
      }
      builtAirport = buildAirportScene(airport, maxAnisotropy, isNight);
      scene.add(builtAirport.group);

      const pal = builtAirport.palette || BIOME_PALETTES.highveld;
      if (currentSkyTex) currentSkyTex.dispose();
      currentSkyTex = createSkyTexture(pal, isNight, isRaining);
      skyMat.map = currentSkyTex;
      skyMat.needsUpdate = true;

      hemiLight.color.set(isNight ? 0x1e293b : isRaining ? 0x64748b : pal.hemiSky);
      hemiLight.groundColor.set(isNight ? 0x0f172a : pal.hemiGround);
      hemiLight.intensity = isNight ? 0.35 : isRaining ? 0.62 : 0.92;

      sunLight.color.set(isNight ? 0x94a3b8 : isRaining ? 0xcbd5e1 : pal.sunTint);
      sunLight.intensity = isNight ? 0.25 : isRaining ? 0.55 : 1.5;

      renderer.toneMappingExposure = isNight ? 0.92 : isRaining ? 0.9 : 1.04;
      builtAirportKey = `${airport.icao}:${airport.runwayLengthM}:${isNight ? 1 : 0}:${isRaining ? 1 : 0}`;
    };

    // Pre-allocated scratch objects for zero GC churn in loop
    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();
    const cRed = new THREE.Color(0xef4444);
    const cWhite = new THREE.Color(0xffffff);
    const cDimStrobe = new THREE.Color(0x8c7d65);
    const cGreen = new THREE.Color(0x22c55e);
    const cDimBeacon = new THREE.Color(0x1f2937);

    // Resize observer
    const handleResize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(280, Math.floor(rect.width));
      const h = Math.max(150, Math.floor(rect.height));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let prevTimeMs = performance.now();

    const glCtx = renderer.getContext();
    const isGl2 = typeof WebGL2RenderingContext !== 'undefined' && glCtx instanceof WebGL2RenderingContext;

    const scheduleNext = (cb: (now: number) => void) => {
      if (disposed) return;
      if (isSoftwareGl) {
        if (isGl2) {
          const sync = (glCtx as WebGL2RenderingContext).fenceSync(
            (glCtx as WebGL2RenderingContext).SYNC_GPU_COMMANDS_COMPLETE,
            0
          );
          glCtx.flush();
          timerId = window.setTimeout(() => {
            if (sync) (glCtx as WebGL2RenderingContext).deleteSync(sync);
            rafId = requestAnimationFrame(cb);
          }, 80);
        } else {
          timerId = window.setTimeout(() => {
            rafId = requestAnimationFrame(cb);
          }, 80);
        }
      } else {
        rafId = requestAnimationFrame(cb);
      }
    };

    const renderLoop = (nowMs: number) => {
      if (disposed) return;
      const dt = Math.min(0.1, Math.max(0.008, (nowMs - prevTimeMs) * 0.001));
      prevTimeMs = nowMs;
      const timeSec = nowMs * 0.001;

      const t = targetRef.current;
      const s = smoothRef.current;

      // Smoothly interpolate live flight attitude and position
      const k = Math.min(1, dt * 11);
      s.pitch += (t.pitch - s.pitch) * k;
      s.roll += (t.roll - s.roll) * k;
      s.aglFt += (t.aglFt - s.aglFt) * k;
      s.distanceNm += (t.distanceNm - s.distanceNm) * k;
      s.crossTrackNm += (t.crossTrackNm - s.crossTrackNm) * k;
      s.depLocalX += (t.depLocalX - s.depLocalX) * k;
      s.depLocalZ += (t.depLocalZ - s.depLocalZ) * k;
      s.speed += (t.speed - s.speed) * k;

      let hdgDelta = t.heading - s.heading;
      if (hdgDelta > 180) hdgDelta -= 360;
      if (hdgDelta < -180) hdgDelta += 360;
      s.heading = (s.heading + hdgDelta * k + 360) % 360;

      const isArrivalMode = s.distanceNm <= 20;
      const activeAirport = isArrivalMode ? t.arrAirport : t.depAirport;
      const wx = t.weather;
      const isNight = wx ? !wx.isDay : false;
      const isRaining = Boolean(t.wxOverlay || (wx && wx.rainMm > 0.2));
      const cloudFactor = wx ? Math.max(0.15, Math.min(1, wx.cloudCoverPct / 80)) : 0.48;
      const lowVisFactor = wx ? Math.max(0, Math.min(1, (9000 - wx.visibilityM) / 9000)) : 0;

      // Rebuild 3D airport only when airport / night / rain switches
      const nextKey = `${activeAirport.icao}:${activeAirport.runwayLengthM}:${isNight ? 1 : 0}:${isRaining ? 1 : 0}`;
      if (builtAirportKey !== nextKey || !builtAirport) {
        rebuildAirport(activeAirport, isNight, isRaining);
      }

      const pal = builtAirport!.palette;

      // Update live atmospheric fog from biome + weather visibility
      tmpColor.set(isNight ? '#0a1426' : isRaining ? '#8896a6' : pal.fogHex);
      fog.color.copy(tmpColor);
      const baseFog = pal.clearAir ? 0.00007 : pal.fogDensity;
      fog.density = baseFog + lowVisFactor * 0.00048 + (isRaining ? 0.00022 : 0);

      // Compute camera position in Three.js world space
      const aglM = Math.max(0, s.aglFt * 0.3048);
      const camY = aglM + 4.4;
      let simCamX = s.depLocalX;
      let simCamZ = s.depLocalZ;

      if (isArrivalMode) {
        const rawDistM = Math.max(0, s.distanceNm * 1852);
        const visualDistM =
          rawDistM <= 4200 ? rawDistM : 4200 + Math.min(5800, (rawDistM - 4200) * 0.24);
        simCamZ = -visualDistM;
        const rawCrossM = s.crossTrackNm * 1852;
        simCamX = rawDistM <= 4200 ? rawCrossM : rawCrossM * (visualDistM / Math.max(1, rawDistM));
      }

      const camWX = toWorldX(simCamX);
      camera.position.set(camWX, camY, simCamZ);

      let relYawDeg = s.heading - activeAirport.runwayHeading;
      if (relYawDeg > 180) relYawDeg -= 360;
      if (relYawDeg < -180) relYawDeg += 360;
      const yawRad = (relYawDeg * Math.PI) / 180;
      const pitchRad = (s.pitch * Math.PI) / 180;
      const rollRad = (s.roll * Math.PI) / 180;

      // Exact attitude convention for camera looking toward +Z
      camera.rotation.set(pitchRad, Math.PI - yawRad, -rollRad, 'YXZ');

      // Keep sky dome centered on camera
      skyMesh.position.set(camWX, camY, simCamZ);

      // Landing-light beam on tarmac/approach when low
      if (t.landingLightsOn && aglM < 42) {
        beamMesh.visible = true;
        beamMesh.position.set(
          camWX - Math.sin(yawRad) * 95,
          0.16,
          simCamZ + Math.cos(yawRad) * 95
        );
        beamMesh.rotation.y = -yawRad;
        beamMat.opacity = isNight ? 0.28 : 0.12;
      } else {
        beamMesh.visible = false;
      }

      // Animate Control Tower rotating green/white beacon
      if (builtAirport) {
        builtAirport.beaconGroup.rotation.y = timeSec * 2.2;
        const flashGreen = Math.floor(timeSec * 1.5) % 2 === 0;
        builtAirport.beaconGreenMat.color.copy(flashGreen ? cGreen : cDimBeacon);
        builtAirport.beaconWhiteMat.color.copy(flashGreen ? cDimBeacon : cWhite);

        // Animate windsock angle toward Open-Meteo wind direction
        if (wx) {
          const relWindRad = ((wx.windDirDeg - activeAirport.runwayHeading) * Math.PI) / 180;
          builtAirport.windsockCone.parent!.rotation.y = -relWindRad;
        }

        // ALS rabbit approach strobes (only visible on arrival side)
        builtAirport.alsCrossbarGroup.visible = isArrivalMode;
        if (isArrivalMode) {
          const strobePhase = Math.floor(timeSec * 9) % builtAirport.alsStrobeMats.length;
          for (let i = 0; i < builtAirport.alsStrobeMats.length; i++) {
            builtAirport.alsStrobeMats[i].color.copy(i === strobePhase ? cWhite : cDimStrobe);
          }
        }
      }

      // Update 4 PAPI lights based on live glideslope angle
      let papiWhites = 2;
      let papiStatus = 'ON 3° G/S';
      if (isArrivalMode && builtAirport) {
        const distToTdzM = Math.max(25, 280 - simCamZ);
        const visualGsDeg = (Math.atan2(aglM, distToTdzM) * 180) / Math.PI;
        if (visualGsDeg > 3.5) {
          papiWhites = 4;
          papiStatus = 'TOO HIGH';
        } else if (visualGsDeg > 3.2) {
          papiWhites = 3;
          papiStatus = 'SLIGHT HIGH';
        } else if (visualGsDeg >= 2.8) {
          papiWhites = 2;
          papiStatus = 'ON 3° G/S';
        } else if (visualGsDeg >= 2.5) {
          papiWhites = 1;
          papiStatus = 'SLIGHT LOW';
        } else {
          papiWhites = 0;
          papiStatus = 'TOO LOW';
        }
        builtAirport.papiGroup.visible = true;
        for (let i = 0; i < 4; i++) {
          builtAirport.papiMats[i].color.copy(i < papiWhites ? cWhite : cRed);
        }
      } else if (builtAirport) {
        builtAirport.papiGroup.visible = false;
      }

      // Animate drifting 3D cloud clusters (scaled by cloudCoverPct)
      cloudMat.color.setHex(isNight ? 0x243142 : isRaining ? 0x8b99ab : 0xf4f8ff);
      cloudMat.opacity = (isNight ? 0.34 : isRaining ? 0.72 : 0.56) * cloudFactor;
      const visibleClouds = Math.max(3, Math.round(cloudCount * cloudFactor));
      for (let i = 0; i < cloudCount; i++) {
        if (i >= visibleClouds) {
          dummy.scale.setScalar(0.001);
          dummy.position.set(0, -5000, 0);
        } else {
          const cs = cloudSeeds[i];
          const cx = ((cs.baseX + timeSec * cs.speed + 6000) % 12000) - 6000;
          dummy.position.set(cx, cs.altY + Math.min(2200, aglM * 0.45), cs.baseZ);
          dummy.rotation.set(0, i * 0.45, 0);
          dummy.scale.setScalar(cs.scale * (isRaining ? 1.25 : 1));
        }
        dummy.updateMatrix();
        cloudInst.setMatrixAt(i, dummy.matrix);
      }
      cloudInst.instanceMatrix.needsUpdate = true;

      // Animate 3D rain streaks around camera
      rainLines.visible = isRaining;
      if (isRaining) {
        const arr = rainGeo.attributes.position.array as Float32Array;
        const sinY = Math.sin(yawRad);
        const cosY = Math.cos(yawRad);
        for (let i = 0; i < rainCount; i++) {
          const r = rainOffsets[i];
          const dropY = ((r.y - timeSec * r.speed) % 80 + 80) % 80 - 25;
          const lx = r.x;
          const lz = r.z;
          // Transform streak into world ahead of camera
          const wx0 = camWX + lx * cosY - lz * sinY;
          const wz0 = simCamZ + lx * sinY + lz * cosY;
          const wy0 = camY + dropY;
          const base = i * 6;
          arr[base] = wx0;
          arr[base + 1] = wy0;
          arr[base + 2] = wz0;
          arr[base + 3] = wx0 + 0.35;
          arr[base + 4] = wy0 - 3.6;
          arr[base + 5] = wz0 - 0.5;
        }
        rainGeo.attributes.position.needsUpdate = true;
      }

      // Sync & animate 3 AI traffic aircraft as composite 3D models
      const activePlanes = t.aiTraffic || [];
      const seenIds = new Set<string>();
      const strobeOn = Math.floor(timeSec * 3.5) % 4 === 0;
      for (let i = 0; i < activePlanes.length; i++) {
        const p = activePlanes[i];
        seenIds.add(p.id);
        let handle = trafficMap.get(p.id);
        if (!handle) {
          handle = createTrafficAircraft(p.callsign);
          trafficMap.set(p.id, handle);
          scene.add(handle.group);
        }
        const px = toWorldX(p.xNm * 1852);
        const pz = p.zNm * 1852;
        const py = Math.max(2.2, (p.altitudeFt - activeAirport.elevationFt) * 0.3048);
        let pRelYaw = p.headingDeg - activeAirport.runwayHeading;
        if (pRelYaw > 180) pRelYaw -= 360;
        if (pRelYaw < -180) pRelYaw += 360;

        handle.group.position.set(px, py, pz);
        handle.group.rotation.y = (-pRelYaw * Math.PI) / 180;
        handle.strobeMesh.visible = strobeOn;
        handle.conflictHalo.visible = Boolean(p.conflict);
        if (p.conflict) {
          handle.conflictHalo.lookAt(camera.position);
        }
      }
      trafficMap.forEach((handle, id) => {
        if (!seenIds.has(id)) {
          scene.remove(handle.group);
          handle.dispose();
          trafficMap.delete(id);
        }
      });

      // Render 3D scene
      renderer.render(scene, camera);

      // Update lightweight DOM overlays without React re-renders
      if (wiperRef.current) {
        const wiperDeg = isRaining ? Math.sin(timeSec * 4.5) * 32 - 18 : -8;
        wiperRef.current.setAttribute('transform', `translate(440 458) rotate(${wiperDeg.toFixed(1)})`);
      }
      if (airportBadgeRef.current) {
        airportBadgeRef.current.textContent = `${activeAirport.icao} RWY ${activeAirport.runway} (${activeAirport.runwayLengthM}m) · ${activeAirport.biome.toUpperCase()}`;
      }
      if (pushbackBadgeRef.current) {
        pushbackBadgeRef.current.style.display = t.pushbackActive ? 'block' : 'none';
      }
      if (papiBoxRef.current) {
        papiBoxRef.current.style.display = isArrivalMode ? 'flex' : 'none';
        if (isArrivalMode && papiLabelRef.current) {
          papiLabelRef.current.textContent = papiStatus;
          papiLabelRef.current.style.color = papiWhites === 2 ? '#4ade80' : '#fbbf24';
          for (let i = 0; i < 4; i++) {
            const dot = papiDotRefs.current[i];
            if (dot) dot.style.backgroundColor = i < papiWhites ? '#ffffff' : '#ef4444';
          }
        }
      }
      if (telemetryRef.current) {
        telemetryRef.current.style.display = t.isFullWindow ? 'block' : 'none';
        if (t.isFullWindow) {
          telemetryRef.current.textContent =
            `SPD ${Math.round(t.speed)} KT  |  ALT ${Math.round(t.altitude)} FT  |  RA ${Math.round(t.aglFt)} FT  |  HDG ${String(Math.round(t.heading) % 360).padStart(3, '0')}°  |  DIST ${t.distanceNm.toFixed(1)} NM`;
        }
      }

      scheduleNext(renderLoop);
    };

    scheduleNext(renderLoop);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      ro.disconnect();

      if (builtAirport) {
        scene.remove(builtAirport.group);
        builtAirport.dispose();
      }
      trafficMap.forEach((h) => {
        scene.remove(h.group);
        h.dispose();
      });
      trafficMap.clear();

      if (currentSkyTex) currentSkyTex.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      beamGeo.dispose();
      beamMat.dispose();
      envTarget.dispose();
      roomEnv.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full bg-[#09121e] rounded-xl border border-[#2a323d] overflow-hidden shadow-inner"
    >
      {/* Isolated Three.js WebGL mount */}
      <div ref={mountRef} className="absolute inset-0" />

      {/* A320 Windshield Pillars, Glare Shield, Coaming & Animated Wiper (no backdrop-filter) */}
      <svg
        viewBox="0 0 1000 500"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 w-full h-full"
      >
        <defs>
          <linearGradient id="wsTopTint" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(12,18,28,0.44)" />
            <stop offset="100%" stopColor="rgba(12,18,28,0)" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="1000" height="110" fill="url(#wsTopTint)" />

        {/* Left & Right Pillars */}
        <polygon points="0,0 82,0 32,500 0,500" fill="#0f141b" stroke="#25303d" strokeWidth="2" />
        <polygon points="1000,0 918,0 968,500 1000,500" fill="#0f141b" stroke="#25303d" strokeWidth="2" />

        {/* Top Glare Shield Brow */}
        <path d="M0,0 L1000,0 L1000,28 Q500,8 0,28 Z" fill="#0d1218" />

        {/* Lower Dashboard Coaming */}
        <path d="M0,500 L0,458 Q500,428 1000,458 L1000,500 Z" fill="#11161e" stroke="#2a323d" strokeWidth="2" />

        {/* Animated Windshield Wiper */}
        <g ref={wiperRef} transform="translate(440 458) rotate(-8)">
          <line x1="0" y1="0" x2="-210" y2="-40" stroke="#1e293b" strokeWidth="6" strokeLinecap="round" />
          <line x1="-125" y1="-70" x2="-280" y2="-10" stroke="#475569" strokeWidth="3.2" strokeLinecap="round" />
        </g>
      </svg>

      {/* Lightweight HUD Chips (no backdrop-filter) */}
      <div
        ref={airportBadgeRef}
        className="pointer-events-none absolute top-2.5 left-[9.5%] px-2.5 py-1 rounded bg-[#090d12]/85 border border-[#2a323d] font-mono text-[10px] font-bold text-slate-200 tracking-tight"
      >
        {props.depAirport.icao} RWY {props.depAirport.runway} ({props.depAirport.runwayLengthM}m) · {props.depAirport.biome.toUpperCase()}
      </div>

      <div
        ref={pushbackBadgeRef}
        style={{ display: props.pushbackActive ? 'block' : 'none' }}
        className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 px-3 py-1 rounded bg-amber-600/95 font-mono text-[10px] font-bold text-white tracking-wider"
      >
        PUSHBACK ACTIVE
      </div>

      <div
        ref={papiBoxRef}
        style={{ display: 'none' }}
        className="pointer-events-none absolute top-2.5 right-[9.5%] items-center gap-1.5 px-2.5 py-1 rounded bg-[#090d12]/85 border border-[#2a323d] font-mono text-[10px] font-bold"
      >
        {[0, 1, 2, 3].map((i) => (
          <span
            key={i}
            ref={(el) => {
              papiDotRefs.current[i] = el;
            }}
            className="w-2 h-2 rounded-full inline-block"
            style={{ backgroundColor: i < 2 ? '#ffffff' : '#ef4444' }}
          />
        ))}
        <span ref={papiLabelRef} className="ml-1 text-emerald-400">
          ON 3° G/S
        </span>
      </div>

      <div
        ref={telemetryRef}
        style={{ display: props.isFullWindow ? 'block' : 'none' }}
        className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 px-4 py-1 rounded bg-[#090d12]/85 border border-[#2a323d] font-mono text-[11px] font-bold text-sky-400 whitespace-nowrap"
      />
    </div>
  );
};
