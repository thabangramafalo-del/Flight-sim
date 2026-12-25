import * as THREE from 'three';

export interface TrafficAircraftHandle {
  group: THREE.Group;
  strobeMesh: THREE.Mesh;
  leftNav: THREE.Mesh;
  rightNav: THREE.Mesh;
  conflictHalo: THREE.Mesh;
  dispose: () => void;
}

const LIVERY_TAIL_COLORS: Record<string, number> = {
  'SAA 412': 0x1e3a8a,
  'COMAIR 108': 0x0284c7,
  'SAFAIR 225': 0xec4899,
};

/**
 * Composite multi-part Airbus-style narrowbody airliner oriented pointing toward +Z
 * (forward nose at +Z, right wing at -X in right-handed Three.js space).
 */
export function createTrafficAircraft(callsign: string): TrafficAircraftHandle {
  const group = new THREE.Group();
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geos.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    mats.push(m);
    return m;
  };

  const bodyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3, metalness: 0.2 })
  );
  const darkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.55 })
  );
  const tailMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: LIVERY_TAIL_COLORS[callsign] ?? 0x0ea5e9,
      roughness: 0.35,
      metalness: 0.25,
    })
  );

  // Fuselage (length ~36m, radius ~2.0m)
  const fuselage = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.0, 2.0, 29, 10)), bodyMat);
  fuselage.rotation.x = Math.PI / 2;
  group.add(fuselage);

  // Nose cone (+Z)
  const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.0, 5.5, 10)), bodyMat);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 17.25;
  group.add(nose);

  // Cockpit windshield stripe
  const cockpit = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.7, 1.4)), darkMat);
  cockpit.position.set(0, 1.25, 14.5);
  group.add(cockpit);

  // Tail cone (-Z)
  const tailCone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(2.0, 6.2, 10)), bodyMat);
  tailCone.rotation.x = -Math.PI / 2;
  tailCone.position.z = -17.6;
  group.add(tailCone);

  // Main wings (~34m span)
  const leftWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 0.45, 4.6)), bodyMat);
  leftWing.position.set(8.2, -0.4, 0.8);
  leftWing.rotation.y = -0.28;
  group.add(leftWing);

  const rightWing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 0.45, 4.6)), bodyMat);
  rightWing.position.set(-8.2, -0.4, 0.8);
  rightWing.rotation.y = 0.28;
  group.add(rightWing);

  // Wingtip winglets
  const wingletL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 2.2, 1.8)), tailMat);
  wingletL.position.set(16.2, 0.65, -1.5);
  group.add(wingletL);
  const wingletR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 2.2, 1.8)), tailMat);
  wingletR.position.set(-16.2, 0.65, -1.5);
  group.add(wingletR);

  // Twin underwing engines
  const engGeo = trackGeo(new THREE.CylinderGeometry(1.05, 0.95, 3.6, 8));
  engGeo.rotateX(Math.PI / 2);
  const engL = new THREE.Mesh(engGeo, darkMat);
  engL.position.set(6.4, -1.5, 2.2);
  group.add(engL);
  const engR = new THREE.Mesh(engGeo, darkMat);
  engR.position.set(-6.4, -1.5, 2.2);
  group.add(engR);

  // Vertical stabilizer fin & horizontal stabilizers
  const fin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 6.2, 5.2)), tailMat);
  fin.position.set(0, 3.6, -15.4);
  fin.rotation.x = -0.28;
  group.add(fin);

  const hStab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(11.6, 0.35, 2.8)), bodyMat);
  hStab.position.set(0, 0.8, -16.2);
  group.add(hStab);

  // Navigation lights (Left/Port = Red at +X, Right/Starboard = Green at -X)
  const navGeo = trackGeo(new THREE.SphereGeometry(0.85, 6, 6));
  const leftNav = new THREE.Mesh(navGeo, trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 })));
  leftNav.position.set(16.5, 0.2, -1.5);
  group.add(leftNav);

  const rightNav = new THREE.Mesh(navGeo, trackMat(new THREE.MeshBasicMaterial({ color: 0x22c55e })));
  rightNav.position.set(-16.5, 0.2, -1.5);
  group.add(rightNav);

  // Top white anti-collision strobe
  const strobeMesh = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(1.15, 6, 6)),
    trackMat(new THREE.MeshBasicMaterial({ color: 0xffffff }))
  );
  strobeMesh.position.set(0, 2.4, 2.0);
  group.add(strobeMesh);

  // Subtle amber conflict ring (visible only when TCAS conflict is active)
  const conflictHalo = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(19, 22, 16)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.78,
      })
    )
  );
  conflictHalo.visible = false;
  group.add(conflictHalo);

  const dispose = () => {
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  };

  return { group, strobeMesh, leftNav, rightNav, conflictHalo, dispose };
}
