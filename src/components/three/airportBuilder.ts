import * as THREE from 'three';
import { AirportInfo } from '../../utils/airports';
import { BIOME_PALETTES, BiomePalette, createGroundTexture } from './biomes';
import {
  createConcreteApronTexture,
  createRunwayTextures,
  createTerminalFacadeTexture,
} from './airportTextures';

export interface BuiltAirport {
  group: THREE.Group;
  palette: BiomePalette;
  beaconGroup: THREE.Group;
  beaconGreenMat: THREE.MeshBasicMaterial;
  beaconWhiteMat: THREE.MeshBasicMaterial;
  alsStrobeMats: THREE.MeshBasicMaterial[];
  alsCrossbarGroup: THREE.Group;
  papiMats: THREE.MeshBasicMaterial[];
  papiGroup: THREE.Group;
  windsockCone: THREE.Mesh;
  dispose: () => void;
}

/** Converts simulator lateral offset (right = +simX) to Three.js right-handed X when looking down +Z */
const toWorldX = (simX: number) => -simX;

function seededRand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildAirportScene(
  airport: AirportInfo,
  maxAnisotropy: number,
  isNight: boolean
): BuiltAirport {
  const group = new THREE.Group();
  const palette = BIOME_PALETTES[airport.biome] || BIOME_PALETTES.highveld;
  const rwyLen = airport.runwayLengthM;
  const rwyW = airport.isBushStrip ? 32 : 48; // full width in meters
  const halfW = rwyW / 2;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // Helper to lay a flat horizontal rectangle oriented upright when viewed from -Z toward +Z
  const makeFlatPlane = (w: number, l: number) => {
    const geo = trackGeo(new THREE.PlaneGeometry(w, l));
    geo.rotateX(-Math.PI / 2);
    geo.rotateY(Math.PI);
    return geo;
  };

  // =====================================
  // 1. VAST TERRAIN & INSTANCED DIRT PATCHES
  // =====================================
  const groundTex = trackTex(createGroundTexture(palette));
  groundTex.anisotropy = Math.min(4, maxAnisotropy);
  const groundGeo = trackGeo(new THREE.PlaneGeometry(26000, 26000));
  groundGeo.rotateX(-Math.PI / 2);
  const groundMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: groundTex,
      roughness: 0.96,
      metalness: 0.0,
    })
  );
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.position.y = -0.05;
  groundMesh.receiveShadow = true;
  group.add(groundMesh);

  // Scattered red laterite / ochre dirt patches (InstancedMesh)
  const rng = seededRand(
    airport.icao.split('').reduce((a, c) => a * 31 + c.charCodeAt(0), 7) + rwyLen
  );
  const patchCount = 46;
  const patchGeo = trackGeo(new THREE.CircleGeometry(1, 9));
  patchGeo.rotateX(-Math.PI / 2);
  const patchMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.dirtPatch,
      roughness: 0.98,
      metalness: 0,
      transparent: true,
      opacity: 0.65,
    })
  );
  const dirtInst = new THREE.InstancedMesh(patchGeo, patchMat, patchCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < patchCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    const simX = side * (120 + rng() * 1400);
    const z = -1200 + rng() * (rwyLen + 2600);
    const rx = 38 + rng() * 110;
    const rz = 46 + rng() * 140;
    dummy.position.set(toWorldX(simX), 0.01, z);
    dummy.rotation.set(0, rng() * Math.PI, 0);
    dummy.scale.set(rx, 1, rz);
    dummy.updateMatrix();
    dirtInst.setMatrixAt(i, dummy.matrix);
  }
  dirtInst.instanceMatrix.needsUpdate = true;
  dirtInst.computeBoundingSphere();
  group.add(dirtInst);

  // =====================================
  // 2. OCEAN COASTLINE (FACT / FALE / DNMM)
  // =====================================
  if (airport.hasCoastline) {
    const seaGeo = trackGeo(new THREE.PlaneGeometry(14000, 26000));
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: isNight ? 0x0a2740 : 0x156499,
        roughness: 0.22,
        metalness: 0.28,
      })
    );
    const seaMesh = new THREE.Mesh(seaGeo, seaMat);
    // Placed off to the right side of the runway (simX > 480)
    seaMesh.position.set(toWorldX(7480), 0.06, 2000);
    group.add(seaMesh);

    const foamGeo = trackGeo(new THREE.PlaneGeometry(52, 26000));
    foamGeo.rotateX(-Math.PI / 2);
    const foamMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: isNight ? 0x64748b : 0xdbeafe,
        transparent: true,
        opacity: 0.6,
      })
    );
    const foam = new THREE.Mesh(foamGeo, foamMat);
    foam.position.set(toWorldX(480), 0.1, 2000);
    group.add(foam);
  }

  // =====================================
  // 3. DISTANT HORIZON MOUNTAINS + TABLE MOUNTAIN (FACT)
  // =====================================
  const ringCount = 34;
  const hillGeo = trackGeo(new THREE.ConeGeometry(1, 1, 7));
  const hillMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.hillFar,
      roughness: 0.94,
      metalness: 0,
      flatShading: true,
    })
  );
  const hillInst = new THREE.InstancedMesh(hillGeo, hillMat, ringCount);
  const mult =
    airport.biome === 'plateau' ? 1.75 : airport.biome === 'desert' ? 0.55 : airport.biome === 'fynbos' ? 1.25 : 1.0;

  for (let i = 0; i < ringCount; i++) {
    const angle = (i / ringCount) * Math.PI * 2;
    const dist = 6200 + rng() * 2600;
    const h = (180 + rng() * 340) * mult;
    const rad = 520 + rng() * 680;
    dummy.position.set(Math.sin(angle) * dist, h * 0.42 - 12, Math.cos(angle) * dist + rwyLen * 0.35);
    dummy.rotation.set(0, rng() * Math.PI, 0);
    dummy.scale.set(rad, h, rad * (0.75 + rng() * 0.5));
    dummy.updateMatrix();
    hillInst.setMatrixAt(i, dummy.matrix);
  }
  hillInst.instanceMatrix.needsUpdate = true;
  hillInst.computeBoundingSphere();
  group.add(hillInst);

  // Iconic flat-topped Table Mountain silhouette for Cape Town (FACT)
  if (airport.hasTableMountain) {
    const tmGroup = new THREE.Group();
    const tmMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: isNight ? 0x263242 : 0x526378,
        roughness: 0.92,
        flatShading: true,
      })
    );
    const mainMesa = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(780, 1380, 620, 6)), tmMat);
    mainMesa.scale.set(1.6, 1.0, 0.72);
    mainMesa.position.y = 290;
    tmGroup.add(mainMesa);

    const devilsPeak = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(540, 560, 6)), tmMat);
    devilsPeak.position.set(-1250, 260, 80);
    tmGroup.add(devilsPeak);

    const lionsHead = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(340, 420, 6)), tmMat);
    lionsHead.position.set(1300, 190, -120);
    tmGroup.add(lionsHead);

    // Position west-northwest (left-ahead) of RWY 01
    tmGroup.position.set(toWorldX(-2200), -20, 6200);
    tmGroup.rotation.y = 0.25;
    group.add(tmGroup);
  }

  // =====================================
  // 4. MAIN RUNWAY (SCALED, CRISP CANVAS TEXTURE)
  // =====================================
  const rwyTexSet = createRunwayTextures(
    airport.runway,
    airport.reciprocalRunway,
    rwyLen,
    Boolean(airport.isBushStrip),
    maxAnisotropy
  );
  trackTex(rwyTexSet.map);
  trackTex(rwyTexSet.roughnessMap);

  const rwyGeo = makeFlatPlane(rwyW, rwyLen);
  const rwyMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: rwyTexSet.map,
      roughnessMap: rwyTexSet.roughnessMap,
      roughness: 0.88,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  const rwyMesh = new THREE.Mesh(rwyGeo, rwyMat);
  rwyMesh.position.set(0, 0.04, rwyLen / 2);
  rwyMesh.receiveShadow = true;
  group.add(rwyMesh);

  // =====================================
  // 5. PARALLEL RUNWAY (FAOR, HECA)
  // =====================================
  if (airport.hasParallelRunway) {
    const pLen = rwyLen * 0.92;
    const pRwyTex = createRunwayTextures(
      airport.runway.replace('L', 'R').replace('C', 'L'),
      airport.reciprocalRunway.replace('R', 'L').replace('C', 'R'),
      pLen,
      false,
      maxAnisotropy
    );
    trackTex(pRwyTex.map);
    trackTex(pRwyTex.roughnessMap);
    const pGeo = makeFlatPlane(44, pLen);
    const pMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: pRwyTex.map,
        roughnessMap: pRwyTex.roughnessMap,
        roughness: 0.9,
        metalness: 0.04,
      })
    );
    const pMesh = new THREE.Mesh(pGeo, pMat);
    pMesh.position.set(toWorldX(225), 0.03, pLen / 2);
    pMesh.receiveShadow = true;
    group.add(pMesh);
  }

  // =====================================
  // 6. CONCRETE APRON, TAXIWAY, CONNECTOR & HOLD-SHORT LINES
  // =====================================
  const apronTex = trackTex(createConcreteApronTexture(Boolean(airport.isBushStrip), maxAnisotropy));
  const apronMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: apronTex,
      roughness: 0.9,
      metalness: 0.02,
    })
  );
  const taxiMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: airport.isBushStrip ? 0x574c3b : 0x353e47,
      roughness: 0.92,
      metalness: 0.02,
    })
  );

  // Apron on left side (simX -175..-35, z -280..45)
  const apronMesh = new THREE.Mesh(makeFlatPlane(140, 325), apronMat);
  apronMesh.position.set(toWorldX(-105), 0.02, -117.5);
  apronMesh.receiveShadow = true;
  group.add(apronMesh);

  // Parallel taxiway running along left of main runway
  const ptwLen = rwyLen + 180;
  const ptwMesh = new THREE.Mesh(makeFlatPlane(26, ptwLen), taxiMat);
  ptwMesh.position.set(toWorldX(-62), 0.025, rwyLen / 2 - 90);
  ptwMesh.receiveShadow = true;
  group.add(ptwMesh);

  // Threshold & midfield taxi connectors
  const makeConnector = (zCenter: number, angleY: number, len = 66) => {
    const conn = new THREE.Mesh(makeFlatPlane(len, 22), taxiMat);
    conn.position.set(toWorldX(-36), 0.026, zCenter);
    conn.rotation.y = angleY;
    conn.receiveShadow = true;
    group.add(conn);
  };
  makeConnector(-8, 0.25, 62);
  makeConnector(Math.min(rwyLen * 0.45, 1100), 0, 56);
  if (rwyLen > 1800) makeConnector(rwyLen - 80, -0.15, 60);

  // Yellow taxiway centerline & Hold-Short bars
  const yellowMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  const clBar = new THREE.Mesh(makeFlatPlane(1.2, rwyLen + 100), yellowMat);
  clBar.position.set(toWorldX(-62), 0.06, rwyLen / 2 - 50);
  group.add(clBar);

  // Hold-short double solid bars at threshold entry
  const hsSolid1 = new THREE.Mesh(makeFlatPlane(1.2, 22), yellowMat);
  hsSolid1.rotation.y = Math.PI / 2;
  hsSolid1.position.set(toWorldX(-36), 0.07, -14);
  group.add(hsSolid1);
  const hsSolid2 = new THREE.Mesh(makeFlatPlane(1.2, 22), yellowMat);
  hsSolid2.rotation.y = Math.PI / 2;
  hsSolid2.position.set(toWorldX(-36), 0.07, -17);
  group.add(hsSolid2);

  // =====================================
  // 7. MODULAR AIRPORT ARCHITECTURE (HUB vs BUSH STRIP)
  // =====================================
  const concreteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xc8d0d8, roughness: 0.85, metalness: 0.05 })
  );
  const steelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.65 })
  );
  const roofDarkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x263140, roughness: 0.72, metalness: 0.25 })
  );

  if (airport.isBushStrip) {
    // Tin-roof bush terminal composite group
    const bushTerm = new THREE.Group();
    const wallMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb9a282, roughness: 0.92, metalness: 0 })
    );
    const tinMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0x7c8690, roughness: 0.48, metalness: 0.58 })
    );
    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(20, 6.2, 38)), wallMat);
    base.position.y = 3.1;
    base.castShadow = true;
    bushTerm.add(base);

    const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(27, 0.9, 44)), tinMat);
    roof.position.set(-1.5, 6.7, 0);
    roof.rotation.z = 0.08;
    bushTerm.add(roof);

    // Veranda support posts facing apron
    for (let z = -17; z <= 17; z += 8.5) {
      const post = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 6.3, 6)), steelMat);
      post.position.set(-12, 3.15, z);
      bushTerm.add(post);
    }

    bushTerm.position.set(toWorldX(-122), 0, -125);
    group.add(bushTerm);

    // Open-sided steel hangar composite group
    const hangar = new THREE.Group();
    const hRoof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 1.2, 32)), tinMat);
    hRoof.position.y = 9.4;
    hangar.add(hRoof);
    const hBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.2, 9.2, 32)), steelMat);
    hBack.position.set(11.4, 4.6, 0);
    hangar.add(hBack);
    const hSide1 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 9.2, 1.2)), steelMat);
    hSide1.position.set(0, 4.6, -15.4);
    hangar.add(hSide1);
    const hSide2 = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 9.2, 1.2)), steelMat);
    hSide2.position.set(0, 4.6, 15.4);
    hangar.add(hSide2);
    // Front corner columns
    [-14.5, 14.5].forEach((cz) => {
      const col = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 9.2, 1.1)), steelMat);
      col.position.set(-11, 4.6, cz);
      hangar.add(col);
    });
    hangar.position.set(toWorldX(-118), 0, -72);
    group.add(hangar);
  } else {
    // Major Hub Glass-and-Concrete Main Terminal composite group
    const termGroup = new THREE.Group();
    const facadeTex = trackTex(createTerminalFacadeTexture(maxAnisotropy));
    facadeTex.repeat.set(3, 1);
    const facadeMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: facadeTex,
        roughness: 0.35,
        metalness: 0.32,
        emissive: new THREE.Color(isNight ? 0xffe4b0 : 0x000000),
        emissiveIntensity: isNight ? 0.38 : 0,
      })
    );

    const plinth = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(46, 2.2, 118)), concreteMat);
    plinth.position.y = 1.1;
    termGroup.add(plinth);

    const mainHall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(42, 16, 112)), facadeMat);
    mainHall.position.y = 10.2;
    mainHall.castShadow = true;
    termGroup.add(mainHall);

    const roofSlab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(50, 1.9, 120)), roofDarkMat);
    roofSlab.position.y = 18.8;
    termGroup.add(roofSlab);

    const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(14, 0.8, 108)), concreteMat);
    canopy.position.set(-24, 14.5, 0);
    termGroup.add(canopy);

    // Rooftop HVAC & skylight units
    for (let z = -36; z <= 36; z += 24) {
      const hvac = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8, 2.4, 10)), concreteMat);
      hvac.position.set(4, 20.8, z);
      termGroup.add(hvac);
    }

    // Two articulated jetbridges reaching toward apron parking
    [-26, 22].forEach((jz) => {
      const bridge = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 3.6, 3.8)), concreteMat);
      bridge.position.set(-32, 5.4, jz);
      termGroup.add(bridge);
      const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 0.65, 5.4, 8)), steelMat);
      leg.position.set(-41, 2.7, jz);
      termGroup.add(leg);
    });

    termGroup.position.set(toWorldX(-136), 0, -110);
    group.add(termGroup);
  }

  // =====================================
  // 8. CONTROL TOWER + ROTATING GREEN/WHITE BEACON
  // =====================================
  const towerH = airport.isBushStrip ? 18 : 38;
  const towerGroup = new THREE.Group();

  const shaft = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(3.4, 5.0, towerH, 8)),
    concreteMat
  );
  shaft.position.y = towerH / 2;
  shaft.castShadow = true;
  towerGroup.add(shaft);

  const collar = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(7.2, 4.6, 3.0, 10)),
    steelMat
  );
  collar.position.y = towerH + 1.0;
  towerGroup.add(collar);

  const cabGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isNight ? 0xffe8b6 : 0x7dd3fc,
      roughness: 0.14,
      metalness: 0.5,
      emissive: new THREE.Color(isNight ? 0xffd580 : 0x38bdf8),
      emissiveIntensity: isNight ? 0.55 : 0.14,
    })
  );
  const cab = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(8.8, 7.0, 5.8, 10)),
    cabGlassMat
  );
  cab.position.y = towerH + 5.2;
  towerGroup.add(cab);

  const capRoof = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(9.6, 8.8, 1.5, 10)),
    roofDarkMat
  );
  capRoof.position.y = towerH + 8.6;
  towerGroup.add(capRoof);

  const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.35, 0.55, 6.5, 6)), steelMat);
  mast.position.y = towerH + 12.2;
  towerGroup.add(mast);

  // Rotating Green / White Airport Beacon
  const beaconGroup = new THREE.Group();
  beaconGroup.position.y = towerH + 15.8;
  const beaconGreenMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  const beaconWhiteMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const bGreen = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.15, 10, 10)), beaconGreenMat);
  bGreen.position.x = 1.4;
  beaconGroup.add(bGreen);
  const bWhite = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.15, 10, 10)), beaconWhiteMat);
  bWhite.position.x = -1.4;
  beaconGroup.add(bWhite);
  towerGroup.add(beaconGroup);

  towerGroup.position.set(toWorldX(-115), 0, airport.isBushStrip ? -34 : -22);
  group.add(towerGroup);

  // Animated Windsock near threshold
  const wsGroup = new THREE.Group();
  const wsPole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 7.5, 6)), concreteMat);
  wsPole.position.y = 3.75;
  wsGroup.add(wsPole);
  const windsockCone = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.75, 4.2, 8, 1, true)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide }))
  );
  windsockCone.rotation.z = Math.PI / 2;
  windsockCone.position.set(2.1, 7.2, 0);
  wsGroup.add(windsockCone);
  wsGroup.position.set(toWorldX(-38), 0, 140);
  group.add(wsGroup);

  // =====================================
  // 9. INSTANCED RUNWAY & TAXIWAY LIGHTING
  // =====================================
  const edgeStep = 100;
  const numRows = Math.floor(rwyLen / edgeStep) + 1;
  const rwyLightCount = numRows * 3 + 8; // Left edge + Right edge + Centerline + threshold wing bars
  const bulbGeo = trackGeo(new THREE.SphereGeometry(isNight ? 1.1 : 0.72, 6, 6));
  const bulbMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const rwyLightsInst = new THREE.InstancedMesh(bulbGeo, bulbMat, rwyLightCount);

  const cWhite = new THREE.Color(0xfffbe0);
  const cGreen = new THREE.Color(0x22c55e);
  const cRed = new THREE.Color(0xef4444);
  const cAmber = new THREE.Color(0xfbbf24);

  let lIdx = 0;
  for (let row = 0; row < numRows; row++) {
    const z = Math.min(rwyLen, row * edgeStep);
    const isStart = row === 0;
    const isEnd = z > rwyLen - 120;
    const isCaution = !isEnd && z > rwyLen - 600;
    const edgeColor = isStart ? cGreen : isEnd ? cRed : isCaution ? cAmber : cWhite;

    // Left edge
    dummy.position.set(toWorldX(-halfW - 2.4), 0.75, z);
    dummy.scale.setScalar(1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    rwyLightsInst.setMatrixAt(lIdx, dummy.matrix);
    rwyLightsInst.setColorAt(lIdx++, edgeColor);

    // Right edge
    dummy.position.set(toWorldX(halfW + 2.4), 0.75, z);
    dummy.updateMatrix();
    rwyLightsInst.setMatrixAt(lIdx, dummy.matrix);
    rwyLightsInst.setColorAt(lIdx++, edgeColor);

    // Centerline flush light
    dummy.position.set(0, 0.25, z);
    dummy.scale.setScalar(0.75);
    dummy.updateMatrix();
    rwyLightsInst.setMatrixAt(lIdx, dummy.matrix);
    rwyLightsInst.setColorAt(lIdx++, isEnd ? cRed : cWhite);
  }

  // Green threshold wing bar lights
  [-halfW - 14, -halfW - 9, -halfW - 5, -halfW - 2, halfW + 2, halfW + 5, halfW + 9, halfW + 14].forEach(
    (sx) => {
      if (lIdx >= rwyLightCount) return;
      dummy.position.set(toWorldX(sx), 0.9, -4);
      dummy.scale.setScalar(1.2);
      dummy.updateMatrix();
      rwyLightsInst.setMatrixAt(lIdx, dummy.matrix);
      rwyLightsInst.setColorAt(lIdx++, cGreen);
    }
  );
  rwyLightsInst.count = lIdx;
  rwyLightsInst.instanceMatrix.needsUpdate = true;
  if (rwyLightsInst.instanceColor) rwyLightsInst.instanceColor.needsUpdate = true;
  rwyLightsInst.computeBoundingSphere();
  group.add(rwyLightsInst);

  // Blue taxiway edge lights (InstancedMesh)
  const taxiLightZCount = Math.min(28, Math.floor(rwyLen / 160) + 2);
  const taxiLightCount = taxiLightZCount * 2 + 8;
  const blueMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));
  const taxiLightsInst = new THREE.InstancedMesh(
    trackGeo(new THREE.SphereGeometry(0.62, 6, 6)),
    blueMat,
    taxiLightCount
  );
  let tIdx = 0;
  for (let i = 0; i < taxiLightZCount; i++) {
    const z = -150 + i * 160;
    if (z > rwyLen) break;
    [-76, -48].forEach((sx) => {
      if (tIdx >= taxiLightCount) return;
      dummy.position.set(toWorldX(sx), 0.5, z);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      taxiLightsInst.setMatrixAt(tIdx++, dummy.matrix);
    });
  }
  taxiLightsInst.count = tIdx;
  taxiLightsInst.instanceMatrix.needsUpdate = true;
  taxiLightsInst.computeBoundingSphere();
  group.add(taxiLightsInst);

  // =====================================
  // 10. ALS APPROACH STROBE SYSTEM & 4 PAPI LIGHTS
  // =====================================
  const alsCrossbarGroup = new THREE.Group();
  const alsStrobeMats: THREE.MeshBasicMaterial[] = [];
  const crossbarMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xfff0c4 }));

  for (let i = 0; i < 10; i++) {
    const z = -(10 - i) * 90;
    // White crossbar rail
    const bar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(i === 6 ? 34 : 20, 0.45, 0.6)), crossbarMat);
    bar.position.set(0, 1.1, z);
    alsCrossbarGroup.add(bar);

    // Sequenced "rabbit" strobe bulb
    const strobeMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffe4b5 }));
    alsStrobeMats.push(strobeMat);
    const strobe = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.45, 8, 8)), strobeMat);
    strobe.position.set(0, 1.9, z);
    alsCrossbarGroup.add(strobe);
  }
  group.add(alsCrossbarGroup);

  // 4 PAPI Light Units on left of touchdown zone (z = 280)
  const papiGroup = new THREE.Group();
  const papiMats: THREE.MeshBasicMaterial[] = [];
  const housingMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }));
  for (let i = 0; i < 4; i++) {
    const px = toWorldX(-35 - i * 6.8);
    const housing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 1.4, 2.4)), housingMat);
    housing.position.set(px, 0.9, 280);
    papiGroup.add(housing);

    const pMat = trackMat(new THREE.MeshBasicMaterial({ color: i < 2 ? 0xffffff : 0xef4444 }));
    papiMats.push(pMat);
    const lens = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.45, 8, 8)), pMat);
    lens.position.set(px, 1.4, 279.1);
    papiGroup.add(lens);
  }
  group.add(papiGroup);

  // =====================================
  // 11. INSTANCED LOW-POLY BIOME VEGETATION
  // =====================================
  const treeCount = airport.biome === 'desert' ? 55 : airport.isBushStrip ? 140 : 120;
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.75, 1, 6));
  trunkGeo.translate(0, 0.5, 0);
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: palette.treeTrunk, roughness: 0.95 })
  );

  let canopyGeo: THREE.BufferGeometry;
  if (palette.treeType === 'acacia') {
    canopyGeo = trackGeo(new THREE.CylinderGeometry(1.2, 0.75, 0.34, 7));
    canopyGeo.scale(1.65, 1, 1.65);
  } else if (palette.treeType === 'palm') {
    canopyGeo = trackGeo(new THREE.DodecahedronGeometry(1.0, 0));
    canopyGeo.scale(1.25, 0.58, 1.25);
  } else {
    canopyGeo = trackGeo(new THREE.DodecahedronGeometry(0.95, 0));
    canopyGeo.scale(1.1, 0.72, 1.1);
  }
  const canopyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true })
  );

  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const canopiesInst = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);

  const cCanA = new THREE.Color(palette.treeCanopy);
  const cCanB = new THREE.Color(palette.treeCanopyAlt);
  const cTemp = new THREE.Color();

  let placed = 0;
  for (let i = 0; i < treeCount * 2 && placed < treeCount; i++) {
    const side = rng() > 0.5 ? 1 : -1;
    const simX = side * (95 + rng() * 1150);
    const z = -900 + rng() * (rwyLen + 1800);

    // Keep clear of apron/terminal/tower/parallel runway
    if (simX < -25 && simX > -210 && z > -310 && z < 80) continue;
    if (airport.hasParallelRunway && simX > 160 && simX < 290 && z > -80 && z < rwyLen + 80) continue;
    if (airport.hasCoastline && simX > 430) continue;

    const scale = 0.75 + rng() * 1.15;
    const trunkH =
      palette.treeType === 'palm'
        ? 11 * scale
        : palette.treeType === 'acacia'
        ? 7.5 * scale
        : 2.2 * scale;

    dummy.position.set(toWorldX(simX), 0, z);
    dummy.rotation.set(0, rng() * Math.PI * 2, 0);
    dummy.scale.set(
      palette.treeType === 'scrub' ? 0.5 : scale,
      trunkH,
      palette.treeType === 'scrub' ? 0.5 : scale
    );
    dummy.updateMatrix();
    trunksInst.setMatrixAt(placed, dummy.matrix);

    const canopyY = palette.treeType === 'scrub' ? 1.8 * scale : trunkH;
    dummy.position.set(toWorldX(simX), canopyY, z);
    dummy.scale.setScalar(
      (palette.treeType === 'acacia' ? 4.2 : palette.treeType === 'palm' ? 3.5 : 2.9) * scale
    );
    dummy.updateMatrix();
    canopiesInst.setMatrixAt(placed, dummy.matrix);

    cTemp.copy(cCanA).lerp(cCanB, rng());
    canopiesInst.setColorAt(placed, cTemp);
    placed++;
  }
  trunksInst.count = placed;
  canopiesInst.count = placed;
  trunksInst.instanceMatrix.needsUpdate = true;
  canopiesInst.instanceMatrix.needsUpdate = true;
  if (canopiesInst.instanceColor) canopiesInst.instanceColor.needsUpdate = true;
  trunksInst.computeBoundingSphere();
  canopiesInst.computeBoundingSphere();

  if (palette.treeType !== 'scrub') {
    group.add(trunksInst);
  }
  group.add(canopiesInst);

  const dispose = () => {
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
    textures.forEach((t) => t.dispose());
  };

  return {
    group,
    palette,
    beaconGroup,
    beaconGreenMat,
    beaconWhiteMat,
    alsStrobeMats,
    alsCrossbarGroup,
    papiMats,
    papiGroup,
    windsockCone,
    dispose,
  };
}
