import { ActiveEmergency, EmergencyStep, EmergencyType, FlightState, OverheadState } from '../types';

export interface EmergencyTemplate {
  type: EmergencyType;
  title: string;
  shortLabel: string;
  severity: 'WARNING' | 'CAUTION';
  ecamPage: ActiveEmergency['ecamPage'];
  detail: string;
  callout: string;
}

export const EMERGENCY_TEMPLATES: Record<EmergencyType, EmergencyTemplate> = {
  ENG_1_FIRE: {
    type: 'ENG_1_FIRE',
    title: 'ENG 1 FIRE',
    shortLabel: 'ENG 1 FIRE',
    severity: 'WARNING',
    ecamPage: 'ENG',
    detail: 'High EGT / fire loop detected on Engine 1 nacelle. Idle lever, shut ENG 1 MASTER OFF, and discharge Agent 1.',
    callout: 'Master warning. Engine one fire. Pull thrust lever one idle, engine one master off, discharge fire agent.',
  },
  ENG_2_FIRE: {
    type: 'ENG_2_FIRE',
    title: 'ENG 2 FIRE',
    shortLabel: 'ENG 2 FIRE',
    severity: 'WARNING',
    ecamPage: 'ENG',
    detail: 'High EGT / fire loop detected on Engine 2 nacelle. Idle lever, shut ENG 2 MASTER OFF, and discharge Agent 2.',
    callout: 'Master warning. Engine two fire. Pull thrust lever two idle, engine two master off, discharge fire agent.',
  },
  HYD_LEAK_GREEN: {
    type: 'HYD_LEAK_GREEN',
    title: 'HYD GREEN SYS LEAK',
    shortLabel: 'HYD GREEN',
    severity: 'CAUTION',
    ecamPage: 'HYD',
    detail: 'Green hydraulic circuit losing pressure. Expect heavier roll response & reduced braking until isolated.',
    callout: 'Master caution. Green hydraulic system low pressure. Check ECAM hydraulic page and isolate leak.',
  },
  HYD_LEAK_BLUE: {
    type: 'HYD_LEAK_BLUE',
    title: 'HYD BLUE SYS LEAK',
    shortLabel: 'HYD BLUE',
    severity: 'CAUTION',
    ecamPage: 'HYD',
    detail: 'Blue electric hydraulic circuit leaking. Flight controls degraded — isolate BLUE valve on HYD ECAM.',
    callout: 'Master caution. Blue hydraulic system leak. Isolate blue circuit on ECAM.',
  },
  HYD_LEAK_YELLOW: {
    type: 'HYD_LEAK_YELLOW',
    title: 'HYD YELLOW SYS LEAK',
    shortLabel: 'HYD YELLOW',
    severity: 'CAUTION',
    ecamPage: 'HYD',
    detail: 'Yellow hydraulic pressure dropping. Alternate/autobrake efficiency degraded until isolated.',
    callout: 'Master caution. Yellow hydraulic system low pressure. Isolate yellow circuit on ECAM.',
  },
  CABIN_DEPRESS: {
    type: 'CABIN_DEPRESS',
    title: 'CABIN DEPRESSURIZATION',
    shortLabel: 'CABIN DEPRESS',
    severity: 'WARNING',
    ecamPage: 'COND',
    detail: 'Cabin altitude climbing rapidly. Deploy oxygen masks and descend immediately below 10,000 ft MSL.',
    callout: 'Master warning. Cabin altitude excessive. Deploy oxygen masks and descend below ten thousand feet.',
  },
  ELEC_BUS_FAULT: {
    type: 'ELEC_BUS_FAULT',
    title: 'ELEC AC BUS FAULT',
    shortLabel: 'ELEC BUS FAULT',
    severity: 'CAUTION',
    ecamPage: 'ELEC',
    detail: 'Engine generator tripped offline, dropping primary AC bus. Start APU (if off) and engage APU GEN / BUS TIE transfer.',
    callout: 'Master caution. Electrical AC bus fault. Check ECAM elec page and transfer to APU or cross-tie generator.',
  },
};

export const EMERGENCY_LIST: EmergencyTemplate[] = Object.values(EMERGENCY_TEMPLATES);

export function createEmergency(type: EmergencyType): ActiveEmergency {
  const tpl = EMERGENCY_TEMPLATES[type];
  const now = new Date();
  return {
    id: `${type}_${now.getTime()}`,
    type,
    title: tpl.title,
    severity: tpl.severity,
    ecamPage: tpl.ecamPage,
    triggeredAt: now.toUTCString().slice(17, 25) + ' UTC',
    triggeredMs: now.getTime(),
    resolved: false,
    highThrustTimerSec: 0,
    detail: tpl.detail,
  };
}

export function getEmergencySteps(
  em: ActiveEmergency,
  state: FlightState,
  overhead: OverheadState
): EmergencyStep[] {
  switch (em.type) {
    case 'ENG_1_FIRE':
      return [
        { id: 'thr1_idle', label: 'Thrust Lever 1 → IDLE (≤ 5%)', done: state.throttleEng1 <= 5 },
        { id: 'eng1_off', label: 'ENG 1 MASTER → OFF', done: !overhead.engineMasters.eng1 },
        { id: 'agent1', label: 'Discharge ENG 1 Fire Agent', done: state.fireAgentsDischarged.eng1 },
      ];
    case 'ENG_2_FIRE':
      return [
        { id: 'thr2_idle', label: 'Thrust Lever 2 → IDLE (≤ 5%)', done: state.throttleEng2 <= 5 },
        { id: 'eng2_off', label: 'ENG 2 MASTER → OFF', done: !overhead.engineMasters.eng2 },
        { id: 'agent2', label: 'Discharge ENG 2 Fire Agent', done: state.fireAgentsDischarged.eng2 },
      ];
    case 'HYD_LEAK_GREEN':
      return [
        { id: 'iso_g', label: 'Isolate GREEN hydraulic leak valve', done: state.hydIsolated.green },
      ];
    case 'HYD_LEAK_BLUE':
      return [
        { id: 'iso_b', label: 'Isolate BLUE hydraulic leak valve', done: state.hydIsolated.blue },
      ];
    case 'HYD_LEAK_YELLOW':
      return [
        { id: 'iso_y', label: 'Isolate YELLOW hydraulic leak valve', done: state.hydIsolated.yellow },
      ];
    case 'CABIN_DEPRESS':
      return [
        { id: 'oxy', label: 'Deploy Passenger Oxygen Masks', done: state.oxygenMasksDeployed },
        { id: 'desc10k', label: 'Descend ≤ 10,000 ft MSL', done: state.altitude <= 10050 },
      ];
    case 'ELEC_BUS_FAULT': {
      const backupSourceReady =
        state.apuRunning ||
        (state.elecFaultBus === 'AC1' ? state.enginesRunning.eng2 : state.enginesRunning.eng1);
      return [
        {
          id: 'src',
          label: 'APU running or remaining ENG GEN online',
          done: backupSourceReady,
        },
        {
          id: 'tie',
          label: 'Engage APU GEN / BUS TIE Transfer',
          done: state.elecBusTieApuGen,
        },
      ];
    }
  }
}

export function isEmergencyResolved(
  em: ActiveEmergency,
  state: FlightState,
  overhead: OverheadState
): boolean {
  return getEmergencySteps(em, state, overhead).every((s) => s.done);
}
