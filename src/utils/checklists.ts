import { ChecklistSection } from '../types';

export const CHECKLIST_SECTIONS: ChecklistSection[] = [
  {
    title: '1. ELECTRICAL & COCKPIT PREP',
    phase: 'PREFLIGHT',
    items: [
      {
        id: 'prep_bat1',
        title: 'BAT 1 — ON (Overhead → Electrical)',
        condition: (overhead) => overhead.bat1,
      },
      {
        id: 'prep_bat2',
        title: 'BAT 2 — ON (Overhead → Electrical)',
        condition: (overhead) => overhead.bat2,
      },
      {
        id: 'prep_ext_or_apu',
        title: 'EXT PWR or APU AVAIL (Overhead → APU)',
        condition: (overhead, state) => overhead.extPwr || state.apuRunning,
      },
      {
        id: 'prep_nav_logo',
        title: 'NAV / LOGO LIGHTS — ON (Overhead → Lights)',
        condition: (overhead) => overhead.lights.nav && overhead.lights.logo,
      },
      {
        id: 'prep_seatbelts',
        title: 'SEATBELT SIGNS — ON (Overhead → Cabin)',
        condition: (_, state) => state.seatbeltsOn,
      },
      {
        id: 'prep_nosmoking',
        title: 'NO SMOKING SIGNS — ON (Overhead → Cabin)',
        condition: (_, state) => state.noSmokingOn,
      },
      {
        id: 'prep_fuel_loaded',
        title: 'FUEL REQUESTED & LOADED (Trip Planner)',
        condition: (_, state) => state.fuelLoaded,
      },
    ],
  },
  {
    title: '2. BEFORE START CHECKLIST',
    phase: 'BEFORE_START',
    items: [
      {
        id: 'bs_fuel_pumps',
        title: 'FUEL PUMPS (ALL 6) — ON (Overhead → Fuel)',
        condition: (overhead) =>
          overhead.fuelPumps.left1 &&
          overhead.fuelPumps.left2 &&
          overhead.fuelPumps.center1 &&
          overhead.fuelPumps.center2 &&
          overhead.fuelPumps.right1 &&
          overhead.fuelPumps.right2,
      },
      {
        id: 'bs_apu_bleed',
        title: 'APU BLEED — ON (Overhead → APU)',
        condition: (overhead) => overhead.apuBleed,
      },
      {
        id: 'bs_beacon',
        title: 'BEACON LIGHT — ON (Warning before start)',
        condition: (overhead) => overhead.lights.beacon,
      },
      {
        id: 'bs_parking_brake',
        title: 'PARKING BRAKE — SET (Controls / Pedestal)',
        condition: (_, state) => state.parkingBrake,
      },
      {
        id: 'bs_thrust_idle',
        title: 'THRUST LEVERS — IDLE (0%–5%)',
        condition: (_, state) => state.throttleMaster <= 5,
      },
    ],
  },
  {
    title: '3. ENGINE START SEQUENCE',
    phase: 'ENGINE_START',
    items: [
      {
        id: 'es_mode_ign',
        title: 'ENG MODE SELECTOR — IGN/START (Overhead)',
        condition: (overhead, state) =>
          overhead.engineModeSelector === 'IGN_START' ||
          (state.enginesRunning.eng1 && state.enginesRunning.eng2),
      },
      {
        id: 'es_eng2_run',
        title: 'ENG 2 MASTER ON — Wait N1 > 19% (ECAM tab)',
        condition: (overhead, state) => overhead.engineMasters.eng2 && state.engine2.n1 >= 18.5,
      },
      {
        id: 'es_eng1_run',
        title: 'ENG 1 MASTER ON — Wait N1 > 19% (ECAM tab)',
        condition: (overhead, state) => overhead.engineMasters.eng1 && state.engine1.n1 >= 18.5,
      },
      {
        id: 'es_mode_norm',
        title: 'ENG MODE SELECTOR — NORM (after start)',
        condition: (overhead) => overhead.engineModeSelector === 'NORM',
      },
      {
        id: 'es_apu_bleed_off',
        title: 'APU BLEED — OFF (Overhead → APU)',
        condition: (overhead) => !overhead.apuBleed,
      },
      {
        id: 'es_apu_master_off',
        title: 'APU MASTER — OFF (Overhead → APU)',
        condition: (overhead) => !overhead.apuMaster,
      },
    ],
  },
  {
    title: '4. AFTER START & CONTROLS',
    phase: 'AFTER_START',
    items: [
      {
        id: 'as_flaps_to',
        title: 'FLAPS — SET 1 or 2 FOR TAKEOFF',
        condition: (_, state) => state.flaps === 1 || state.flaps === 2,
      },
      {
        id: 'as_speedbrake_ret',
        title: 'SPEEDBRAKE — RETRACTED (RET)',
        condition: (_, state) => state.speedbrake === 'RET',
      },
      {
        id: 'as_flight_controls',
        title: 'PITCH / ROLL CONTROLS — CHECKED (Tap)',
        condition: (_, __, manual = false) => !!manual,
        completedManually: true,
      },
      {
        id: 'as_autobrake_max',
        title: 'AUTOBRAKE — MAX (for rejected takeoff)',
        condition: (_, state) => state.autobrake === 'MAX',
      },
    ],
  },
  {
    title: '5. TAXI CHECKLIST',
    phase: 'TAXI',
    items: [
      {
        id: 'tx_taxi_light',
        title: 'TAXI / NOSE LIGHT — ON (Overhead → Lights)',
        condition: (overhead) => overhead.lights.taxi || overhead.lights.land,
      },
      {
        id: 'tx_atc_clr',
        title: 'ATC TAXI CLEARANCE — RECEIVED (ATC tab or Tap)',
        condition: (_, state, manual = false) =>
          state.atcClearances.taxi || state.atcClearances.takeoff || !!manual,
        completedManually: true,
      },
      {
        id: 'tx_park_brake_rel',
        title: 'PARKING BRAKE — RELEASED',
        condition: (_, state) => !state.parkingBrake,
      },
    ],
  },
  {
    title: '6. BEFORE TAKEOFF CHECKLIST',
    phase: 'TAKEOFF',
    items: [
      {
        id: 'to_strobe',
        title: 'STROBE LIGHTS — ON (Overhead → Lights)',
        condition: (overhead) => overhead.lights.strobe,
      },
      {
        id: 'to_land_lights',
        title: 'LANDING LIGHTS — ON (Overhead → Lights)',
        condition: (overhead) => overhead.lights.land,
      },
      {
        id: 'to_atc_clr',
        title: 'ATC TAKEOFF CLEARANCE — RECEIVED (ATC tab or Tap)',
        condition: (_, state, manual = false) =>
          state.atcClearances.takeoff || !!manual,
        completedManually: true,
      },
    ],
  },
  {
    title: '7. AFTER TAKEOFF / CLIMB (10,000 FT)',
    phase: 'CLIMB_10000',
    items: [
      {
        id: 'cl_gear_up',
        title: 'LANDING GEAR — UP (retract after liftoff)',
        condition: (_, state) => !state.gearDown,
      },
      {
        id: 'cl_flaps_0',
        title: 'FLAPS — UP (0, clean cruise profile)',
        condition: (_, state) => state.flaps === 0,
      },
      {
        id: 'cl_land_lights_off',
        title: 'LANDING LIGHTS — OFF (passing 10,000 ft)',
        condition: (overhead) => !overhead.lights.land,
      },
    ],
  },
  {
    title: '8. APPROACH CHECKLIST',
    phase: 'APPROACH',
    items: [
      {
        id: 'ap_seatbelts',
        title: 'SEATBELT SIGNS — ON (prepare cabin)',
        condition: (_, state) => state.seatbeltsOn,
      },
      {
        id: 'ap_land_lights',
        title: 'LANDING LIGHTS — ON (below 10,000 ft)',
        condition: (overhead) => overhead.lights.land,
      },
      {
        id: 'ap_speedbrake_arm',
        title: 'SPEEDBRAKE — ARMED (ARM)',
        condition: (_, state) => state.speedbrake === 'ARM' || state.speedbrakesArmed,
      },
      {
        id: 'ap_autobrake',
        title: 'AUTOBRAKE — LOW or MED',
        condition: (_, state) => state.autobrake === 'LOW' || state.autobrake === 'MED',
      },
      {
        id: 'ap_flaps_full',
        title: 'FLAPS — 3 or FULL (landing config)',
        condition: (_, state) => state.flaps >= 3,
      },
      {
        id: 'ap_gear_down',
        title: 'LANDING GEAR — DOWN (3 Green)',
        condition: (_, state) => state.gearDown,
      },
    ],
  },
  {
    title: '9. SHUTDOWN CHECKLIST',
    phase: 'SHUTDOWN',
    items: [
      {
        id: 'sd_park_brake',
        title: 'PARKING BRAKE — SET (at gate)',
        condition: (_, state) => state.parkingBrake,
      },
      {
        id: 'sd_land_strobe_off',
        title: 'LANDING & STROBE LIGHTS — OFF',
        condition: (overhead) => !overhead.lights.land && !overhead.lights.strobe,
      },
      {
        id: 'sd_eng_off',
        title: 'ENG 1 & 2 MASTERS — OFF (ECAM tab)',
        condition: (overhead) => !overhead.engineMasters.eng1 && !overhead.engineMasters.eng2,
      },
      {
        id: 'sd_beacon_off',
        title: 'BEACON LIGHT — OFF (safe to approach)',
        condition: (overhead) => !overhead.lights.beacon,
      },
      {
        id: 'sd_seatbelts_off',
        title: 'SEATBELT SIGNS — OFF',
        condition: (_, state) => !state.seatbeltsOn,
      },
      {
        id: 'sd_pumps_off',
        title: 'FUEL PUMPS — OFF (all 6)',
        condition: (overhead) =>
          !overhead.fuelPumps.left1 &&
          !overhead.fuelPumps.left2 &&
          !overhead.fuelPumps.center1 &&
          !overhead.fuelPumps.center2 &&
          !overhead.fuelPumps.right1 &&
          !overhead.fuelPumps.right2,
      },
      {
        id: 'sd_bat_off',
        title: 'BAT 1 & 2 — OFF (cold & dark)',
        condition: (overhead) => !overhead.bat1 && !overhead.bat2,
      },
    ],
  },
];
