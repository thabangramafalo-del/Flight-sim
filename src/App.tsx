import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AtcClearances, FlightMistake, FlightState, OverheadState } from './types';
import { TopStatusBar } from './components/TopStatusBar';
import { TabBar } from './components/TabBar';
import { PfdNd } from './components/PfdNd';
import { Ecam } from './components/Ecam';
import { OverheadPanel } from './components/OverheadPanel';
import { ChecklistPanel } from './components/ChecklistPanel';
import { FlightControls } from './components/FlightControls';
import { AtcRadio } from './components/AtcRadio';
import { FirstFlightBriefing } from './components/FirstFlightBriefing';
import { MissionDebriefModal } from './components/MissionDebriefModal';
import { FloatingChecklist } from './components/FloatingChecklist';
import { TripPlanner } from './components/TripPlanner';
import { EmergencyDrawer } from './components/EmergencyDrawer';
import { AndroidSetupModal } from './components/AndroidSetupModal';
import { Radio, X, Users } from 'lucide-react';
import { createEmergency, EMERGENCY_TEMPLATES, isEmergencyResolved } from './utils/emergencies';
import { EmergencyType } from './types';
import {
  AirportInfo,
  calculateBearingDeg,
  calculateDistanceNm,
  calculateRecommendedFuelKg,
  getAirport,
} from './utils/airports';
import { cockpitAudio } from './utils/audio';
import {
  AirportWeather,
  computeWindComponents,
  fetchAirportWeather,
  formatMetarBrief,
} from './utils/weather';
import { createInitialTraffic, stepAiTraffic } from './utils/traffic';

const DEFAULT_WEATHER: AirportWeather = {
  tempC: 20,
  humidityPct: 50,
  apparentTempC: 20,
  isDay: true,
  precipitationMm: 0,
  rainMm: 0,
  weatherCode: 0,
  cloudCoverPct: 20,
  cloudLowPct: 10,
  cloudMidPct: 10,
  cloudHighPct: 5,
  pressureMslHpa: 1013,
  surfacePressureHpa: 1013,
  windSpeedKt: 8,
  windDirDeg: 30,
  windGustsKt: 11,
  windSpeed180mKt: 12,
  windDir180mDeg: 45,
  visibilityM: 10000,
  condition: 'Clear',
  ceilingFt: 18000,
  source: 'OFFLINE',
};

const FIRST_FLIGHT_KEY = 'first_flight_guide_seen';

const EMPTY_CLEARANCES: AtcClearances = {
  clearance: false,
  pushStart: false,
  taxi: false,
  takeoff: false,
  approach: false,
  landing: false,
};

function createInitialOverhead(): OverheadState {
  return {
    bat1: false,
    bat2: false,
    extPwr: false,
    apuMaster: false,
    apuStart: false,
    apuBleed: false,
    engineModeSelector: 'NORM',
    fuelPumps: { left1: false, left2: false, center1: false, center2: false, right1: false, right2: false },
    lights: { beacon: false, strobe: false, nav: false, logo: false, land: false, taxi: false },
    packs: { pack1: false, pack2: false },
    engineMasters: { eng1: false, eng2: false },
  };
}

function createMissionState(
  dep: AirportInfo,
  arr: AirportInfo,
  soundEnabled = true,
  volume = 0.7,
  customFuelKg?: number,
  keepViewMode: FlightState['viewMode'] = 'SPLIT'
): FlightState {
  const dist = calculateDistanceNm(dep, arr);
  const brng = calculateBearingDeg(dep, arr);
  const recFuel = calculateRecommendedFuelKg(dist);
  const loadFuel = Math.max(500, Math.min(19000, customFuelKg ?? recFuel));
  const timestamp = new Date().toUTCString().slice(17, 25) + ' UTC';

  return {
    flightPhase: 'COLD_AND_DARK',
    utcTime: timestamp,
    fuelKg: loadFuel,
    initialFuelKg: loadFuel,
    requestedFuelKg: loadFuel,
    fuelStarved: false,
    isPaused: false,
    speed: 0,
    altitude: dep.elevationFt,
    heading: (dep.runwayHeading + 16) % 360,
    pitch: 0,
    roll: 0,
    verticalSpeed: 0,
    throttle: 0,
    flaps: 0,
    gearDown: true,
    parkingBrake: true,
    masterWarning: false,
    masterCaution: false,
    soundEnabled,
    volume,
    apuRunning: false,
    extPwrConnected: false,
    enginesRunning: { eng1: false, eng2: false },
    engine1: { n1: 0, egt: 18, ff: 0, n2: 0 },
    engine2: { n1: 0, egt: 18, ff: 0, n2: 0 },
    activeTab: 'pfd',
    ecamPage: 'ENG',
    route: `${dep.icao}_${arr.icao}`,
    departureIcao: dep.icao,
    arrivalIcao: arr.icao,
    departureAirport: dep,
    arrivalAirport: arr,
    depElevationFt: dep.elevationFt,
    arrElevationFt: arr.elevationFt,
    distanceNm: dist,
    timeCompression: 1,
    ilsArmed: false,
    landingStatus: 'IN_FLIGHT',
    speedbrakesArmed: false,
    seatbeltsOn: true,
    speedbrake: 'RET',
    autobrake: 'MED',
    autoTrim: false,
    recorderLog: [{ event: `MISSION_${dep.icao}_${arr.icao}_${loadFuel}KG`, timestamp }],
    throttleMaster: 0,
    throttleEng1: 0,
    throttleEng2: 0,
    ap1: false,
    apModeLateral: 'OFF',
    apModeVertical: 'OFF',
    locArmed: false,
    apprArmed: false,
    fdActive: true,
    athrActive: false,
    ndZoom: 40,
    wxOverlay: false,
    completedChecklistPhases: [],
    localizerDeviation: 0,
    glideslopeDeviation: 0,
    crossTrackNm: 0,
    runwayHeading: arr.runwayHeading,
    runwayLabel: arr.runway,
    targetHeading: brng,
    targetAltitude: Math.max(10000, Math.round((dep.elevationFt + 10000) / 1000) * 1000),
    targetSpeed: 250,
    targetVs: 1500,
    atcClearances: { ...EMPTY_CLEARANCES },
    mistakes: [],
    touchdownVsFpm: null,
    hasBeenAirborne: false,
    missionEnded: false,
    viewMode: keepViewMode,
    pushbackActive: false,
    depLocalX: -56,
    depLocalZ: -168,
    proactiveAtcMessage: null,
    proactiveAtcTime: null,
    depWeather: { ...DEFAULT_WEATHER },
    arrWeather: { ...DEFAULT_WEATHER },
    manualChecklistIds: [],
    structuralStress: 0,
    flapDamage: false,
    gearWear: 0,
    stallWarning: false,
    overspeedAlert: null,
    rollTrimBias: 0,
    dragPenalty: 0,
    apuRpm: 0,
    apuEgt: DEFAULT_WEATHER.tempC,
    cabinTemps: { cockpit: 22, fwd: 22, aft: 22 },
    activeWaypoint: `${dep.icao.slice(0, 3)}1A`,
    noSmokingOn: true,
    fuelLoaded: false,
    cruiseAltitudeFt: Math.max(18000, Math.min(34000, Math.round((dep.elevationFt + 18000) / 2000) * 2000)),
    followTripPlan: false,
    hdgApActive: false,
    spdApActive: false,
    altApActive: false,
    vsApActive: false,
    aiTraffic: createInitialTraffic(dep, arr),
    tcasAlert: null,
    runwayConflictMsg: null,
    pilotFlying: 'YOU',
    copilotAction: null,
    copilotStabilizeOnEmerg: true,
    activeEmergencies: [],
    emergencyHistory: [],
    fireAgentsDischarged: { eng1: false, eng2: false },
    hydIsolated: { green: false, blue: false, yellow: false },
    oxygenMasksDeployed: false,
    emergencyDescentActive: false,
    elecBusTieApuGen: false,
    elecFaultBus: null,
    cabinAltFt: Math.min(8000, dep.elevationFt),
    randomFailuresEnabled: false,
  };
}

