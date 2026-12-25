import { AirportInfo } from './airports';

export type TrafficState =
  | 'TAXIING'
  | 'HOLDING_SHORT'
  | 'TAKING_OFF'
  | 'CLIMBING'
  | 'CRUISING'
  | 'ON_FINAL'
  | 'LANDING';

export interface AiTrafficPlane {
  id: string;
  callsign: 'SAA 412' | 'COMAIR 108' | 'SAFAIR 225';
  state: TrafficState;
  /** Offset in NM right of active runway centerline */
  xNm: number;
  /** Offset in NM ahead of active runway threshold (negative = on approach) */
  zNm: number;
  altitudeFt: number;
  headingDeg: number;
  speedKt: number;
  /** True when aircraft is near/occupying the active runway */
  onRunway: boolean;
  /** True when aircraft is in conflict with player */
  conflict: boolean;
}

export function createInitialTraffic(dep: AirportInfo, arr: AirportInfo): AiTrafficPlane[] {
  return [
    {
      id: 'saa412',
      callsign: 'SAA 412',
      state: 'ON_FINAL',
      xNm: 0,
      zNm: -7.5,
      altitudeFt: dep.elevationFt + 2350,
      headingDeg: dep.runwayHeading,
      speedKt: 145,
      onRunway: false,
      conflict: false,
    },
    {
      id: 'comair108',
      callsign: 'COMAIR 108',
      state: 'CRUISING',
      xNm: 5.5,
      zNm: -18,
      altitudeFt: Math.max(dep.elevationFt + 6500, arr.elevationFt + 6500),
      headingDeg: (dep.runwayHeading + 345) % 360,
      speedKt: 265,
      onRunway: false,
      conflict: false,
    },
    {
      id: 'safair225',
      callsign: 'SAFAIR 225',
      state: 'TAXIING',
      xNm: -0.04,
      zNm: -0.15,
      altitudeFt: dep.elevationFt,
      headingDeg: (dep.runwayHeading + 20) % 360,
      speedKt: 16,
      onRunway: false,
      conflict: false,
    },
  ];
}

