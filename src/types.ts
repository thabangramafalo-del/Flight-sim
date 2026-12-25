export type FlightPhase =
  | 'COLD_AND_DARK'
  | 'PREFLIGHT'
  | 'BEFORE_START'
  | 'ENGINE_START'
  | 'AFTER_START'
  | 'READY_FOR_TAXI'
  | 'TAXI'
  | 'TAKEOFF'
  | 'CLIMB'
  | 'CLIMB_10000'
  | 'CRUISE'
  | 'DESCENT'
  | 'APPROACH'
  | 'LANDING'
  | 'SHUTDOWN';

export type EmergencyType =
  | 'ENG_1_FIRE'
  | 'ENG_2_FIRE'
  | 'HYD_LEAK_GREEN'
  | 'HYD_LEAK_BLUE'
  | 'HYD_LEAK_YELLOW'
  | 'CABIN_DEPRESS'
  | 'ELEC_BUS_FAULT';

export interface EmergencyStep {
  id: string;
  label: string;
  done: boolean;
}

export interface ActiveEmergency {
  id: string;
  type: EmergencyType;
  title: string;
  severity: 'WARNING' | 'CAUTION';
  ecamPage: 'ENG' | 'BLEED' | 'ELEC' | 'FUEL' | 'HYD' | 'APU' | 'COND';
  triggeredAt: string;
  triggeredMs: number;
  resolved: boolean;
  resolvedAt?: string;
  mishandled?: boolean;
  mishandledReason?: string;
  highThrustTimerSec: number;
  detail: string;
}

export interface EmergencyHistoryEntry {
  id: string;
  type: EmergencyType;
  title: string;
  severity: 'WARNING' | 'CAUTION';
  triggeredAt: string;
  resolvedAt?: string;
  outcome: 'RESOLVED' | 'UNRESOLVED' | 'MISHANDLED';
  notes: string;
}

export interface FlightMistake {
  id: string;
  code: string;
  description: string;
  penalty: number;
  timestamp: string;
}

export interface AtcClearances {
  clearance: boolean;
  pushStart: boolean;
  taxi: boolean;
  takeoff: boolean;
  approach: boolean;
  landing: boolean;
}

export interface OverheadState {
  bat1: boolean;
  bat2: boolean;
  extPwr: boolean;
  apuMaster: boolean;
  apuStart: boolean;
  apuBleed: boolean;
  engineModeSelector: 'CRANK' | 'NORM' | 'IGN_START';
  fuelPumps: {
    left1: boolean;
    left2: boolean;
    center1: boolean;
    center2: boolean;
    right1: boolean;
    right2: boolean;
  };
  lights: {
    beacon: boolean;
    strobe: boolean;
    nav: boolean;
    logo: boolean;
    land: boolean;
    taxi: boolean;
  };
  packs: {
    pack1: boolean;
    pack2: boolean;
  };
  engineMasters: {
    eng1: boolean;
    eng2: boolean;
  };
}