export default function App() {
  const [showBriefing, setShowBriefing] = useState<boolean>(() => {
    try {
      return localStorage.getItem(FIRST_FLIGHT_KEY) !== 'true';
    } catch {
      return false;
    }
  });

  const [state, setState] = useState<FlightState>(() =>
    createMissionState(getAirport('FAOR'), getAirport('FACT'))
  );
  const [overhead, setOverhead] = useState<OverheadState>(() => createInitialOverhead());
  const [debriefOpen, setDebriefOpen] = useState(false);
  const [emergDrawerOpen, setEmergDrawerOpen] = useState(false);
  const [setupModalOpen, setSetupModalOpen] = useState(false);

  const overheadRef = useRef(overhead);
  overheadRef.current = overhead;

  const gpwsFiredRef = useRef<Set<string>>(new Set());
  const mistakeCodesRef = useRef<Set<string>>(new Set());
  const proactiveFiredRef = useRef<Set<string>>(new Set());
  const debriefShownRef = useRef(false);
  const randomFaultFiredRef = useRef(false);

  // Sync Android native keep-screen-on when packaged in Capacitor
  useEffect(() => {
    const win = window as unknown as { AndroidNativeSettings?: { setKeepScreenOn?: (keep: boolean) => void } };
    win.AndroidNativeSettings?.setKeepScreenOn?.(!state.isPaused);
  }, [state.isPaused]);

  useEffect(() => {
    if (state.missionEnded && !debriefShownRef.current) {
      debriefShownRef.current = true;
      setDebriefOpen(true);
    }
  }, [state.missionEnded]);

  // Fetch real-time departure & arrival weather via Open-Meteo (with offline fallback)
  useEffect(() => {
    let cancelled = false;
    const dep = state.departureAirport;
    const arr = state.arrivalAirport;
    Promise.all([fetchAirportWeather(dep), fetchAirportWeather(arr)]).then(([depWx, arrWx]) => {
      if (cancelled) return;
      setState((prev) => ({
        ...prev,
        depWeather: depWx,
        arrWeather: arrWx,
      }));
    });
    return () => {
      cancelled = true;
    };
  }, [state.departureAirport, state.arrivalAirport]);

  // Helper queue for proactive ATC voice announcements triggered outside setState updater
  const pendingAtcRef = useRef<{ msg: string; time: string } | null>(null);
  const pendingFlameoutRef = useRef(false);

  const triggerProactiveAtc = (
    key: string,
    msg: string,
    soundEnabled: boolean,
    volume: number,
    recorderLog: { event: string; timestamp: string }[]
  ) => {
    if (proactiveFiredRef.current.has(key)) return { triggered: false, recorderLog, msg: null as string | null, time: null as string | null };
    proactiveFiredRef.current.add(key);
    const time = new Date().toUTCString().slice(17, 25) + ' UTC';
    pendingAtcRef.current = { msg, time };
    cockpitAudio.speakAtc(msg, soundEnabled, volume);
    return {
      triggered: true,
      msg,
      time,
      recorderLog: [{ event: `PROACTIVE_ATC_${key}`, timestamp: time }, ...recorderLog],
    };
  };

  const handleDismissBriefing = () => {
    try {
      localStorage.setItem(FIRST_FLIGHT_KEY, 'true');
    } catch {}
    setShowBriefing(false);
    cockpitAudio.unlockAudio(state.soundEnabled, state.volume);
    cockpitAudio.playButtonBeep(state.soundEnabled);
  };

  const logRecorderEvent = useCallback((event: string) => {
    const timestamp = new Date().toUTCString().slice(17, 25) + ' UTC';
    setState((prev) => ({
      ...prev,
      recorderLog: [{ event, timestamp }, ...prev.recorderLog],
    }));
  }, []);

  useEffect(() => {
    const unlock = () => cockpitAudio.unlockAudio(state.soundEnabled, state.volume);
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      cockpitAudio.stopAll();
    };
  }, [state.soundEnabled, state.volume]);

  const pushMistake = (
    mistakes: FlightMistake[],
    code: string,
    description: string,
    penalty: number,
    soundEnabled: boolean,
    recorderLog: { event: string; timestamp: string }[]
  ) => {
    if (mistakeCodesRef.current.has(code)) {
      return { mistakes, recorderLog, added: false };
    }
    mistakeCodesRef.current.add(code);
    const timestamp = new Date().toUTCString().slice(17, 25) + ' UTC';
    cockpitAudio.playMasterCaution(soundEnabled);
    return {
      mistakes: [{ id: `${code}_${Date.now()}`, code, description, penalty, timestamp }, ...mistakes],
      recorderLog: [{ event: `PENALTY_${code}_(-${penalty})`, timestamp }, ...recorderLog],
      added: true,
    };
  };

  // Main 10 Hz physics, autopilot, fuel starvation, autobrake, proactive ATC, GPWS, audio & mistake loop
  useEffect(() => {
    if (state.isPaused) {
      cockpitAudio.updateContinuous(0, 0, false, false, state.volume, true);
      return;
    }

    const baseDt = 0.1;

    const timer = setInterval(() => {
      // Flush any fuel-starvation dual engine flameout flagged on previous tick
      if (pendingFlameoutRef.current) {
        pendingFlameoutRef.current = false;
        setOverhead((ovPrev) => ({
          ...ovPrev,
          engineMasters: { eng1: false, eng2: false },
        }));
      }

      const ov = overheadRef.current;
      const eng1On = ov.engineMasters.eng1;
      const eng2On = ov.engineMasters.eng2;

      setState((prev) => {
        const timeMult =
          prev.flightPhase === 'CRUISE' || prev.flightPhase === 'CLIMB' || prev.flightPhase === 'DESCENT'
            ? prev.timeCompression
            : Math.min(prev.timeCompression, 2);
        const dt = baseDt * timeMult;

        let newFuel = prev.fuelKg;
        let newFuelStarved = prev.fuelStarved;
        let newSpeed = prev.speed;
        let newAlt = prev.altitude;
        let newVs = prev.verticalSpeed;
        let newHeading = prev.heading;
        let newPitch = prev.pitch;
        let newRoll = prev.roll;
        let newPhase = prev.flightPhase;
        let newDist = prev.distanceNm;
        let newCrossTrack = prev.crossTrackNm;
        let newLandingStatus = prev.landingStatus;
        let newLocDev = prev.localizerDeviation;
        let newGsDev = prev.glideslopeDeviation;
        let newThrottleMaster = prev.throttleMaster;
        let newThrottleEng1 = prev.throttleEng1;
        let newThrottleEng2 = prev.throttleEng2;
        let newApModeLat = prev.apModeLateral;
        let newApModeVert = prev.apModeVertical;
        let newMistakes = prev.mistakes;
        let newRecorder = prev.recorderLog;
        let newTouchdownVs = prev.touchdownVsFpm;
        let newHasBeenAirborne = prev.hasBeenAirborne;
        let newMissionEnded = prev.missionEnded;
        let newMasterCaution = prev.masterCaution;
        let newMasterWarning = prev.masterWarning;
        let newDepX = prev.depLocalX;
        let newDepZ = prev.depLocalZ;
        let newPushback = prev.pushbackActive;
        let newAtcMsg = prev.proactiveAtcMessage;
        let newAtcTime = prev.proactiveAtcTime;
        let newClearances = prev.atcClearances;
        let newStress = prev.structuralStress;
        let newFlapDamage = prev.flapDamage;
        let newGearWear = prev.gearWear;
        let newStall = false;
        let newOverspeed: string | null = null;
        let newRollTrimBias = prev.rollTrimBias;
        let newDragPenalty = prev.dragPenalty;

        const dep = prev.departureAirport;
        const arr = prev.arrivalAirport;
        const activeElevFt = prev.distanceNm <= 25 ? prev.arrElevationFt : prev.depElevationFt;
        const prevAgl = Math.max(0, prev.altitude - activeElevFt);
        const depWind = computeWindComponents(prev.depWeather, dep);
        const arrWind = computeWindComponents(prev.arrWeather, arr);
        const activeWx = prev.distanceNm <= 25 ? prev.arrWeather : prev.depWeather;
        const activeWaypoint =
          prev.distanceNm <= 20
            ? `FINAL_${arr.runway}`
            : prev.distanceNm <= 90
            ? 'APDIV'
            : `${dep.icao.slice(0, 3)}1A`;

        // Live APU N%/EGT spooling & cabin zone temperature drift
        const targetApuRpm = prev.apuRunning && !newFuelStarved ? 100 : ov.apuMaster && !newFuelStarved ? 45 : 0;
        const targetApuEgt = prev.apuRunning && !newFuelStarved ? 512 : ov.apuMaster && !newFuelStarved ? 290 : activeWx.tempC;
        const apuAlpha = 1 - Math.pow(1 - 0.14, Math.min(dt, 0.4));
        const newApuRpm = prev.apuRpm + (targetApuRpm - prev.apuRpm) * apuAlpha;
        const newApuEgt = prev.apuEgt + (targetApuEgt - prev.apuEgt) * apuAlpha;

        const bleedForCond = (prev.apuRunning && ov.apuBleed) || (eng1On && !newFuelStarved) || (eng2On && !newFuelStarved);
        const packsActive = bleedForCond && (ov.packs.pack1 || ov.packs.pack2);
        const targetCabin = packsActive ? 22 : activeWx.tempC;
        const cabAlpha = 1 - Math.pow(1 - 0.015, Math.min(dt, 0.5));
        const newCabinTemps = {
          cockpit: prev.cabinTemps.cockpit + (targetCabin - prev.cabinTemps.cockpit) * cabAlpha,
          fwd: prev.cabinTemps.fwd + (targetCabin + (packsActive ? 0.3 : 1.0) - prev.cabinTemps.fwd) * cabAlpha,
          aft: prev.cabinTemps.aft + (targetCabin + (packsActive ? -0.2 : 0.5) - prev.cabinTemps.aft) * cabAlpha,
        };

        // Proactive initial clearance ready when batteries ON (weather & runway-in-use aware)
        if (ov.bat1 && ov.bat2 && prev.flightPhase === 'COLD_AND_DARK') {
          const rwyNote = depWind.recommendReciprocal
            ? `Tailwind on ${dep.runway} — recommend runway ${depWind.activeRunway}.`
            : `Expect runway ${dep.runway}.`;
          const r = triggerProactiveAtc(
            'INIT_CLEARANCE',
            `${dep.icao} Delivery: IFR clearance to ${arr.icao} via ${activeWaypoint} ready. ${rwyNote} ${formatMetarBrief(prev.depWeather)}.`,
            prev.soundEnabled,
            prev.volume,
            newRecorder
          );
          if (r.triggered) { newAtcMsg = r.msg; newAtcTime = r.time; newRecorder = r.recorderLog; }
        }

        // Independent engine spooling
        const thr1 = eng1On && !newFuelStarved ? prev.throttleEng1 : 0;
        const thr2 = eng2On && !newFuelStarved ? prev.throttleEng2 : 0;
        const tN1_1 = eng1On && !newFuelStarved ? 19.5 + (thr1 / 100) * (98.5 - 19.5) : 0;
        const tEgt_1 = eng1On && !newFuelStarved ? 420 + (thr1 / 100) * (865 - 420) : 18;
        const tFf_1 = eng1On && !newFuelStarved ? 370 + (thr1 / 100) * (2100 - 370) : 0;
        const tN2_1 = eng1On && !newFuelStarved ? 58.0 + (thr1 / 100) * 41.5 : 0;

        const tN1_2 = eng2On && !newFuelStarved ? 19.5 + (thr2 / 100) * (98.5 - 19.5) : 0;
        const tEgt_2 = eng2On && !newFuelStarved ? 420 + (thr2 / 100) * (865 - 420) : 18;
        const tFf_2 = eng2On && !newFuelStarved ? 370 + (thr2 / 100) * (2100 - 370) : 0;
        const tN2_2 = eng2On && !newFuelStarved ? 58.0 + (thr2 / 100) * 41.5 : 0;

        const spoolAlpha = 1 - Math.pow(1 - 0.2, Math.min(dt, 0.4));
        const egtAlpha = 1 - Math.pow(1 - 0.08, Math.min(dt, 0.4));

        const n1_1 = prev.engine1.n1 + (tN1_1 - prev.engine1.n1) * spoolAlpha;
        let egt_1 = prev.engine1.egt + (tEgt_1 - prev.engine1.egt) * egtAlpha;
        const ff_1 = prev.engine1.ff + (tFf_1 - prev.engine1.ff) * spoolAlpha;
        const n2_1 = prev.engine1.n2 + (tN2_1 - prev.engine1.n2) * spoolAlpha;

        const n1_2 = prev.engine2.n1 + (tN1_2 - prev.engine2.n1) * spoolAlpha;
        let egt_2 = prev.engine2.egt + (tEgt_2 - prev.engine2.egt) * egtAlpha;
        const ff_2 = prev.engine2.ff + (tFf_2 - prev.engine2.ff) * spoolAlpha;
        const n2_2 = prev.engine2.n2 + (tN2_2 - prev.engine2.n2) * spoolAlpha;

        // Interactive emergency side effects (fire EGT spike, hyd leak degradation, cabin alt)
        let newActiveEmergs = prev.activeEmergencies;
        let newEmergHistory = prev.emergencyHistory;
        let newCabinAltFt = prev.cabinAltFt;
        let newCopilotAction = prev.copilotAction;
        let newPilotFlying = prev.pilotFlying;
        let newFlaps = prev.flaps;
        let newGearDown = prev.gearDown;
        let newSpeedbrake = prev.speedbrake;
        let newAp1 = prev.ap1;
        let newAthr = prev.athrActive;
        let newApprArmed = prev.apprArmed;
        let newLocArmed = prev.locArmed;
        let newTargetAlt = prev.targetAltitude;
        let newTargetSpd = prev.targetSpeed;
        let newTargetHdg = prev.targetHeading;
        let newFollowPlan = prev.followTripPlan;

        const hasEng1Fire = newActiveEmergs.some((e) => !e.resolved && e.type === 'ENG_1_FIRE');
        const hasEng2Fire = newActiveEmergs.some((e) => !e.resolved && e.type === 'ENG_2_FIRE');
        const hasHydGreenLeak = newActiveEmergs.some((e) => !e.resolved && e.type === 'HYD_LEAK_GREEN') && !prev.hydIsolated.green;
        const hasHydBlueLeak = newActiveEmergs.some((e) => !e.resolved && e.type === 'HYD_LEAK_BLUE') && !prev.hydIsolated.blue;
        const hasHydYellowLeak = newActiveEmergs.some((e) => !e.resolved && e.type === 'HYD_LEAK_YELLOW') && !prev.hydIsolated.yellow;
        const hasCabinDepress = newActiveEmergs.some((e) => !e.resolved && e.type === 'CABIN_DEPRESS');
        if (hasEng1Fire) egt_1 = Math.max(egt_1, 965 + Math.sin(Date.now() * 0.01) * 18);
        if (hasEng2Fire) egt_2 = Math.max(egt_2, 965 + Math.sin(Date.now() * 0.012) * 18);

        // Live cabin altitude drift
        const targetCabAlt = hasCabinDepress
          ? Math.max(activeElevFt, prev.altitude)
          : Math.min(8000, Math.max(activeElevFt, prev.altitude * 0.24));
        const cabAltRate = hasCabinDepress ? 0.08 : 0.05;
        newCabinAltFt = prev.cabinAltFt + (targetCabAlt - prev.cabinAltFt) * cabAltRate;

        // === CO-PILOT (PF) AUTOMATION ===
        const unresolvedEmergs = newActiveEmergs.filter((e) => !e.resolved);
        if (newPilotFlying === 'COPILOT' && !prev.missionEnded) {
          // Routine ATC clearance assist
          if (!newClearances.clearance) { newClearances = { ...newClearances, clearance: true }; }
          if (!newClearances.pushStart && prev.flightPhase !== 'COLD_AND_DARK') { newClearances = { ...newClearances, pushStart: true }; }
          if (!newClearances.taxi && (eng1On && eng2On)) { newClearances = { ...newClearances, taxi: true }; }
          if (!newClearances.takeoff && newDepZ > -60 && !prev.hasBeenAirborne) { newClearances = { ...newClearances, takeoff: true }; }
          if (!newClearances.approach && newDist <= 22) { newClearances = { ...newClearances, approach: true }; }
          if (!newClearances.landing && newDist <= 8) { newClearances = { ...newClearances, landing: true }; }

          if (unresolvedEmergs.length > 0 && prev.copilotStabilizeOnEmerg) {
            const firstEm = unresolvedEmergs[0];
            newCopilotAction = `Holding wings level — assist with ${firstEm.title}`;
            if (hasCabinDepress && prev.altitude > 10000) {
              newAp1 = true;
              newApModeVert = 'ALT';
              newTargetAlt = 9000;
              newCopilotAction = 'Emergency descent to 9,000 ft — deploy oxygen masks!';
            } else {
              newRoll = prev.roll * 0.85;
            }
          } else if (prev.landingStatus === 'IN_FLIGHT' && (eng1On || eng2On)) {
            if (!prev.parkingBrake && prevAgl < 15 && prev.speed > 20) {
              newThrottleMaster = Math.max(newThrottleMaster, 82);
              newThrottleEng1 = eng1On ? newThrottleMaster : 0;
              newThrottleEng2 = eng2On ? newThrottleMaster : 0;
              if (newFlaps === 0) newFlaps = 1;
              newCopilotAction = `Takeoff roll RWY ${dep.runway} — accelerating to VR`;
              if (prev.speed > 132) newPitch = Math.min(12, prev.pitch + 1.8 * baseDt);
            } else if (prevAgl >= 15) {
              newAp1 = true;
              newAthr = true;
              if (newDist <= 20) {
                newApprArmed = true;
                newLocArmed = true;
                newFollowPlan = false;
                newApModeLat = 'LOC';
                newApModeVert = 'GS';
                newTargetSpd = newDist <= 7 ? 142 : newDist <= 13 ? 162 : 180;
                if (newDist <= 14 && newFlaps < 2) newFlaps = 2;
                if (newDist <= 9 && newFlaps < 3) newFlaps = 3;
                if (newDist <= 5 && newFlaps < 4) newFlaps = 4;
                if (prevAgl < 2400 && !newGearDown) newGearDown = true;
                if (newSpeedbrake === 'RET' && newDist <= 12) newSpeedbrake = 'ARM';
                newCopilotAction = `ILS final RWY ${arr.runway} — ${newDist.toFixed(1)} NM · ${newGearDown ? 'Gear Down' : 'Gear Up'} · Flaps ${newFlaps}`;
              } else {
                newFollowPlan = true;
                newApModeLat = 'NAV';
                newTargetHdg = arr.runwayHeading;
                newTargetAlt = newDist <= 38 ? arr.elevationFt + 3500 : prev.cruiseAltitudeFt;
                newTargetSpd = prevAgl < 10000 ? 245 : 275;
                if (prevAgl > 400 && newGearDown) newGearDown = false;
                if (prevAgl > 1800 && newFlaps > 0) newFlaps = 0;
                newCopilotAction =
                  newDist <= 38
                    ? `Descending to ${Math.round(newTargetAlt).toLocaleString()} ft for ${arr.icao}`
                    : `Cruising ${Math.round(newTargetAlt).toLocaleString()} ft · ${newTargetSpd} kt toward ${arr.icao}`;
              }
            } else {
              newCopilotAction = 'Standing by — release parking brake or start engines to depart';
            }
          } else {
            newCopilotAction = 'Monitoring rollout & braking';
          }
        }

        cockpitAudio.updateContinuous(n1_1, n1_2, prev.apuRunning && !newFuelStarved, prev.soundEnabled, prev.volume, prev.isPaused);

        const totalFf = ff_1 + ff_2;
        newFuel = Math.max(0, prev.fuelKg - (totalFf / 3600) * dt);

        // Low fuel advisory (< 800 kg in flight)
        if (prev.hasBeenAirborne && newFuel > 0 && newFuel < 800) {
          const r = triggerProactiveAtc(
            'LOW_FUEL',
            `${arr.icao} Control: Airbus 320, fuel warning advisory. You have ${Math.round(newFuel)} kilograms remaining. Priority routing available.`,
            prev.soundEnabled, prev.volume, newRecorder
          );
          if (r.triggered) { newAtcMsg = r.msg; newAtcTime = r.time; newRecorder = r.recorderLog; newMasterCaution = true; }
        }

        // === FUEL STARVATION DUAL ENGINE FLAMEOUT ===
        if ((eng1On || eng2On) && newFuel <= 0 && !newFuelStarved) {
          newFuelStarved = true;
          newMasterWarning = true;
          pendingFlameoutRef.current = true;
          cockpitAudio.playMasterWarning(prev.soundEnabled);
          cockpitAudio.speakGpws('Fuel exhausted, dual engine flameout', prev.soundEnabled, prev.volume, true);
          const res = pushMistake(
            newMistakes, 'FUEL_EXHAUSTION',
            'Fuel exhaustion mid-flight — dual engine flameout',
            35, prev.soundEnabled, newRecorder
          );
          newMistakes = res.mistakes;
          newRecorder = res.recorderLog;
          const r = triggerProactiveAtc(
            'MAYDAY_FUEL',
            `${arr.icao} Control: Mayday acknowledged Airbus 320. Dual engine flameout reported. Cleared straight-in emergency glide runway ${arr.runway}.`,
            prev.soundEnabled, prev.volume, newRecorder
          );
          if (r.triggered) { newAtcMsg = r.msg; newAtcTime = r.time; newRecorder = r.recorderLog; }
        }

        const avgThrottle = ((eng1On && !newFuelStarved ? thr1 : 0) + (eng2On && !newFuelStarved ? thr2 : 0)) / 2;

        // Ground pushback tug
        if (prev.pushbackActive) {
          if (prev.parkingBrake || prevAgl > 10 || avgThrottle > 20) {
            newPushback = false;
          } else {
            const relRad = ((prev.heading - dep.runwayHeading) * Math.PI) / 180;
            newDepX -= Math.sin(relRad) * 4.8 * baseDt;
            newDepZ -= Math.cos(relRad) * 4.8 * baseDt;
            if (Math.abs(prev.roll) > 0.5) {
              newHeading = (prev.heading - prev.roll * 0.14 * baseDt + 360) % 360;
            }
          }
        }

        // Unpowered glide physics if fuel starved mid-air
        if (newFuelStarved && prevAgl > 10) {
          newSpeed = Math.max(135, prev.speed - 2.4 * dt);
          newVs = -980;
          newPitch = prev.pitch + (-3.5 - prev.pitch) * 0.15;
          newAlt = Math.max(activeElevFt, prev.altitude + (newVs / 60) * dt);
          const hdgErrRad = ((prev.heading - prev.runwayHeading) * Math.PI) / 180;
          const gsNmPerSec = (newSpeed / 3600) * 2.5;
          newDist = Math.max(0, prev.distanceNm - Math.cos(hdgErrRad) * gsNmPerSec * dt);
          newCrossTrack = Math.max(-12, Math.min(12, prev.crossTrackNm + Math.sin(hdgErrRad) * gsNmPerSec * dt));
          if (!prev.ap1 && Math.abs(prev.roll) > 0.5) {
            newHeading = (prev.heading + prev.roll * 0.16 * dt + 360) % 360;
          }
        }

        if ((eng1On || eng2On) && !newFuelStarved) {
          // Aerodynamic Flaps/Slats + Gear + Ambient Density/Temp thrust profile
          const flapDragTable = [1.0, 1.12, 1.24, 1.36, 1.48];
          const flapStallTable = [148, 134, 125, 118, 112];
          const flapVfeTable = [999, 230, 200, 185, 177];
          const flapDrag = flapDragTable[prev.flaps] ?? 1.0;
          const stallSpeedKt = flapStallTable[prev.flaps] ?? 148;
          const flapVfe = flapVfeTable[prev.flaps] ?? 999;
          const gearDrag = prev.gearDown && prevAgl > 10 ? 0.16 : 0;
          const totalDragFactor = flapDrag + gearDrag + newDragPenalty;
          // Hotter ambient air reduces turbine thrust slightly
          const tempDensityFactor = Math.max(0.86, Math.min(1.06, 1 - (activeWx.tempC - 15) * 0.004));

          if (!prev.parkingBrake) {
            let targetSpeed = ((avgThrottle / 100) * 320 * tempDensityFactor) / Math.pow(totalDragFactor, 0.55);
            if (prev.athrActive || prev.spdApActive) {
              const athrTarget =
                prev.apprArmed && prev.distanceNm <= 20
                  ? prev.flaps >= 3 ? 142 : 165
                  : prev.targetSpeed;
              targetSpeed = athrTarget;
              const spdErr = athrTarget - prev.speed;
              const autoThr = Math.max(12, Math.min(96, prev.throttleMaster + spdErr * 0.55 * baseDt));
              newThrottleMaster = autoThr;
              newThrottleEng1 = eng1On ? autoThr : 0;
              newThrottleEng2 = eng2On ? autoThr : 0;
            }
            if (prev.speedbrake === 'HALF') targetSpeed *= 0.72;
            if (prev.speedbrake === 'FULL') targetSpeed *= 0.55;

            if (prev.landingStatus !== 'IN_FLIGHT') {
              // AUTOBRAKE deceleration on touchdown rollout (reduced if GREEN/YELLOW hyd leaked)
              const baseDecel =
                prev.autobrake === 'MAX' ? 22 :
                prev.autobrake === 'MED' ? 14 :
                prev.autobrake === 'LOW' ? 8 : 3.5;
              const hydBrakeMult = hasHydGreenLeak || hasHydYellowLeak ? 0.58 : 1.0;
              const spBrakeBonus = newSpeedbrake !== 'RET' ? 4 : 0;
              newSpeed = Math.max(0, prev.speed - (baseDecel * hydBrakeMult + spBrakeBonus) * dt);
            } else {
              const spdAlpha = 1 - Math.pow(1 - 0.15, Math.min(dt, 0.4));
              newSpeed += (targetSpeed - prev.speed) * spdAlpha;
              newSpeed = Math.max(0, Math.min(340, newSpeed));
            }

            // Flap/Slat & Gear overspeed limits (VFE / VLE) + structural damage
            if (prev.flaps > 0 && newSpeed > flapVfe) {
              newOverspeed = `FLAPS/SLATS OVERSPEED (MAX ${flapVfe} KT)`;
              newMasterWarning = true;
              newStress = Math.min(100, newStress + ((newSpeed - flapVfe) * 0.65 + 4) * dt);
              if (newStress >= 100 && !newFlapDamage) {
                newFlapDamage = true;
                newRollTrimBias = 6.5;
                newDragPenalty = 0.22;
                cockpitAudio.playMasterWarning(prev.soundEnabled);
                const res = pushMistake(
                  newMistakes,
                  'STRUCTURAL_DAMAGE',
                  `Flap/slat overspeed structural damage (${Math.round(newSpeed)} kt in CONF ${prev.flaps})`,
                  25,
                  prev.soundEnabled,
                  newRecorder
                );
                newMistakes = res.mistakes;
                newRecorder = res.recorderLog;
              }
            } else if (prev.gearDown && prevAgl > 15 && newSpeed > 280) {
              newOverspeed = 'GEAR OVERSPEED (VLE 280 KT)';
              newMasterCaution = true;
              newGearWear = Math.min(100, newGearWear + ((newSpeed - 280) * 0.45 + 3) * dt);
            } else if (!newFlapDamage && newStress > 0) {
              newStress = Math.max(0, newStress - 2.5 * dt);
            }

            // Aerodynamic stall check (in flight)
            if (prev.hasBeenAirborne && prevAgl > 60 && prev.landingStatus === 'IN_FLIGHT' && newSpeed < stallSpeedKt) {
              newStall = true;
              newMasterWarning = true;
              if (!gpwsFiredRef.current.has('STALL_CALL')) {
                gpwsFiredRef.current.add('STALL_CALL');
                cockpitAudio.speakGpws('Stall', prev.soundEnabled, prev.volume, true);
              }
              newPitch = Math.max(-8, prev.pitch - 2.2 * baseDt);
              newVs = Math.min(newVs, -850);
              newAlt = Math.max(activeElevFt, prev.altitude + (newVs / 60) * dt);
            } else if (newSpeed >= stallSpeedKt + 8) {
              gpwsFiredRef.current.delete('STALL_CALL');
            }

            const hdgErrRad = ((prev.heading - prev.runwayHeading) * Math.PI) / 180;
            const activeWind = prev.distanceNm <= 25 ? arrWind : depWind;
            const effectiveGsKt = prevAgl > 15 ? Math.max(0, newSpeed - activeWind.headwindKt * 0.55) : newSpeed;
            const groundSpeedNmPerSec = (effectiveGsKt / 3600) * 2.5;
            const crossDriftNmPerSec = prevAgl > 25 ? (activeWind.crosswindKt / 3600) * 0.55 : 0;
            newDist = Math.max(0, prev.distanceNm - Math.cos(hdgErrRad) * groundSpeedNmPerSec * dt);
            newCrossTrack = Math.max(-12, Math.min(12, prev.crossTrackNm + (Math.sin(hdgErrRad) * groundSpeedNmPerSec + crossDriftNmPerSec) * dt));

            // Light gust turbulence in flight when gusts exceed steady wind
            if (prevAgl > 150 && activeWx.windGustsKt > activeWx.windSpeedKt + 4 && !prev.ap1) {
              const gustRoll = Math.sin(Date.now() * 0.004) * Math.min(1.6, (activeWx.windGustsKt - activeWx.windSpeedKt) * 0.08);
              newRoll = Math.max(-38, Math.min(38, newRoll + gustRoll * baseDt));
            }

            const depRelRad = ((prev.heading - dep.runwayHeading) * Math.PI) / 180;
            if (!newPushback) {
              newDepX += Math.sin(depRelRad) * (newSpeed * 0.514444) * baseDt;
              newDepZ += Math.cos(depRelRad) * (newSpeed * 0.514444) * baseDt;
            }
          } else {
            newSpeed = Math.max(0, prev.speed - 28 * dt);
          }

          // Hold-short & threshold proactive ATC calls (weather-aware)
          if (prevAgl < 20 && prev.distanceNm > 20) {
            if (newDepX > -42 && newDepX < -22 && newDepZ > -65 && newDepZ < -5) {
              const r = triggerProactiveAtc(
                'HOLD_SHORT',
                `${dep.icao} Tower: Hold short runway ${depWind.activeRunway} for landing traffic. Crosswind ${Math.abs(depWind.crosswindKt)} knots.`,
                prev.soundEnabled, prev.volume, newRecorder
              );
              if (r.triggered) { newAtcMsg = r.msg; newAtcTime = r.time; newRecorder = r.recorderLog; }
            }
            if (Math.abs(newDepX) < 18 && newDepZ >= -25 && newDepZ < 90 && !prev.hasBeenAirborne) {
              const r = triggerProactiveAtc(
                'TAKEOFF_CLR',
                `${dep.icao} Tower: ${formatMetarBrief(prev.depWeather)}, runway ${depWind.activeRunway} cleared for takeoff. Climb ${Math.round(prev.targetAltitude)} feet via ${activeWaypoint}.`,
                prev.soundEnabled, prev.volume, newRecorder
              );
              if (r.triggered) {
                newAtcMsg = r.msg; newAtcTime = r.time; newRecorder = r.recorderLog;
                newClearances = { ...newClearances, takeoff: true };
              }
            }
          }

          // ILS deviations
          const locScaleNm = Math.max(0.5, Math.max(0.5, prev.distanceNm) * Math.tan((2.5 * Math.PI) / 180));
          newLocDev = Math.max(-1, Math.min(1, -newCrossTrack / locScaleNm));
          const idealGsAlt = activeElevFt + newDist * 318;
          const gsErrorFt = idealGsAlt - prev.altitude;
          const gsFullScaleFt = Math.max(120, Math.max(0.5, newDist) * 75);
          newGsDev = Math.max(-1, Math.min(1, gsErrorFt / gsFullScaleFt));

          // === FCU AUTOPILOT ===
          if (prev.ap1 && !prev.parkingBrake && prev.landingStatus === 'IN_FLIGHT') {
            const ilsCaptured = (prev.apprArmed || prev.locArmed) && newDist <= 20;
            if (ilsCaptured) {
              newApModeLat = 'LOC';
              const interceptAngle = Math.max(-30, Math.min(30, -newCrossTrack * 18));
              const desiredHdg = (prev.runwayHeading + interceptAngle + 360) % 360;
              let hdgDiff = desiredHdg - prev.heading;
              if (hdgDiff > 180) hdgDiff -= 360;
              if (hdgDiff < -180) hdgDiff += 360;
              newRoll = prev.roll + (Math.max(-25, Math.min(25, hdgDiff * 1.4)) - prev.roll) * (1 - Math.pow(1 - 0.65, baseDt));
              newHeading = (prev.heading + newRoll * 0.14 * dt + 360) % 360;
            } else if (prev.followTripPlan || prev.apModeLateral === 'NAV') {
              const interceptAngle = Math.max(-28, Math.min(28, -newCrossTrack * 10));
              const desiredHdg = (prev.runwayHeading + interceptAngle + 360) % 360;
              let hdgDiff = desiredHdg - prev.heading;
              if (hdgDiff > 180) hdgDiff -= 360;
              if (hdgDiff < -180) hdgDiff += 360;
              newRoll = prev.roll + (Math.max(-25, Math.min(25, hdgDiff * 1.2)) - prev.roll) * (1 - Math.pow(1 - 0.55, baseDt));
              newHeading = (prev.heading + newRoll * 0.16 * dt + 360) % 360;
            } else if (prev.apModeLateral === 'HDG') {
              let hdgDiff = prev.targetHeading - prev.heading;
              if (hdgDiff > 180) hdgDiff -= 360;
              if (hdgDiff < -180) hdgDiff += 360;
              newRoll = prev.roll + (Math.max(-25, Math.min(25, hdgDiff * 1.2)) - prev.roll) * (1 - Math.pow(1 - 0.55, baseDt));
              newHeading = (prev.heading + newRoll * 0.16 * dt + 360) % 360;
            }

            if (prev.apprArmed && newDist <= 20 && prevAgl > 10) {
              newApModeVert = 'GS';
              const nominalVs = -(newSpeed / 60) * 318;
              const targetVs = Math.max(-1200, Math.min(100, nominalVs + gsErrorFt * 1.1));
              newVs = prev.verticalSpeed + (targetVs - prev.verticalSpeed) * (1 - Math.pow(1 - 0.7, baseDt));
              newAlt = Math.max(activeElevFt, prev.altitude + (newVs / 60) * dt);
              const targetPitch = newVs < -150 ? Math.max(-5, Math.min(3.5, 1.8 + (newVs + 700) / 300)) : 2.5;
              newPitch = prev.pitch + (targetPitch - prev.pitch) * (1 - Math.pow(1 - 0.65, baseDt));
            } else if (prev.followTripPlan || prev.apModeVertical === 'VS' || prev.apModeVertical === 'ALT') {
              const planAlt = prev.followTripPlan
                ? newDist <= 35
                  ? arr.elevationFt + 3500
                  : prev.cruiseAltitudeFt
                : prev.targetAltitude;
              const altDiff = planAlt - prev.altitude;
              let desiredVs = 0;
              if (Math.abs(altDiff) <= 60) {
                newApModeVert = 'ALT';
                desiredVs = altDiff * 1.5;
              } else if (prev.apModeVertical === 'VS') {
                desiredVs = prev.targetVs;
                if ((altDiff > 0 && desiredVs < 0) || (altDiff < 0 && desiredVs > 0)) {
                  desiredVs = altDiff > 0 ? Math.min(Math.abs(prev.targetVs), 2200) : -Math.min(Math.abs(prev.targetVs), 2200);
                }
                if (Math.abs(altDiff) < 350) desiredVs *= Math.max(0.2, Math.abs(altDiff) / 350);
              } else {
                desiredVs = Math.max(-1800, Math.min(1800, altDiff * 2.5));
              }
              newVs = prev.verticalSpeed + (desiredVs - prev.verticalSpeed) * (1 - Math.pow(1 - 0.6, baseDt));
              newAlt = Math.max(activeElevFt, Math.min(39000, prev.altitude + (newVs / 60) * dt));
              newPitch = prev.pitch + (Math.max(-6, Math.min(12, newVs / 280)) - prev.pitch) * (1 - Math.pow(1 - 0.55, baseDt));
            }
          } else {
            // Manual flight & low-speed nosewheel steering (sluggish roll if GREEN/BLUE leaked)
            if (!prev.parkingBrake && (newSpeed > 1 || prevAgl > 10)) {
              const hydControlMult = hasHydGreenLeak || hasHydBlueLeak ? 0.65 : 1.0;
              const turnGain = (prevAgl < 15 && newSpeed < 45 ? 0.45 : 0.18) * hydControlMult;
              newHeading = (prev.heading + newRoll * turnGain * dt + 360) % 360;
            }
            if (!prev.parkingBrake && newSpeed > 60 && prev.pitch > 0) {
              newVs = prev.pitch * 180;
              newAlt = Math.min(39000, prev.altitude + (newVs / 60) * dt);
            } else if (!prev.parkingBrake && prev.pitch < 0 && prevAgl > 0) {
              newVs = prev.pitch * 180;
              newAlt = Math.max(activeElevFt, prev.altitude + (newVs / 60) * dt);
            } else {
              newVs = 0;
            }

            // Optional Auto-Centering Trim Yoke + asymmetric flap damage pull
            if (prevAgl > 10 && newFlapDamage) {
              newRoll = Math.max(-40, Math.min(40, newRoll + (newRollTrimBias - newRoll) * 0.025));
            } else if (prev.autoTrim && prevAgl > 10) {
              newRoll *= 0.94;
              if (Math.abs(newRoll) < 0.2) newRoll = 0;
            }
          }
        }

        const newAgl = Math.max(0, newAlt - activeElevFt);
        if (newAgl > 120) newHasBeenAirborne = true;

        // === PROACTIVE WEATHER-AWARE ENROUTE & APPROACH ATC CALLS ===
        if (newHasBeenAirborne && newAgl > 10000) {
          const r = triggerProactiveAtc(
            'CLIMB_10K',
            `${dep.icao} Departure: Passing 10,000 feet. High speed approved, proceed direct ${activeWaypoint}. Step climb FL280 approved.`,
            prev.soundEnabled, prev.volume, newRecorder
          );
          if (r.triggered) { newAtcMsg = r.msg; newAtcTime = r.time; newRecorder = r.recorderLog; }
        }
        if (newHasBeenAirborne && newDist <= 35 && newDist > 20) {
          const rwyNote = arrWind.recommendReciprocal
            ? `Tailwind on ${arr.runway} — expect runway ${arrWind.activeRunway}.`
            : `Expect ILS runway ${arr.runway}.`;
          const r = triggerProactiveAtc(
            'TOD_DESCENT',
            `${arr.icao} Approach: Top of descent at ${activeWaypoint}. Descend ${arr.elevationFt + 3500} feet, ${rwyNote} ${formatMetarBrief(prev.arrWeather)}.`,
            prev.soundEnabled, prev.volume, newRecorder
          );
          if (r.triggered) { newAtcMsg = r.msg; newAtcTime = r.time; newRecorder = r.recorderLog; }
        }
        if (newHasBeenAirborne && newDist <= 18 && newDist > 5) {
          const r = triggerProactiveAtc(
            'ILS_CLR',
            `${arr.icao} Approach: Cleared ILS approach runway ${arrWind.activeRunway}, reduce speed 180 knots. Arm APPR and report established.`,
            prev.soundEnabled, prev.volume, newRecorder
          );
          if (r.triggered) {
            newAtcMsg = r.msg; newAtcTime = r.time; newRecorder = r.recorderLog;
            newClearances = { ...newClearances, approach: true };
          }
        }
        if (newHasBeenAirborne && newDist <= 12 && (prev.wxOverlay || Math.abs(arrWind.crosswindKt) >= 12)) {
          const r = triggerProactiveAtc(
            'WINDSHEAR_WX',
            `${arr.icao} Tower: Caution wind advisory on final runway ${arrWind.activeRunway}, crosswind ${Math.abs(arrWind.crosswindKt)} knots. Monitor airspeed.`,
            prev.soundEnabled, prev.volume, newRecorder
          );
          if (r.triggered) { newAtcMsg = r.msg; newAtcTime = r.time; newRecorder = r.recorderLog; }
        }
        if (newHasBeenAirborne && newDist <= 4.5 && newAgl > 50) {
          const r = triggerProactiveAtc(
            'LAND_CLR',
            `${arr.icao} Tower: Runway ${arrWind.activeRunway}, ${formatMetarBrief(prev.arrWeather)}, cleared to land.`,
            prev.soundEnabled, prev.volume, newRecorder
          );
          if (r.triggered) {
            newAtcMsg = r.msg; newAtcTime = r.time; newRecorder = r.recorderLog;
            newClearances = { ...newClearances, landing: true };
          }
        }
        if (newHasBeenAirborne && newAgl > 400 && newAgl < 10000 && newSpeed > 255) {
          const r = triggerProactiveAtc(
            'SPD_ALERT',
            `Airbus 320, expedite speed reduction to 250 knots or less below 10,000 feet.`,
            prev.soundEnabled, prev.volume, newRecorder
          );
          if (r.triggered) { newAtcMsg = r.msg; newAtcTime = r.time; newRecorder = r.recorderLog; }
        }

        // === SPOKEN GPWS CALLOUTS ===
        if (newHasBeenAirborne && prev.verticalSpeed < -80 && newAgl < 1200) {
          const callouts = [
            { alt: 1000, text: 'One thousand' },
            { alt: 500, text: 'Five hundred' },
            { alt: 100, text: 'One hundred' },
            { alt: 50, text: 'Fifty' },
            { alt: 30, text: 'Thirty' },
            { alt: 20, text: 'Twenty' },
            { alt: 10, text: 'Ten' },
          ];
          for (const c of callouts) {
            const key = `GPWS_${c.alt}`;
            if (prevAgl > c.alt && newAgl <= c.alt && !gpwsFiredRef.current.has(key)) {
              gpwsFiredRef.current.add(key);
              cockpitAudio.speakGpws(c.text, prev.soundEnabled, prev.volume);
              if (c.alt === 20) cockpitAudio.speakGpws('Retard', prev.soundEnabled, prev.volume);
            }
          }
        }
        if (newAgl > 1500 && gpwsFiredRef.current.size > 0) gpwsFiredRef.current.clear();
        if (newAgl > 100 && Math.abs(newRoll) > 35) cockpitAudio.speakGpws('Bank angle', prev.soundEnabled, prev.volume, true);
        if (newAgl > 80 && newAgl < 1200 && newVs < -1600) cockpitAudio.speakGpws('Pull up', prev.soundEnabled, prev.volume, true);

        // === MISTAKE TRACKER ===
        if (prev.flightPhase === 'TAKEOFF' && prevAgl < 15 && newAgl >= 15 && prev.flaps !== 1 && prev.flaps !== 2) {
          const res = pushMistake(newMistakes, 'TO_NO_FLAPS', `Takeoff without Flaps 1 or 2 (was ${prev.flaps === 0 ? 'UP' : prev.flaps})`, 10, prev.soundEnabled, newRecorder);
          newMistakes = res.mistakes; newRecorder = res.recorderLog; if (res.added) newMasterCaution = true;
        }
        if (newSpeed >= 85 && !prev.hasBeenAirborne && !newClearances.takeoff) {
          const res = pushMistake(newMistakes, 'NO_TO_CLEARANCE', 'Takeoff roll without ATC takeoff clearance', 10, prev.soundEnabled, newRecorder);
          newMistakes = res.mistakes; newRecorder = res.recorderLog; if (res.added) newMasterCaution = true;
        }
        if (newAgl > 400 && newAgl < 10000 && newSpeed > 252) {
          const res = pushMistake(newMistakes, 'SPD_250_BELOW_10K', `Exceeded 250 kt below 10,000 ft AGL (${Math.round(newSpeed)} kt)`, 10, prev.soundEnabled, newRecorder);
          newMistakes = res.mistakes; newRecorder = res.recorderLog; if (res.added) newMasterCaution = true;
        }
        if (newAgl > 500 && newAgl < 10000 && !ov.lights.land) {
          const res = pushMistake(newMistakes, 'LAND_LIGHTS_OFF', 'Landing lights OFF below 10,000 ft AGL', 10, prev.soundEnabled, newRecorder);
          newMistakes = res.mistakes; newRecorder = res.recorderLog; if (res.added) newMasterCaution = true;
        }
        if (newAgl > 50 && Math.abs(newRoll) > 35) {
          const res = pushMistake(newMistakes, 'BANK_ANGLE_35', `Excessive bank angle > 35° (${Math.abs(Math.round(newRoll))}°)`, 10, prev.soundEnabled, newRecorder);
          newMistakes = res.mistakes; newRecorder = res.recorderLog; if (res.added) newMasterCaution = true;
        }
        if (newHasBeenAirborne && newVs < -100 && newAgl <= 1000 && newAgl > 100 && !prev.gearDown) {
          const res = pushMistake(newMistakes, 'GEAR_NOT_DOWN_1000', 'Landing gear not down by 1,000 ft AGL', 15, prev.soundEnabled, newRecorder);
          newMistakes = res.mistakes; newRecorder = res.recorderLog; if (res.added) newMasterWarning = true;
        }

        // Touchdown detection
        if (newAgl <= 10 && prev.hasBeenAirborne && prev.landingStatus === 'IN_FLIGHT') {
          newTouchdownVs = prev.verticalSpeed;
          newVs = 0; newPitch = 0; newRoll = 0; newPhase = 'LANDING'; newAlt = activeElevFt;
          if (!prev.gearDown) {
            newLandingStatus = 'GEAR_UP_LANDING';
            const res = pushMistake(newMistakes, 'GEAR_UP_LDG', 'Touchdown with gear retracted', 20, prev.soundEnabled, newRecorder);
            newMistakes = res.mistakes; newRecorder = res.recorderLog; newMasterWarning = true;
            cockpitAudio.playMasterWarning(prev.soundEnabled);
          } else if (newTouchdownVs < -500) {
            newLandingStatus = 'HARD_LANDING';
            const res = pushMistake(newMistakes, 'HARD_TOUCHDOWN', `Hard touchdown at ${Math.round(newTouchdownVs)} fpm`, 20, prev.soundEnabled, newRecorder);
            newMistakes = res.mistakes; newRecorder = res.recorderLog; newMasterCaution = true;
          } else {
            newLandingStatus = 'TOUCHDOWN_SUCCESS';
          }
        }

        // Automatic flight phase progression
        if ((eng1On || eng2On) && !newFuelStarved && prev.landingStatus === 'IN_FLIGHT') {
          if (prev.parkingBrake && (prev.flightPhase === 'COLD_AND_DARK' || prev.flightPhase === 'PREFLIGHT')) newPhase = 'READY_FOR_TAXI';
          else if (!prev.parkingBrake && newSpeed < 45 && newAgl < 15) newPhase = 'TAXI';
          else if (newSpeed >= 45 && newAgl < 50) newPhase = 'TAKEOFF';
          else if (newAgl >= 50 && newAgl < 10000 && newVs >= 0 && prev.flightPhase !== 'APPROACH') newPhase = 'CLIMB';
          else if (newAgl >= 10000) newPhase = newVs < -250 ? 'DESCENT' : 'CRUISE';
          else if (newAgl > 5000 && newVs < -150) newPhase = 'DESCENT';
          else if (newAgl <= 5000 && newAgl > 50 && (newVs < -50 || newDist <= 20)) newPhase = 'APPROACH';
        }

        // === INTERACTIVE EMERGENCY CHECKS, RESOLUTION & RANDOM FAULTS ===
        if (prev.randomFailuresEnabled && !randomFaultFiredRef.current && newHasBeenAirborne && newAgl > 3000 && newActiveEmergs.every((e) => e.resolved)) {
          if (Math.random() < dt * 0.0022) {
            randomFaultFiredRef.current = true;
            const pool: EmergencyType[] = ['HYD_LEAK_GREEN', 'HYD_LEAK_BLUE', 'ELEC_BUS_FAULT', 'ENG_1_FIRE', 'CABIN_DEPRESS'];
            const pick = pool[Math.floor(Math.random() * pool.length)];
            const em = createEmergency(pick);
            const tpl = EMERGENCY_TEMPLATES[pick];
            newActiveEmergs = [em, ...newActiveEmergs];
            if (tpl.severity === 'WARNING') {
              newMasterWarning = true;
              cockpitAudio.playMasterWarning(prev.soundEnabled);
            } else {
              newMasterCaution = true;
              cockpitAudio.playMasterCaution(prev.soundEnabled);
            }
            cockpitAudio.speakGpws(tpl.callout, prev.soundEnabled, prev.volume, tpl.severity === 'WARNING');
            newRecorder = [{ event: `EMERG_RANDOM_${pick}`, timestamp: em.triggeredAt }, ...newRecorder];
          }
        }

        if (newActiveEmergs.length > 0) {
          const evalSnapshot: FlightState = {
            ...prev,
            altitude: newAlt,
            throttleEng1: newThrottleEng1,
            throttleEng2: newThrottleEng2,
            enginesRunning: { eng1: eng1On && !newFuelStarved, eng2: eng2On && !newFuelStarved },
          };
          newActiveEmergs = newActiveEmergs.map((em) => {
            if (em.resolved) return em;
            let timer = em.highThrustTimerSec;
            let mishandled = em.mishandled;
            let mishandledReason = em.mishandledReason;

            if (em.type === 'ENG_1_FIRE' && eng1On && newThrottleEng1 > 20) timer += dt;
            if (em.type === 'ENG_2_FIRE' && eng2On && newThrottleEng2 > 20) timer += dt;
            if (em.type === 'CABIN_DEPRESS' && newAlt > 14000 && !prev.oxygenMasksDeployed) timer += dt;

            if (timer > 18 && !mishandled) {
              mishandled = true;
              mishandledReason = em.type === 'CABIN_DEPRESS' ? 'Delayed oxygen masks >14,000 ft' : 'Sustained high thrust during engine fire';
              const res = pushMistake(newMistakes, `MISHANDLED_${em.type}`, `${em.title} mishandled: ${mishandledReason}`, 15, prev.soundEnabled, newRecorder);
              newMistakes = res.mistakes;
              newRecorder = res.recorderLog;
            }

            if (isEmergencyResolved(em, evalSnapshot, ov)) {
              const resolvedAt = new Date().toUTCString().slice(17, 25) + ' UTC';
              cockpitAudio.playButtonBeep(prev.soundEnabled);
              newEmergHistory = [
                {
                  id: em.id,
                  type: em.type,
                  title: em.title,
                  severity: em.severity,
                  triggeredAt: em.triggeredAt,
                  resolvedAt,
                  outcome: mishandled ? 'MISHANDLED' : 'RESOLVED',
                  notes: mishandled ? (mishandledReason || 'Resolved late') : 'Procedure completed',
                },
                ...newEmergHistory,
              ];
              newRecorder = [{ event: `EMERG_RESOLVED_${em.type}`, timestamp: resolvedAt }, ...newRecorder];
              return { ...em, resolved: true, resolvedAt, mishandled, mishandledReason, highThrustTimerSec: timer };
            }
            return { ...em, highThrustTimerSec: timer, mishandled, mishandledReason };
          });
        }

        if (prev.landingStatus !== 'IN_FLIGHT' && newSpeed < 12 && !prev.missionEnded) {
          newMissionEnded = true;
        }
        if (!(eng1On || eng2On) && prev.hasBeenAirborne && prev.parkingBrake && prev.flightPhase !== 'SHUTDOWN') {
          newPhase = 'SHUTDOWN';
          if (!prev.missionEnded) newMissionEnded = true;
        }

        // Record any unresolved emergencies when mission finishes
        if (newMissionEnded && !prev.missionEnded) {
          const stillOpen = newActiveEmergs.filter((e) => !e.resolved);
          stillOpen.forEach((em) => {
            newEmergHistory = [
              {
                id: em.id,
                type: em.type,
                title: em.title,
                severity: em.severity,
                triggeredAt: em.triggeredAt,
                outcome: 'UNRESOLVED',
                notes: 'Mission ended before procedure completed',
              },
              ...newEmergHistory,
            ];
            const res = pushMistake(newMistakes, `UNRESOLVED_${em.type}`, `Unresolved emergency: ${em.title}`, 20, prev.soundEnabled, newRecorder);
            newMistakes = res.mistakes;
            newRecorder = res.recorderLog;
          });
        }

        // === 3 AUTONOMOUS AI TRAFFIC AIRLINERS, RUNWAY CONFLICTS & TCAS ===
        const activeAirportRef = newDist <= 25 ? arr : dep;
        const trafficResult = stepAiTraffic(
          prev.aiTraffic,
          dt,
          activeAirportRef,
          newDist,
          newCrossTrack,
          newAlt,
          newAgl < 20
        );
        let newTcasAlert: string | null = null;
        let newRwyConflict: string | null = null;

        // Runway conflict check
        if (trafficResult.runwayOccupiedBy) {
          const occ = trafficResult.runwayOccupiedBy;
          const playerOnRwyGround = newAgl < 20 && Math.abs(newDepX) < 18 && newDepZ >= -25 && newDepZ < 200;
          const playerShortFinal = newHasBeenAirborne && newDist <= 3.0 && newAgl > 30 && newAgl < 1000;
          if (playerOnRwyGround) {
            newRwyConflict = `RUNWAY INCURSION! ${occ.callsign} IS ${occ.state.replace(/_/g, ' ')} ON RWY ${activeAirportRef.runway}`;
            const res = pushMistake(newMistakes, 'RUNWAY_INCURSION', `Entered runway while ${occ.callsign} occupied it`, 20, prev.soundEnabled, newRecorder);
            newMistakes = res.mistakes; newRecorder = res.recorderLog; if (res.added) newMasterWarning = true;
          } else if (playerShortFinal) {
            newRwyConflict = `GO AROUND! ${occ.callsign} ON RUNWAY ${activeAirportRef.runway}`;
            const r = triggerProactiveAtc(
              `GO_AROUND_${occ.id}`,
              `${activeAirportRef.icao} Tower: Go around! Traffic ${occ.callsign} on runway ${activeAirportRef.runway}. Climb straight ahead.`,
              prev.soundEnabled, prev.volume, newRecorder
            );
            if (r.triggered) { newAtcMsg = r.msg; newAtcTime = r.time; newRecorder = r.recorderLog; }
          } else if (newAgl < 20 && newDist > 20 && Math.abs(newDepX) < 42 && newDepZ > -65 && newDepZ < -5) {
            newRwyConflict = `HOLD SHORT — ${occ.callsign} ${occ.state.replace(/_/g, ' ')} ON RWY ${dep.runway}`;
          }
        }

        // Mid-air TCAS separation alert & near-miss penalty
        if (trafficResult.conflictPlane) {
          const cp = trafficResult.conflictPlane;
          const turnHdg = (Math.round(newHeading) + 330) % 360;
          const climbDesc = newAlt >= cp.altitudeFt ? 'CLIMB' : 'DESCEND';
          const targetEvadeAlt = climbDesc === 'CLIMB' ? Math.round(newAlt + 2000) : Math.max(activeElevFt + 2000, Math.round(newAlt - 2000));
          newTcasAlert = `TCAS: TRAFFIC ${cp.callsign} (${trafficResult.separationNm.toFixed(1)} NM) — ${climbDesc}! TURN HDG ${String(turnHdg).padStart(3, '0')}°`;
          newMasterWarning = true;
          const r = triggerProactiveAtc(
            `TCAS_${cp.id}`,
            `Traffic alert! ${cp.callsign} at ${trafficResult.separationNm.toFixed(1)} miles. Turn left heading ${String(turnHdg).padStart(3, '0')} and ${climbDesc.toLowerCase()} to ${targetEvadeAlt} feet immediately.`,
            prev.soundEnabled, prev.volume, newRecorder
          );
          if (r.triggered) {
            cockpitAudio.speakGpws(`Traffic, traffic. ${climbDesc}`, prev.soundEnabled, prev.volume, true);
            newAtcMsg = r.msg; newAtcTime = r.time; newRecorder = r.recorderLog;
          }
          if (trafficResult.nearMiss) {
            const res = pushMistake(newMistakes, `NEAR_MISS_${cp.id}`, `Near miss with ${cp.callsign} (<0.85 NM / 400 ft)`, 25, prev.soundEnabled, newRecorder);
            newMistakes = res.mistakes; newRecorder = res.recorderLog;
          }
        }

        return {
          ...prev,
          fuelKg: newFuel,
          fuelStarved: newFuelStarved,
          speed: newSpeed,
          altitude: newAlt,
          verticalSpeed: newVs,
          heading: newHeading,
          pitch: newPitch,
          roll: newRoll,
          flightPhase: newPhase,
          distanceNm: newDist,
          crossTrackNm: newCrossTrack,
          localizerDeviation: newLocDev,
          glideslopeDeviation: newGsDev,
          landingStatus: newLandingStatus,
          throttleMaster: newThrottleMaster,
          throttleEng1: newThrottleEng1,
          throttleEng2: newThrottleEng2,
          throttle: avgThrottle,
          apModeLateral: newApModeLat,
          apModeVertical: newApModeVert,
          enginesRunning: { eng1: eng1On && !newFuelStarved, eng2: eng2On && !newFuelStarved },
          engine1: { n1: n1_1, egt: egt_1, ff: ff_1, n2: n2_1 },
          engine2: { n1: n1_2, egt: egt_2, ff: ff_2, n2: n2_2 },
          mistakes: newMistakes,
          recorderLog: newRecorder,
          touchdownVsFpm: newTouchdownVs,
          hasBeenAirborne: newHasBeenAirborne,
          missionEnded: newMissionEnded,
          masterCaution: newMasterCaution,
          masterWarning: newMasterWarning,
          depLocalX: newDepX,
          depLocalZ: newDepZ,
          pushbackActive: newPushback,
          proactiveAtcMessage: newAtcMsg,
          proactiveAtcTime: newAtcTime,
          atcClearances: newClearances,
          structuralStress: newStress,
          flapDamage: newFlapDamage,
          gearWear: newGearWear,
          stallWarning: newStall,
          overspeedAlert: newOverspeed,
          rollTrimBias: newRollTrimBias,
          dragPenalty: newDragPenalty,
          apuRpm: newApuRpm,
          apuEgt: newApuEgt,
          cabinTemps: newCabinTemps,
          activeWaypoint,
          aiTraffic: trafficResult.planes,
          tcasAlert: newTcasAlert,
          runwayConflictMsg: newRwyConflict,
          pilotFlying: newPilotFlying,
          copilotAction: newCopilotAction,
          flaps: newFlaps,
          gearDown: newGearDown,
          speedbrake: newSpeedbrake,
          ap1: newAp1,
          athrActive: newAthr,
          apprArmed: newApprArmed,
          locArmed: newLocArmed,
          targetAltitude: newTargetAlt,
          targetSpeed: newTargetSpd,
          targetHeading: newTargetHdg,
          followTripPlan: newFollowPlan,
          activeEmergencies: newActiveEmergs,
          emergencyHistory: newEmergHistory,
          cabinAltFt: newCabinAltFt,
        };
      });
    }, 100);

    return () => clearInterval(timer);
  }, [state.isPaused, state.volume]);

  const handleUpdateState = (updates: Partial<FlightState>) => {
    setState((prev) => {
      let nextRec = prev.recorderLog;
      if (updates.speedbrake && updates.speedbrake !== prev.speedbrake) {
        const timestamp = new Date().toUTCString().slice(17, 25) + ' UTC';
        nextRec = [{ event: `SPEEDBRAKE_${updates.speedbrake}`, timestamp }, ...nextRec];
      }
      return { ...prev, ...updates, recorderLog: nextRec };
    });
  };

  const handleUpdateOverhead = (updates: Partial<OverheadState>) => {
    setOverhead((prev) => {
      const next = { ...prev, ...updates };
      if (next.bat1 && !prev.bat1) logRecorderEvent('BAT_1_ON');
      if (next.bat2 && !prev.bat2) logRecorderEvent('BAT_2_ON');
      if (next.apuBleed && !prev.apuBleed) logRecorderEvent('APU_BLEED_ON');
      if (next.lights.beacon && !prev.lights.beacon) logRecorderEvent('BEACON_ON');
      if (next.engineMasters.eng1 && !prev.engineMasters.eng1) logRecorderEvent('ENG_1_STARTED');
      if (next.engineMasters.eng2 && !prev.engineMasters.eng2) logRecorderEvent('ENG_2_STARTED');
      return next;
    });
  };

  const handleSelectAirportPair = (dep: AirportInfo, arr: AirportInfo, fuelOverrideKg?: number) => {
    if (dep.icao === arr.icao) return;
    gpwsFiredRef.current.clear();
    mistakeCodesRef.current.clear();
    proactiveFiredRef.current.clear();
    debriefShownRef.current = false;
    setDebriefOpen(false);
    setOverhead(createInitialOverhead());
    setState((prev) =>
      createMissionState(dep, arr, prev.soundEnabled, prev.volume, fuelOverrideKg, prev.viewMode)
    );
  };

  const handleLoadFuelTruck = (fuelKg: number) => {
    const clamped = Math.max(500, Math.min(19000, Math.round(fuelKg)));
    cockpitAudio.playButtonBeep(state.soundEnabled);
    setState((prev) => ({
      ...prev,
      fuelKg: clamped,
      initialFuelKg: clamped,
      requestedFuelKg: clamped,
      fuelStarved: false,
      fuelLoaded: true,
      recorderLog: [
        { event: `FUEL_TRUCK_${clamped}KG`, timestamp: new Date().toUTCString().slice(17, 25) + ' UTC' },
        ...prev.recorderLog,
      ],
    }));
  };

  const handleQuickApproachSkip = (runwayHeading: number, runwayLabel: string) => {
    const arr = state.arrivalAirport;
    const startHdg = (runwayHeading - 18 + 360) % 360;
    const timestamp = new Date().toUTCString().slice(17, 25) + ' UTC';
    gpwsFiredRef.current.clear();
    debriefShownRef.current = false;
    setDebriefOpen(false);

    setOverhead((prev) => ({
      ...prev,
      bat1: true, bat2: true, apuMaster: true, apuBleed: true,
      fuelPumps: { left1: true, left2: true, center1: true, center2: true, right1: true, right2: true },
      lights: { ...prev.lights, beacon: true, nav: true, logo: true, strobe: true, land: true },
      engineMasters: { eng1: true, eng2: true },
    }));

    setState((prev) => ({
      ...prev,
      distanceNm: 15,
      crossTrackNm: -0.65,
      altitude: arr.elevationFt + 3500,
      speed: 160,
      heading: startHdg,
      pitch: 1.5,
      roll: 12,
      verticalSpeed: -700,
      parkingBrake: false,
      fuelStarved: false,
      fuelKg: Math.max(prev.fuelKg, 1200),
      flightPhase: 'APPROACH',
      landingStatus: 'IN_FLIGHT',
      ilsArmed: true,
      gearDown: true,
      flaps: 3,
      speedbrake: 'ARM',
      speedbrakesArmed: true,
      ap1: true,
      apModeLateral: 'LOC',
      apModeVertical: 'GS',
      apprArmed: true,
      locArmed: true,
      athrActive: true,
      fdActive: true,
      apuRunning: true,
      hasBeenAirborne: true,
      missionEnded: false,
      touchdownVsFpm: null,
      runwayHeading,
      runwayLabel,
      targetHeading: runwayHeading,
      targetAltitude: arr.elevationFt + 3500,
      targetSpeed: 142,
      ndZoom: 20,
      throttleMaster: 58, throttleEng1: 58, throttleEng2: 58, throttle: 58,
      enginesRunning: { eng1: true, eng2: true },
      engine1: { n1: 54, egt: 590, ff: 980, n2: 81 },
      engine2: { n1: 54, egt: 590, ff: 980, n2: 81 },
      atcClearances: { ...prev.atcClearances, clearance: true, pushStart: true, taxi: true, takeoff: true, approach: true },
      recorderLog: [{ event: `APPROACH_SKIP_15NM_${arr.icao}_${runwayLabel}`, timestamp }, ...prev.recorderLog],
    }));
  };

  const handleGrantAtcClearance = (key: keyof AtcClearances) => {
    setState((prev) => ({
      ...prev,
      atcClearances: { ...prev.atcClearances, [key]: true },
    }));
    logRecorderEvent(`ATC_${key.toUpperCase()}_CLEARED`);
  };

  const handleNewMission = () => {
    randomFaultFiredRef.current = false;
    handleSelectAirportPair(state.departureAirport, state.arrivalAirport);
  };

  const handleTriggerEmergency = (type: EmergencyType) => {
    const em = createEmergency(type);
    const tpl = EMERGENCY_TEMPLATES[type];
    if (tpl.severity === 'WARNING') {
      cockpitAudio.playMasterWarning(state.soundEnabled);
    } else {
      cockpitAudio.playMasterCaution(state.soundEnabled);
    }
    cockpitAudio.speakGpws(tpl.callout, state.soundEnabled, state.volume, tpl.severity === 'WARNING');

    setState((prev) => ({
      ...prev,
      activeEmergencies: [em, ...prev.activeEmergencies],
      ecamPage: tpl.ecamPage,
      activeTab: type === 'ENG_1_FIRE' || type === 'ENG_2_FIRE' || type.startsWith('HYD_') || type === 'ELEC_BUS_FAULT' ? 'ecam' : prev.activeTab,
      masterWarning: tpl.severity === 'WARNING' ? true : prev.masterWarning,
      masterCaution: tpl.severity === 'CAUTION' ? true : prev.masterCaution,
      elecFaultBus: type === 'ELEC_BUS_FAULT' ? 'AC1' : prev.elecFaultBus,
      elecBusTieApuGen: type === 'ELEC_BUS_FAULT' ? false : prev.elecBusTieApuGen,
      oxygenMasksDeployed: type === 'CABIN_DEPRESS' ? false : prev.oxygenMasksDeployed,
      fireAgentsDischarged: {
        eng1: type === 'ENG_1_FIRE' ? false : prev.fireAgentsDischarged.eng1,
        eng2: type === 'ENG_2_FIRE' ? false : prev.fireAgentsDischarged.eng2,
      },
      hydIsolated: {
        green: type === 'HYD_LEAK_GREEN' ? false : prev.hydIsolated.green,
        blue: type === 'HYD_LEAK_BLUE' ? false : prev.hydIsolated.blue,
        yellow: type === 'HYD_LEAK_YELLOW' ? false : prev.hydIsolated.yellow,
      },
      recorderLog: [{ event: `EMERG_TRIGGERED_${type}`, timestamp: em.triggeredAt }, ...prev.recorderLog],
    }));
  };

  const handleEmergencyAction = (action: string) => {
    cockpitAudio.playSwitchClick(true, state.soundEnabled);
    const ts = new Date().toUTCString().slice(17, 25) + ' UTC';
    switch (action) {
      case 'ENG_1_IDLE':
        setState((prev) => ({ ...prev, throttleEng1: 0, throttle: prev.throttleEng2 / 2, athrActive: false, recorderLog: [{ event: 'THR_1_IDLE', timestamp: ts }, ...prev.recorderLog] }));
        break;
      case 'ENG_2_IDLE':
        setState((prev) => ({ ...prev, throttleEng2: 0, throttle: prev.throttleEng1 / 2, athrActive: false, recorderLog: [{ event: 'THR_2_IDLE', timestamp: ts }, ...prev.recorderLog] }));
        break;
      case 'FIRE_AGENT_1':
        setState((prev) => ({ ...prev, fireAgentsDischarged: { ...prev.fireAgentsDischarged, eng1: true }, recorderLog: [{ event: 'FIRE_AGENT_1_DISCHARGED', timestamp: ts }, ...prev.recorderLog] }));
        break;
      case 'FIRE_AGENT_2':
        setState((prev) => ({ ...prev, fireAgentsDischarged: { ...prev.fireAgentsDischarged, eng2: true }, recorderLog: [{ event: 'FIRE_AGENT_2_DISCHARGED', timestamp: ts }, ...prev.recorderLog] }));
        break;
      case 'ISOLATE_HYD_GREEN':
        setState((prev) => ({ ...prev, hydIsolated: { ...prev.hydIsolated, green: true }, recorderLog: [{ event: 'HYD_GREEN_ISOLATED', timestamp: ts }, ...prev.recorderLog] }));
        break;
      case 'ISOLATE_HYD_BLUE':
        setState((prev) => ({ ...prev, hydIsolated: { ...prev.hydIsolated, blue: true }, recorderLog: [{ event: 'HYD_BLUE_ISOLATED', timestamp: ts }, ...prev.recorderLog] }));
        break;
      case 'ISOLATE_HYD_YELLOW':
        setState((prev) => ({ ...prev, hydIsolated: { ...prev.hydIsolated, yellow: true }, recorderLog: [{ event: 'HYD_YELLOW_ISOLATED', timestamp: ts }, ...prev.recorderLog] }));
        break;
      case 'DEPLOY_OXYGEN':
        setState((prev) => ({ ...prev, oxygenMasksDeployed: true, recorderLog: [{ event: 'OXYGEN_MASKS_DEPLOYED', timestamp: ts }, ...prev.recorderLog] }));
        break;
      case 'EMERG_DESCENT':
        setState((prev) => ({ ...prev, emergencyDescentActive: true, ap1: true, apModeVertical: 'VS', targetAltitude: 9000, targetVs: -3000, followTripPlan: false, recorderLog: [{ event: 'EMERG_DESCENT_9000', timestamp: ts }, ...prev.recorderLog] }));
        break;
      case 'QUICK_START_APU':
        cockpitAudio.playApuStart(state.soundEnabled);
        setOverhead((ov) => ({ ...ov, apuMaster: true, apuStart: true }));
        setState((prev) => ({ ...prev, apuRunning: true, apuRpm: 100, apuEgt: 510, recorderLog: [{ event: 'APU_EMERGENCY_START', timestamp: ts }, ...prev.recorderLog] }));
        break;
      case 'ELEC_APU_TRANSFER':
        setState((prev) => ({ ...prev, elecBusTieApuGen: true, recorderLog: [{ event: 'ELEC_BUS_TIE_APU_GEN', timestamp: ts }, ...prev.recorderLog] }));
        break;
    }
  };

  return (
    <div className="flex flex-col h-screen w-screen bg-[#090d12] text-slate-100 overflow-hidden font-sans select-none">
      <TopStatusBar
        state={state}
        onUpdateState={handleUpdateState}
        onOpenDebrief={() => setDebriefOpen(true)}
        onOpenEmergencies={() => setEmergDrawerOpen(true)}
        onOpenSetup={() => setSetupModalOpen(true)}
      />

      {/* Co-Pilot (First Officer PF) Live Status Banner */}
      {state.pilotFlying === 'COPILOT' && (
        <div className="bg-[#0c2633] border-b border-cyan-500/50 px-4 py-1 flex items-center justify-between gap-3 text-xs font-mono text-cyan-200 z-40">
          <div className="flex items-center gap-2 min-w-0">
            <Users className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="font-bold text-cyan-300 shrink-0">CO-PILOT PF</span>
            <span className="truncate text-[11px]">{state.copilotAction || 'Flying aircraft'}</span>
          </div>
          <button
            onClick={() => {
              cockpitAudio.playButtonBeep(state.soundEnabled);
              handleUpdateState({ pilotFlying: 'YOU', copilotAction: null });
            }}
            className="px-2 py-0.5 rounded bg-cyan-700 hover:bg-cyan-600 text-white text-[10px] font-bold shrink-0 cursor-pointer"
          >
            TAKE CONTROL
          </button>
        </div>
      )}

      {/* Proactive Spoken ATC Radio Banner (visible across all cockpit tabs) */}
      {state.proactiveAtcMessage && (
        <div className="bg-[#0e2033] border-b border-cyan-500/50 px-4 py-1.5 flex items-center justify-between gap-3 text-xs font-mono text-cyan-200 z-40">
          <div className="flex items-center gap-2 min-w-0">
            <Radio className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="text-cyan-400 font-bold shrink-0">ATC</span>
            <span className="truncate">{state.proactiveAtcMessage}</span>
            {state.proactiveAtcTime && (
              <span className="hidden md:inline text-[10px] text-slate-400 shrink-0 tabular-nums">
                {state.proactiveAtcTime}
              </span>
            )}
          </div>
          <button
            onClick={() => handleUpdateState({ proactiveAtcMessage: null })}
            aria-label="Dismiss ATC banner"
            className="text-slate-400 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Fuel Starvation Master Warning Banner */}
      {state.fuelStarved && (
        <div className="bg-rose-950/90 border-b border-rose-500 px-4 py-1.5 text-xs font-mono font-bold text-rose-200 text-center">
          MASTER WARNING: FUEL LOW / ENG FUEL STARVED — DUAL ENGINE FLAMEOUT · UNPOWERED GLIDE
        </div>
      )}

      <TabBar state={state} onSelectTab={(tab) => handleUpdateState({ activeTab: tab })} />

      <div className="flex-1 overflow-hidden relative">
        {state.activeTab === 'planner' && (
          <TripPlanner
            state={state}
            onSelectAirportPair={handleSelectAirportPair}
            onLoadFuelTruck={handleLoadFuelTruck}
            onUpdateState={handleUpdateState}
          />
        )}
        {state.activeTab === 'pfd' && (
          <PfdNd
            state={state}
            landingLightsOn={overhead.lights.land}
            onUpdateState={handleUpdateState}
            onSelectAirportPair={handleSelectAirportPair}
            onLoadFuelTruck={handleLoadFuelTruck}
            onQuickApproachSkip={handleQuickApproachSkip}
          />
        )}
        {state.activeTab === 'ecam' && (
          <Ecam
            state={state}
            overhead={overhead}
            onUpdateState={handleUpdateState}
            onUpdateOverhead={handleUpdateOverhead}
            onEmergencyAction={handleEmergencyAction}
          />
        )}
        {state.activeTab === 'overhead' && (
          <OverheadPanel
            overhead={overhead}
            state={state}
            onUpdateOverhead={handleUpdateOverhead}
            onUpdateState={handleUpdateState}
          />
        )}
        {state.activeTab === 'checklist' && (
          <ChecklistPanel overhead={overhead} state={state} onUpdateState={handleUpdateState} />
        )}
        {state.activeTab === 'controls' && (
          <FlightControls
            state={state}
            overhead={overhead}
            onUpdateState={handleUpdateState}
            onUpdateOverhead={handleUpdateOverhead}
          />
        )}
        {state.activeTab === 'atc' && (
          <AtcRadio
            state={state}
            onGrantClearance={handleGrantAtcClearance}
            onLogEvent={logRecorderEvent}
          />
        )}
      </div>

      {state.activeTab !== 'checklist' && !showBriefing && !debriefOpen && (
        <FloatingChecklist
          overhead={overhead}
          state={state}
          onUpdateState={handleUpdateState}
        />
      )}

      {showBriefing && (
        <FirstFlightBriefing
          onDismissPermanently={handleDismissBriefing}
          onOpenSetup={() => setSetupModalOpen(true)}
        />
      )}
      {emergDrawerOpen && (
        <EmergencyDrawer
          state={state}
          overhead={overhead}
          onClose={() => setEmergDrawerOpen(false)}
          onTriggerEmergency={handleTriggerEmergency}
          onUpdateState={handleUpdateState}
          onUpdateOverhead={handleUpdateOverhead}
          onEmergencyAction={handleEmergencyAction}
        />
      )}
      {setupModalOpen && (
        <AndroidSetupModal state={state} onClose={() => setSetupModalOpen(false)} />
      )}
      {debriefOpen && (
        <MissionDebriefModal
          state={state}
          onNewMission={handleNewMission}
          onClose={() => setDebriefOpen(false)}
        />
      )}
    </div>
  );
}