export function stepAiTraffic(
  planes: AiTrafficPlane[],
  dt: number,
  activeAirport: AirportInfo,
  playerDistNm: number,
  playerCrossTrackNm: number,
  playerAltFt: number,
  playerOnGround: boolean
): {
  planes: AiTrafficPlane[];
  runwayOccupiedBy: AiTrafficPlane | null;
  conflictPlane: AiTrafficPlane | null;
  separationNm: number;
  vertSepFt: number;
  nearMiss: boolean;
} {
  const playerZNm = playerDistNm <= 20 ? -playerDistNm : 0;
  const playerXNm = playerCrossTrackNm;
  let runwayOccupiedBy: AiTrafficPlane | null = null;
  let conflictPlane: AiTrafficPlane | null = null;
  let minSepNm = 999;
  let minVertFt = 99999;
  let nearMiss = false;

  const updated = planes.map((p) => {
    let { state, xNm, zNm, altitudeFt, headingDeg, speedKt } = p;
    const elev = activeAirport.elevationFt;
    const rwyHdg = activeAirport.runwayHeading;
    const rwyLenNm = activeAirport.runwayLengthM / 1852;
    const distStepNm = (speedKt / 3600) * dt;

    switch (state) {
      case 'TAXIING': {
        speedKt = 16;
        zNm += distStepNm * 0.65;
        xNm = -0.04;
        headingDeg = rwyHdg;
        if (zNm >= -0.02) {
          state = 'HOLDING_SHORT';
          speedKt = 0;
        }
        break;
      }
      case 'HOLDING_SHORT': {
        speedKt = 0;
        // Wait briefly then line up and take off if runway looks clear
        if (!runwayOccupiedBy && Math.random() < dt * 0.08) {
          state = 'TAKING_OFF';
          xNm = 0;
          zNm = 0;
          headingDeg = rwyHdg;
          speedKt = 40;
        }
        break;
      }
      case 'TAKING_OFF': {
        speedKt = Math.min(165, speedKt + 12 * dt);
        zNm += distStepNm;
        xNm = 0;
        headingDeg = rwyHdg;
        if (zNm >= rwyLenNm * 0.62) {
          state = 'CLIMBING';
        }
        break;
      }
      case 'CLIMBING': {
        speedKt = Math.min(250, speedKt + 6 * dt);
        zNm += distStepNm;
        xNm += Math.sin((12 * Math.PI) / 180) * distStepNm;
        altitudeFt += 1600 * (dt / 60);
        headingDeg = (rwyHdg + 12) % 360;
        if (altitudeFt >= elev + 12000 || zNm > 26) {
          state = 'CRUISING';
          headingDeg = (rwyHdg + 185) % 360;
          xNm = 6.5;
          zNm = 16;
        }
        break;
      }
      case 'CRUISING': {
        speedKt = 250;
        zNm -= distStepNm * 0.9;
        xNm += (3.5 - xNm) * 0.02 * dt;
        // Gentle descent back toward downwind / final entry
        altitudeFt = elev + 7500 + Math.sin(zNm * 0.15) * 1800;
        headingDeg = (rwyHdg + 180) % 360;
        if (zNm < -14) {
          state = 'ON_FINAL';
          xNm = 0;
          zNm = -12;
          altitudeFt = elev + 3600;
          headingDeg = rwyHdg;
          speedKt = 158;
        }
        break;
      }
      case 'ON_FINAL': {
        speedKt = Math.max(136, 158 - Math.max(0, 1 - Math.abs(zNm) / 12) * 22);
        zNm += distStepNm;
        xNm = 0;
        headingDeg = rwyHdg;
        altitudeFt = Math.max(elev, elev + Math.max(0, -zNm) * 315);
        if (zNm >= 0) {
          state = 'LANDING';
          altitudeFt = elev;
        }
        break;
      }
      case 'LANDING': {
        speedKt = Math.max(18, speedKt - 18 * dt);
        zNm += distStepNm;
        xNm = 0;
        altitudeFt = elev;
        if (zNm >= rwyLenNm * 0.72 || speedKt <= 20) {
          state = 'TAXIING';
          xNm = -0.04;
          zNm = -0.25;
        }
        break;
      }
    }

    const onRunway =
      state === 'TAKING_OFF' ||
      state === 'LANDING' ||
      (state === 'ON_FINAL' && zNm > -2.5);

    if (onRunway && !runwayOccupiedBy) {
      runwayOccupiedBy = { ...p, state, xNm, zNm, altitudeFt, headingDeg, speedKt, onRunway, conflict: false };
    }

    // Relative separation check against player
    const dx = xNm - playerXNm;
    const dz = zNm - playerZNm;
    const horizNm = Math.hypot(dx, dz);
    const vertFt = Math.abs(altitudeFt - playerAltFt);

    const isAirborneConflict = !playerOnGround && horizNm <= 3.0 && vertFt <= 1000;
    const isNearMiss = !playerOnGround && horizNm <= 0.85 && vertFt <= 400;

    if (isAirborneConflict && horizNm < minSepNm) {
      minSepNm = horizNm;
      minVertFt = vertFt;
      conflictPlane = { ...p, state, xNm, zNm, altitudeFt, headingDeg, speedKt, onRunway, conflict: true };
    }
    if (isNearMiss) nearMiss = true;

    return {
      ...p,
      state,
      xNm,
      zNm,
      altitudeFt,
      headingDeg,
      speedKt,
      onRunway,
      conflict: isAirborneConflict,
    };
  });

  return {
    planes: updated,
    runwayOccupiedBy,
    conflictPlane,
    separationNm: minSepNm,
    vertSepFt: minVertFt,
    nearMiss,
  };
}