export interface FlightState {
  flightPhase: FlightPhase;
  utcTime: string;
  fuelKg: number;
  initialFuelKg: number;
  isPaused: boolean;
  speed: number; // knots
  altitude: number; // feet MSL
  heading: number; // degrees 0-360
  pitch: number; // degrees
  roll: number; // degrees
  verticalSpeed: number; // fpm
  throttle: number; // 0-100%
  flaps: number; // 0 (UP), 1 (1), 2 (2), 3 (3), 4 (FULL)
  gearDown: boolean;
  parkingBrake: boolean;
  masterWarning: boolean;
  masterCaution: boolean;
  soundEnabled: boolean;
  volume: number; // 0-1
  apuRunning: boolean;
  extPwrConnected: boolean;
  enginesRunning: {
    eng1: boolean;
    eng2: boolean;
  };
  engine1: { n1: number; egt: number; ff: number; n2: number };
  engine2: { n1: number; egt: number; ff: number; n2: number };
  activeTab: 'planner' | 'pfd' | 'ecam' | 'overhead' | 'checklist' | 'controls' | 'atc';
  ecamPage: 'ENG' | 'BLEED' | 'ELEC' | 'FUEL' | 'HYD' | 'APU' | 'COND';
  route: string;
  departureIcao: string;
  arrivalIcao: string;
  depElevationFt: number;
  arrElevationFt: number;
  distanceNm: number;
  timeCompression: 1 | 2 | 4;
  ilsArmed: boolean;
  landingStatus: 'IN_FLIGHT' | 'TOUCHDOWN_SUCCESS' | 'HARD_LANDING' | 'GEAR_UP_LANDING';
  speedbrakesArmed: boolean;
  seatbeltsOn: boolean;
  speedbrake: 'RET' | 'ARM' | 'HALF' | 'FULL';
  recorderLog: { event: string; timestamp: string }[];
  throttleMaster: number;
  throttleEng1: number;
  throttleEng2: number;
  ap1: boolean;
  apModeLateral: 'OFF' | 'HDG' | 'NAV' | 'LOC';
  apModeVertical: 'OFF' | 'ALT' | 'VS' | 'GS';
  locArmed: boolean;
  apprArmed: boolean;
  fdActive: boolean;
  athrActive: boolean;
  ndZoom: number;
  wxOverlay: boolean;
  completedChecklistPhases: string[];
  localizerDeviation: number; // -1 to +1
  glideslopeDeviation: number; // -1 to +1
  crossTrackNm: number;
  runwayHeading: number;
  runwayLabel: string;
  targetHeading: number;
  targetAltitude: number;
  targetSpeed: number;
  targetVs: number;
  atcClearances: AtcClearances;
  mistakes: FlightMistake[];
  touchdownVsFpm: number | null;
  hasBeenAirborne: boolean;
  missionEnded: boolean;
  viewMode: 'SPLIT' | 'WINDOW' | 'INSTRUMENTS';
  pushbackActive: boolean;
  depLocalX: number; // meters right of departure runway centerline
  depLocalZ: number; // meters ahead of departure runway threshold
  autobrake: 'OFF' | 'LOW' | 'MED' | 'MAX';
  autoTrim: boolean;
  requestedFuelKg: number;
  fuelStarved: boolean;
  proactiveAtcMessage: string | null;
  proactiveAtcTime: string | null;
  departureAirport: import('./utils/airports').AirportInfo;
  arrivalAirport: import('./utils/airports').AirportInfo;
  depWeather: import('./utils/weather').AirportWeather;
  arrWeather: import('./utils/weather').AirportWeather;
  manualChecklistIds: string[];
  structuralStress: number; // 0-100
  flapDamage: boolean;
  gearWear: number; // 0-100
  stallWarning: boolean;
  overspeedAlert: string | null;
  rollTrimBias: number; // persistent roll pull deg when damaged
  dragPenalty: number; // extra drag multiplier from damage
  apuRpm: number; // 0-100%
  apuEgt: number; // °C
  cabinTemps: { cockpit: number; fwd: number; aft: number };
  activeWaypoint: string;
  noSmokingOn: boolean;
  fuelLoaded: boolean;
  cruiseAltitudeFt: number;
  followTripPlan: boolean;
  hdgApActive: boolean;
  spdApActive: boolean;
  altApActive: boolean;
  vsApActive: boolean;
  aiTraffic: import('./utils/traffic').AiTrafficPlane[];
  tcasAlert: string | null;
  runwayConflictMsg: string | null;
  // Co-Pilot (PF / PM)
  pilotFlying: 'YOU' | 'COPILOT';
  copilotAction: string | null;
  copilotStabilizeOnEmerg: boolean;
  // Interactive Emergencies
  activeEmergencies: ActiveEmergency[];
  emergencyHistory: EmergencyHistoryEntry[];
  fireAgentsDischarged: { eng1: boolean; eng2: boolean };
  hydIsolated: { green: boolean; blue: boolean; yellow: boolean };
  oxygenMasksDeployed: boolean;
  emergencyDescentActive: boolean;
  elecBusTieApuGen: boolean;
  elecFaultBus: 'AC1' | 'AC2' | null;
  cabinAltFt: number;
  randomFailuresEnabled: boolean;
}

export interface ChecklistItem {
  id: string;
  title: string;
  condition: (overhead: OverheadState, state: FlightState, manual?: boolean) => boolean;
  completedManually?: boolean;
}

export interface ChecklistSection {
  title: string;
  phase: FlightPhase;
  items: ChecklistItem[];
}
