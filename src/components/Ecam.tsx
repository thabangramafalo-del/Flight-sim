import React from 'react';
import { FlightState, OverheadState } from '../types';
import { AlertTriangle, CheckCircle, ShieldAlert } from 'lucide-react';
import { cockpitAudio } from '../utils/audio';

interface EcamProps {
  state: FlightState;
  overhead: OverheadState;
  onUpdateState: (updates: Partial<FlightState>) => void;
  onUpdateOverhead: (updates: Partial<OverheadState>) => void;
  onEmergencyAction?: (action: string) => void;
}

export const Ecam: React.FC<EcamProps> = ({ state, overhead, onUpdateState, onUpdateOverhead, onEmergencyAction }) => {
  const pages = ['ENG', 'BLEED', 'ELEC', 'FUEL', 'HYD', 'APU', 'COND'] as const;
  const activeEmergs = state.activeEmergencies.filter((e) => !e.resolved);
  const eng1Fire = activeEmergs.some((e) => e.type === 'ENG_1_FIRE');
  const eng2Fire = activeEmergs.some((e) => e.type === 'ENG_2_FIRE');
  const hydGreenLeak = activeEmergs.some((e) => e.type === 'HYD_LEAK_GREEN') && !state.hydIsolated.green;
  const hydBlueLeak = activeEmergs.some((e) => e.type === 'HYD_LEAK_BLUE') && !state.hydIsolated.blue;
  const hydYellowLeak = activeEmergs.some((e) => e.type === 'HYD_LEAK_YELLOW') && !state.hydIsolated.yellow;
  const cabinDepress = activeEmergs.some((e) => e.type === 'CABIN_DEPRESS');
  const elecFaultActive = activeEmergs.some((e) => e.type === 'ELEC_BUS_FAULT');

  const eng1Running = state.enginesRunning.eng1;
  const eng2Running = state.enginesRunning.eng2;
  const n1_1 = state.engine1.n1;
  const n1_2 = state.engine2.n1;
  const egt_1 = state.engine1.egt;
  const egt_2 = state.engine2.egt;

  const anyFuelPumpOn =
    overhead.fuelPumps.left1 ||
    overhead.fuelPumps.left2 ||
    overhead.fuelPumps.center1 ||
    overhead.fuelPumps.center2 ||
    overhead.fuelPumps.right1 ||
    overhead.fuelPumps.right2;

  const allFuelPumpsOn =
    overhead.fuelPumps.left1 &&
    overhead.fuelPumps.left2 &&
    overhead.fuelPumps.center1 &&
    overhead.fuelPumps.center2 &&
    overhead.fuelPumps.right1 &&
    overhead.fuelPumps.right2;

  // Validate engine start prerequisites (including Beacon ON & Fuel available)
  const checkEngineStartPrereqs = () => {
    const missing: string[] = [];
    if (state.fuelStarved || state.fuelKg <= 0) missing.push('FUEL LOW / ENG FUEL STARVED');
    if (!overhead.bat1 || !overhead.bat2) missing.push('BATTERY 1 & 2 REQUIRED');
    if (!overhead.lights.beacon) missing.push('BEACON OFF');
    if (!anyFuelPumpOn) missing.push('FUEL PUMPS OFF');
    if (!state.apuRunning) missing.push('APU NOT RUNNING');
    if (!overhead.apuBleed) missing.push('APU BLEED OFF');
    if (overhead.engineModeSelector !== 'IGN_START') missing.push('ENGINE MODE SELECTOR NOT IGN/START');
    return missing;
  };

  const handleToggleEngineMaster = (engNum: 1 | 2) => {
    cockpitAudio.playSwitchClick(true, state.soundEnabled);
    const isCurrentlyOn = engNum === 1 ? overhead.engineMasters.eng1 : overhead.engineMasters.eng2;

    if (!isCurrentlyOn) {
      const missing = checkEngineStartPrereqs();
      if (missing.length > 0) {
        cockpitAudio.playMasterWarning(state.soundEnabled);
        onUpdateState({ masterCaution: true });
        return;
      }
    }

    const nextEng1 = engNum === 1 ? !overhead.engineMasters.eng1 : overhead.engineMasters.eng1;
    const nextEng2 = engNum === 2 ? !overhead.engineMasters.eng2 : overhead.engineMasters.eng2;

    onUpdateOverhead({
      engineMasters: { eng1: nextEng1, eng2: nextEng2 },
    });

    const bothRunning = nextEng1 && nextEng2;
    onUpdateState({
      enginesRunning: { eng1: nextEng1, eng2: nextEng2 },
      flightPhase: bothRunning ? 'READY_FOR_TAXI' : state.flightPhase,
    });
  };

  const missingPrereqs = checkEngineStartPrereqs();

  // Live per-tick telemetry calculations
  const activeWeather = state.distanceNm <= 25 ? state.arrWeather : state.depWeather;
  const oat = activeWeather.tempC;
  const tickJitter = Math.sin(Date.now() / 420) * 0.04;

  // ENG live oil & vibration telemetry
  const oilQty1 = Math.max(9.2, 14.5 - (state.hasBeenAirborne ? 0.3 : 0) - n1_1 * 0.004);
  const oilQty2 = Math.max(9.2, 14.5 - (state.hasBeenAirborne ? 0.3 : 0) - n1_2 * 0.004);
  const oilPress1 = eng1Running ? Math.round(38 + (n1_1 / 100) * 32) : 0;
  const oilPress2 = eng2Running ? Math.round(38 + (n1_2 / 100) * 32) : 0;
  const oilTemp1 = eng1Running ? Math.round(Math.max(oat, 58 + (egt_1 / 900) * 52)) : Math.round(oat);
  const oilTemp2 = eng2Running ? Math.round(Math.max(oat, 58 + (egt_2 / 900) * 52)) : Math.round(oat);
  const vib1 = eng1Running ? Math.max(0.1, Number((0.15 + (n1_1 / 100) * 1.15 + tickJitter).toFixed(2))) : 0;
  const vib2 = eng2Running ? Math.max(0.1, Number((0.15 + (n1_2 / 100) * 1.15 - tickJitter).toFixed(2))) : 0;

  // BLEED live duct pressure & pack flow
  const apuBleedPsi = state.apuRunning && overhead.apuBleed ? 35 : 0;
  const eng1BleedPsi = eng1Running ? 26 + (n1_1 / 100) * 22 : 0;
  const eng2BleedPsi = eng2Running ? 26 + (n1_2 / 100) * 22 : 0;
  const ductPsi = Math.round(Math.max(apuBleedPsi, eng1BleedPsi, eng2BleedPsi));
  const pack1Flow = overhead.packs.pack1 && ductPsi > 15 ? Math.round(78 + Math.min(22, (ductPsi - 15) * 0.7)) : 0;
  const pack2Flow = overhead.packs.pack2 && ductPsi > 15 ? Math.round(78 + Math.min(22, (ductPsi - 15) * 0.7)) : 0;
  const bleedActive = ductPsi > 15;

  // ELEC live bus voltages & generator load %
  const activeLoads =
    (overhead.packs.pack1 ? 10 : 0) +
    (overhead.packs.pack2 ? 10 : 0) +
    (overhead.lights.land ? 6 : 0) +
    (overhead.lights.beacon ? 2 : 0) +
    (overhead.lights.strobe ? 2 : 0) +
    (anyFuelPumpOn ? 12 : 0) +
    (state.ap1 ? 8 : 0);
  const genOnlineCount = (eng1Running ? 1 : 0) + (eng2Running ? 1 : 0);
  const bat1Volt = overhead.bat1 ? Number((overhead.extPwr || state.apuRunning || genOnlineCount > 0 ? 28.1 : 27.6 - activeLoads * 0.025).toFixed(1)) : 0;
  const bat2Volt = overhead.bat2 ? Number((overhead.extPwr || state.apuRunning || genOnlineCount > 0 ? 28.0 : 27.5 - activeLoads * 0.025).toFixed(1)) : 0;
  const apuGenLoad = state.apuRunning ? Math.round(genOnlineCount > 0 ? 6 : Math.min(92, 18 + activeLoads)) : 0;
  const eng1GenLoad = eng1Running ? Math.round(Math.min(95, 16 + activeLoads / Math.max(1, genOnlineCount) + (n1_1 > 70 ? 8 : 0))) : 0;
  const eng2GenLoad = eng2Running ? Math.round(Math.min(95, 16 + activeLoads / Math.max(1, genOnlineCount) + (n1_2 > 70 ? 8 : 0))) : 0;

  // FUEL live breakdown
  const totalFuel = state.fuelKg;
  const leftTank = Math.round(totalFuel * 0.35);
  const centerTank = Math.round(totalFuel * 0.30);
  const rightTank = Math.max(0, Math.round(totalFuel) - leftTank - centerTank);
  const totalFf = Math.round(state.engine1.ff + state.engine2.ff);
  const pumpEntries = [
    { id: 'L1', on: overhead.fuelPumps.left1 },
    { id: 'L2', on: overhead.fuelPumps.left2 },
    { id: 'C1', on: overhead.fuelPumps.center1 },
    { id: 'C2', on: overhead.fuelPumps.center2 },
    { id: 'R1', on: overhead.fuelPumps.right1 },
    { id: 'R2', on: overhead.fuelPumps.right2 },
  ];

  // HYD live pressures driven by N1 / electrical power / active leaks
  const elecPowered = overhead.bat1 || overhead.bat2 || overhead.extPwr || state.apuRunning;
  const greenPsi = hydGreenLeak ? 380 : state.hydIsolated.green ? 0 : eng1Running ? Math.round(2700 + Math.min(340, n1_1 * 4)) : elecPowered && eng2Running ? 2850 : 0;
  const bluePsi = hydBlueLeak ? 420 : state.hydIsolated.blue ? 0 : elecPowered ? (eng1Running || eng2Running || state.apuRunning || overhead.extPwr ? 2980 : 1200) : 0;
  const yellowPsi = hydYellowLeak ? 390 : state.hydIsolated.yellow ? 0 : eng2Running ? Math.round(2700 + Math.min(340, n1_2 * 4)) : elecPowered && (overhead.extPwr || state.apuRunning) ? 2920 : 0;

  // Degraded / fault flags for each of the 7 ECAM buttons
  const pageFaults: Record<(typeof pages)[number], boolean> = {
    ENG:
      eng1Fire ||
      eng2Fire ||
      state.fuelStarved ||
      state.flapDamage ||
      Boolean(state.overspeedAlert?.includes('FLAPS')) ||
      vib1 > 1.35 ||
      vib2 > 1.35 ||
      (state.hasBeenAirborne && (!eng1Running || !eng2Running)),
    BLEED: !bleedActive || !overhead.packs.pack1 || !overhead.packs.pack2,
    ELEC:
      elecFaultActive ||
      state.fuelStarved ||
      (!overhead.bat1 && !overhead.bat2) ||
      (!overhead.extPwr && !state.apuRunning && genOnlineCount === 0),
    FUEL: state.fuelStarved || state.fuelKg < 800 || !anyFuelPumpOn,
    HYD:
      hydGreenLeak ||
      hydBlueLeak ||
      hydYellowLeak ||
      (state.hasBeenAirborne && (greenPsi < 2000 || yellowPsi < 2000 || bluePsi < 2000)) ||
      (state.gearWear > 40),
    APU: overhead.apuMaster && !state.apuRunning,
    COND: cabinDepress || !bleedActive || !overhead.packs.pack1 || !overhead.packs.pack2,
  };

  const hasCriticalAlert =
    eng1Fire ||
    eng2Fire ||
    cabinDepress ||
    state.fuelStarved ||
    state.flapDamage ||
    state.stallWarning ||
    Boolean(state.overspeedAlert);

  const anyPageFault = Object.values(pageFaults).some(Boolean);
  const grossWeightKg = Math.round(45500 + totalFuel);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-full p-4 bg-[#0d1117] overflow-y-auto">
      {/* ECAM UPPER E/WD & LOWER SYSTEM PAGES (Left 2 cols) */}
      <div className="lg:col-span-2 bg-[#12161b] border-2 border-[#2a323d] rounded-xl p-4 flex flex-col justify-between relative shadow-xl min-h-[550px]">
        {/* Top ECAM Subsystem Pushbutton Tabs with Active Highlight & FAULT Badges */}
        <div className="flex flex-wrap justify-between items-center border-b border-[#222831] pb-2 mb-4 gap-2">
          <div className="flex flex-wrap gap-1.5">
            {pages.map((page) => {
              const isActive = state.ecamPage === page;
              const isFault = pageFaults[page];
              return (
                <button
                  key={page}
                  onClick={() => {
                    cockpitAudio.playButtonBeep(state.soundEnabled);
                    onUpdateState({ ecamPage: page });
                  }}
                  className={`relative px-3.5 py-1.5 text-xs font-mono font-bold rounded transition-all shadow-md cursor-pointer flex items-center gap-1.5 ${
                    isActive
                      ? 'bg-emerald-600 text-white ring-2 ring-emerald-400'
                      : isFault
                      ? 'bg-amber-950/50 text-amber-300 border border-amber-500/60 hover:bg-amber-900/50'
                      : 'bg-[#181d24] text-slate-300 hover:text-white border border-[#2a323d]'
                  }`}
                  title={isFault ? `${page} degraded or unpowered` : `View ${page} system page`}
                >
                  <span>{page}</span>
                  {isFault && (
                    <span
                      className={`text-[8px] px-1 py-0.2 rounded font-bold tracking-tight ${
                        isActive ? 'bg-amber-400 text-slate-950' : 'bg-amber-500/20 text-amber-300 border border-amber-400/50'
                      }`}
                    >
                      FAULT
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <span className="text-xs font-mono text-cyan-400 tabular-nums">
            ECAM // {state.ecamPage} · OAT {oat}°C
          </span>
        </div>

        {/* UPPER E/WD ENGINE GAUGES */}
        <div className="bg-[#090d12] rounded-lg border border-[#1f2937] p-4 relative shadow-inner space-y-4 mb-4">
          <div className="flex justify-between items-center font-mono text-[11px] text-slate-400">
            <span>UPPER E/WD // ENGINE GAUGES &amp; MASTER SWITCHES</span>
            <span className="tabular-nums text-cyan-400">TOTAL FF: {totalFf.toLocaleString()} KG/H</span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Engine 1 E/WD Card */}
            <div className="bg-[#12161b] p-3 rounded-lg border border-[#2a323d] font-mono space-y-2 tabular-nums">
              <div className="flex justify-between items-center border-b border-[#222831] pb-1">
                <span className="text-cyan-400 font-bold text-xs">ENG 1</span>
                <span className={eng1Running ? 'text-emerald-400 font-bold text-[11px]' : 'text-slate-500 text-[11px]'}>
                  {eng1Running ? 'RUNNING' : state.fuelStarved ? 'FLAMEOUT' : 'SHUTDOWN'}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">N1:</span>
                <span className="text-emerald-400 font-bold">{n1_1.toFixed(1)}%</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">EGT:</span>
                <span className={`font-bold ${egt_1 > 820 ? 'text-rose-400' : 'text-amber-400'}`}>{egt_1.toFixed(0)}°C</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">FF:</span>
                <span className="text-slate-200 font-bold">{state.engine1.ff.toFixed(0)} KG/H</span>
              </div>
            </div>

            {/* Engine 2 E/WD Card */}
            <div className="bg-[#12161b] p-3 rounded-lg border border-[#2a323d] font-mono space-y-2 tabular-nums">
              <div className="flex justify-between items-center border-b border-[#222831] pb-1">
                <span className="text-cyan-400 font-bold text-xs">ENG 2</span>
                <span className={eng2Running ? 'text-emerald-400 font-bold text-[11px]' : 'text-slate-500 text-[11px]'}>
                  {eng2Running ? 'RUNNING' : state.fuelStarved ? 'FLAMEOUT' : 'SHUTDOWN'}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">N1:</span>
                <span className="text-emerald-400 font-bold">{n1_2.toFixed(1)}%</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">EGT:</span>
                <span className={`font-bold ${egt_2 > 820 ? 'text-rose-400' : 'text-amber-400'}`}>{egt_2.toFixed(0)}°C</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-slate-400">FF:</span>
                <span className="text-slate-200 font-bold">{state.engine2.ff.toFixed(0)} KG/H</span>
              </div>
            </div>
          </div>

          {/* Engine Master Switches & Fire Agent Controls */}
          <div className="grid grid-cols-2 gap-4 font-mono">
            <div className={`flex flex-wrap justify-between items-center gap-2 bg-[#12161b] p-2.5 rounded border ${eng1Fire ? 'border-rose-500 bg-rose-950/30' : 'border-[#2a323d]'}`}>
              <span className={`text-xs font-bold ${eng1Fire ? 'text-rose-300' : 'text-cyan-300'}`}>
                {eng1Fire ? 'ENG 1 FIRE!' : 'MASTER 1'}
              </span>
              <div className="flex gap-1.5">
                {eng1Fire && onEmergencyAction && (
                  <button
                    onClick={() => onEmergencyAction('FIRE_AGENT_1')}
                    disabled={state.fireAgentsDischarged.eng1}
                    className="px-2 py-1 rounded text-[10px] font-bold bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white cursor-pointer"
                  >
                    {state.fireAgentsDischarged.eng1 ? 'AGENT DONE' : 'FIRE AGENT'}
                  </button>
                )}
                <button
                  onClick={() => handleToggleEngineMaster(1)}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all shadow-md cursor-pointer ${
                    overhead.engineMasters.eng1 ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  {overhead.engineMasters.eng1 ? 'ON (RUN)' : 'OFF'}
                </button>
              </div>
            </div>
            <div className={`flex flex-wrap justify-between items-center gap-2 bg-[#12161b] p-2.5 rounded border ${eng2Fire ? 'border-rose-500 bg-rose-950/30' : 'border-[#2a323d]'}`}>
              <span className={`text-xs font-bold ${eng2Fire ? 'text-rose-300' : 'text-cyan-300'}`}>
                {eng2Fire ? 'ENG 2 FIRE!' : 'MASTER 2'}
              </span>
              <div className="flex gap-1.5">
                {eng2Fire && onEmergencyAction && (
                  <button
                    onClick={() => onEmergencyAction('FIRE_AGENT_2')}
                    disabled={state.fireAgentsDischarged.eng2}
                    className="px-2 py-1 rounded text-[10px] font-bold bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white cursor-pointer"
                  >
                    {state.fireAgentsDischarged.eng2 ? 'AGENT DONE' : 'FIRE AGENT'}
                  </button>
                )}
                <button
                  onClick={() => handleToggleEngineMaster(2)}
                  className={`px-3 py-1 rounded text-xs font-bold transition-all shadow-md cursor-pointer ${
                    overhead.engineMasters.eng2 ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                  }`}
                >
                  {overhead.engineMasters.eng2 ? 'ON (RUN)' : 'OFF'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* LOWER ECAM SYSTEM PAGE CARD */}
        <div className="bg-[#090d12] rounded-lg border border-[#1f2937] p-4 relative shadow-inner font-mono text-xs space-y-3 tabular-nums">
          <div className="flex justify-between items-center border-b border-[#222831] pb-2">
            <span className="font-bold text-emerald-400 tracking-wider uppercase">
              LOWER ECAM // {state.ecamPage} SYSTEM PAGE
            </span>
            <span className={`text-[10px] font-bold ${pageFaults[state.ecamPage] ? 'text-amber-400' : 'text-emerald-400'}`}>
              {pageFaults[state.ecamPage] ? 'DEGRADED / ADVISORY' : 'LIVE · NOMINAL'}
            </span>
          </div>

          {/* ENG Page Card */}
          {state.ecamPage === 'ENG' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-[#12161b] p-3 rounded border border-[#2a323d] space-y-1.5">
                  <div className="text-cyan-400 font-bold border-b border-[#222831] pb-1">ENGINE 1 OIL &amp; VIB</div>
                  <div className="flex justify-between"><span>OIL QTY:</span><span className="text-emerald-400 font-bold">{oilQty1.toFixed(1)} QT</span></div>
                  <div className="flex justify-between"><span>OIL PRESS:</span><span className={eng1Running ? 'text-emerald-400 font-bold' : 'text-slate-500 font-bold'}>{oilPress1} PSI</span></div>
                  <div className="flex justify-between"><span>OIL TEMP:</span><span className={oilTemp1 > 105 ? 'text-rose-400 font-bold' : 'text-amber-400 font-bold'}>{oilTemp1}°C</span></div>
                  <div className="flex justify-between"><span>VIBRATION:</span><span className={vib1 > 1.2 ? 'text-amber-400 font-bold' : 'text-cyan-400 font-bold'}>{vib1.toFixed(2)} IPS</span></div>
                </div>
                <div className="bg-[#12161b] p-3 rounded border border-[#2a323d] space-y-1.5">
                  <div className="text-cyan-400 font-bold border-b border-[#222831] pb-1">ENGINE 2 OIL &amp; VIB</div>
                  <div className="flex justify-between"><span>OIL QTY:</span><span className="text-emerald-400 font-bold">{oilQty2.toFixed(1)} QT</span></div>
                  <div className="flex justify-between"><span>OIL PRESS:</span><span className={eng2Running ? 'text-emerald-400 font-bold' : 'text-slate-500 font-bold'}>{oilPress2} PSI</span></div>
                  <div className="flex justify-between"><span>OIL TEMP:</span><span className={oilTemp2 > 105 ? 'text-rose-400 font-bold' : 'text-amber-400 font-bold'}>{oilTemp2}°C</span></div>
                  <div className="flex justify-between"><span>VIBRATION:</span><span className={vib2 > 1.2 ? 'text-amber-400 font-bold' : 'text-cyan-400 font-bold'}>{vib2.toFixed(2)} IPS</span></div>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3 text-center text-[11px]">
                <div className="bg-[#12161b] p-2 rounded border border-[#2a323d]">
                  <span className="text-slate-400">STRESS: </span>
                  <span className={state.structuralStress > 50 ? 'text-rose-400 font-bold' : state.structuralStress > 10 ? 'text-amber-400 font-bold' : 'text-emerald-400 font-bold'}>
                    {Math.round(state.structuralStress)}%
                  </span>
                </div>
                <div className="bg-[#12161b] p-2 rounded border border-[#2a323d]">
                  <span className="text-slate-400">FLAPS: </span>
                  <span className={state.flapDamage ? 'text-rose-400 font-bold' : 'text-cyan-400 font-bold'}>
                    {state.flapDamage ? 'DAMAGED' : state.flaps === 0 ? 'UP' : state.flaps === 4 ? 'FULL' : `CONF ${state.flaps}`}
                  </span>
                </div>
                <div className="bg-[#12161b] p-2 rounded border border-[#2a323d]">
                  <span className="text-slate-400">GEAR WEAR: </span>
                  <span className={state.gearWear > 40 ? 'text-amber-400 font-bold' : 'text-emerald-400 font-bold'}>
                    {Math.round(state.gearWear)}%
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* BLEED Page Card */}
          {state.ecamPage === 'BLEED' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="bg-[#12161b] p-3 rounded border border-[#2a323d] space-y-1">
                  <div className="text-slate-400 text-[10px]">DUCT PRESSURE</div>
                  <div className={`font-bold text-sm ${bleedActive ? 'text-emerald-400' : 'text-amber-400'}`}>{ductPsi} PSI</div>
                  <div className="text-[10px] text-slate-500">
                    SRC: {apuBleedPsi >= eng1BleedPsi && apuBleedPsi >= eng2BleedPsi && apuBleedPsi > 0 ? 'APU' : eng1Running || eng2Running ? 'ENG' : 'NONE'}
                  </div>
                </div>
                <div className="bg-[#12161b] p-3 rounded border border-[#2a323d] space-y-1">
                  <div className="text-slate-400 text-[10px]">PACK 1 FLOW</div>
                  <div className={`font-bold text-sm ${pack1Flow > 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {pack1Flow > 0 ? `${pack1Flow}%` : 'OFF'}
                  </div>
                  <div className="text-[10px] text-slate-500">{overhead.packs.pack1 ? 'VALVE OPEN' : 'VALVE SHUT'}</div>
                </div>
                <div className="bg-[#12161b] p-3 rounded border border-[#2a323d] space-y-1">
                  <div className="text-slate-400 text-[10px]">PACK 2 FLOW</div>
                  <div className={`font-bold text-sm ${pack2Flow > 0 ? 'text-emerald-400' : 'text-amber-400'}`}>
                    {pack2Flow > 0 ? `${pack2Flow}%` : 'OFF'}
                  </div>
                  <div className="text-[10px] text-slate-500">{overhead.packs.pack2 ? 'VALVE OPEN' : 'VALVE SHUT'}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-[11px] bg-[#12161b] p-2.5 rounded border border-[#2a323d]">
                <div className="flex justify-between"><span>ENG 1 BLEED:</span><span className={eng1Running ? 'text-emerald-400' : 'text-slate-500'}>{Math.round(eng1BleedPsi)} PSI</span></div>
                <div className="flex justify-between"><span>ENG 2 BLEED:</span><span className={eng2Running ? 'text-emerald-400' : 'text-slate-500'}>{Math.round(eng2BleedPsi)} PSI</span></div>
              </div>
            </div>
          )}

          {/* ELEC Page Card */}
          {state.ecamPage === 'ELEC' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="bg-[#12161b] p-3 rounded border border-[#2a323d] space-y-1">
                  <div className="text-slate-400 text-[10px]">BAT 1 / BAT 2</div>
                  <div className={bat1Volt > 0 ? 'text-cyan-400 font-bold' : 'text-amber-400 font-bold'}>{bat1Volt.toFixed(1)}V / {bat2Volt.toFixed(1)}V</div>
                  <div className="text-[10px] text-slate-500">{overhead.bat1 && overhead.bat2 ? 'DC BUS TIED' : 'PARTIAL'}</div>
                </div>
                <div className="bg-[#12161b] p-3 rounded border border-[#2a323d] space-y-1">
                  <div className="text-slate-400 text-[10px]">EXTERNAL PWR</div>
                  <div className={overhead.extPwr ? 'text-emerald-400 font-bold' : 'text-slate-500'}>{overhead.extPwr ? '115V / 400Hz' : 'OFF'}</div>
                  <div className="text-[10px] text-slate-500">{overhead.extPwr ? 'CONNECTED' : 'AVAIL'}</div>
                </div>
                <div className="bg-[#12161b] p-3 rounded border border-[#2a323d] space-y-1">
                  <div className="text-slate-400 text-[10px]">APU GENERATOR</div>
                  <div className={state.apuRunning ? 'text-emerald-400 font-bold' : 'text-slate-500'}>{state.apuRunning ? `${apuGenLoad}% LOAD` : 'OFF'}</div>
                  <div className="text-[10px] text-slate-500">{state.apuRunning ? (state.elecBusTieApuGen ? 'FEEDING AC BUS' : '115V ONLINE') : 'STANDBY'}</div>
                </div>
                <div className={`bg-[#12161b] p-3 rounded border space-y-1 ${elecFaultActive ? 'border-amber-500 bg-amber-950/30' : 'border-[#2a323d]'}`}>
                  <div className="text-slate-400 text-[10px]">AC BUS 1 / 2</div>
                  <div className={elecFaultActive ? 'text-amber-400 font-bold' : genOnlineCount > 0 ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                    {elecFaultActive && state.elecFaultBus === 'AC1' ? 'FAULT' : `${eng1GenLoad}%`} / {elecFaultActive && state.elecFaultBus === 'AC2' ? 'FAULT' : `${eng2GenLoad}%`}
                  </div>
                  <div className="text-[10px] text-slate-500">{state.elecBusTieApuGen ? 'BUS TIED' : elecFaultActive ? 'SINGLE BUS LOST' : genOnlineCount === 2 ? 'BOTH ONLINE' : 'STANDBY'}</div>
                </div>
              </div>
              {onEmergencyAction && (
                <div className="flex flex-wrap items-center justify-between gap-2 bg-[#12161b] p-2.5 rounded border border-[#2a323d]">
                  <span className="text-[10px] text-slate-300">
                    {elecFaultActive ? `AC ${state.elecFaultBus || 'BUS'} FAULT — TRANSFER TO APU / CROSS-TIE` : 'BUS TIE & APU GEN TRANSFER'}
                  </span>
                  <div className="flex gap-2">
                    {!state.apuRunning && (
                      <button
                        onClick={() => onEmergencyAction('QUICK_START_APU')}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[10px] font-bold cursor-pointer"
                      >
                        START APU
                      </button>
                    )}
                    <button
                      onClick={() => onEmergencyAction('ELEC_APU_TRANSFER')}
                      className={`px-2.5 py-1 rounded text-[10px] font-bold cursor-pointer ${
                        state.elecBusTieApuGen ? 'bg-emerald-600 text-white' : 'bg-amber-600 hover:bg-amber-500 text-white'
                      }`}
                    >
                      {state.elecBusTieApuGen ? 'APU GEN / TIE ON' : 'ENGAGE BUS TIE'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* FUEL Page Card */}
          {state.ecamPage === 'FUEL' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-3 text-center">
                {[
                  { label: 'LEFT WING TANK', kg: leftTank, cap: 6650 },
                  { label: 'CENTER TANK', kg: centerTank, cap: 5700 },
                  { label: 'RIGHT WING TANK', kg: rightTank, cap: 6650 },
                ].map((tank) => {
                  const pct = Math.max(0, Math.min(100, Math.round((tank.kg / tank.cap) * 100)));
                  return (
                    <div key={tank.label} className="bg-[#12161b] p-3 rounded border border-[#2a323d] space-y-1.5">
                      <div className="text-slate-400 text-[10px]">{tank.label}</div>
                      <div className={`font-bold text-sm ${tank.kg < 300 ? 'text-rose-400' : 'text-cyan-400'}`}>
                        {tank.kg.toLocaleString()} KG
                      </div>
                      <div className="h-1.5 bg-[#090d12] rounded overflow-hidden">
                        <div
                          className={`h-full transition-all ${tank.kg < 300 ? 'bg-rose-500' : 'bg-cyan-500'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="bg-[#12161b] p-2.5 rounded border border-[#2a323d] space-y-2">
                <div className="flex justify-between items-center text-[11px]">
                  <span className="text-slate-400">INDIVIDUAL FEED PUMPS:</span>
                  <span className={allFuelPumpsOn ? 'text-emerald-400 font-bold' : anyFuelPumpOn ? 'text-cyan-300 font-bold' : 'text-amber-400 font-bold'}>
                    {allFuelPumpsOn ? 'ALL 6 PRESSURIZED' : anyFuelPumpOn ? 'PARTIAL FEED' : 'LOW PRESSURE'}
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-1.5 text-center">
                  {pumpEntries.map((p) => (
                    <div
                      key={p.id}
                      className={`py-1 rounded text-[10px] font-bold border ${
                        p.on
                          ? 'bg-emerald-950/50 text-emerald-300 border-emerald-500/50'
                          : 'bg-amber-950/30 text-amber-400 border-amber-500/40'
                      }`}
                    >
                      {p.id} {p.on ? 'ON' : 'OFF'}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* HYD Page Card */}
          {state.ecamPage === 'HYD' && (
            <div className="grid grid-cols-3 gap-3 text-center">
              {[
                { key: 'GREEN' as const, name: 'GREEN SYSTEM', psi: greenPsi, src: 'ENG 1 PUMP', leak: hydGreenLeak, isolated: state.hydIsolated.green },
                { key: 'BLUE' as const, name: 'BLUE SYSTEM', psi: bluePsi, src: 'ELEC PUMP', leak: hydBlueLeak, isolated: state.hydIsolated.blue },
                { key: 'YELLOW' as const, name: 'YELLOW SYSTEM', psi: yellowPsi, src: 'ENG 2 / ELEC', leak: hydYellowLeak, isolated: state.hydIsolated.yellow },
              ].map((sys) => (
                <div key={sys.name} className={`bg-[#12161b] p-3 rounded border space-y-2 ${sys.leak ? 'border-rose-500 bg-rose-950/30' : 'border-[#2a323d]'}`}>
                  <div className="text-slate-400 text-[10px]">{sys.name}</div>
                  <div className={`font-bold text-sm ${sys.leak ? 'text-rose-400' : sys.psi >= 2500 ? 'text-emerald-400' : sys.psi > 0 ? 'text-amber-400' : 'text-slate-500'}`}>
                    {sys.psi.toLocaleString()} PSI
                  </div>
                  <div className="text-[10px] text-slate-500">{sys.leak ? 'LOW PRESS / LEAK' : sys.isolated ? 'ISOLATED' : sys.src}</div>
                  {onEmergencyAction && (
                    <button
                      onClick={() => onEmergencyAction(`ISOLATE_HYD_${sys.key}`)}
                      className={`w-full py-1 rounded text-[10px] font-bold cursor-pointer ${
                        sys.isolated ? 'bg-slate-700 text-slate-300' : sys.leak ? 'bg-amber-600 hover:bg-amber-500 text-white' : 'bg-[#181d24] text-slate-400 border border-[#2a323d]'
                      }`}
                    >
                      {sys.isolated ? 'ISOLATED' : 'ISOLATE VALVE'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* APU Page Card */}
          {state.ecamPage === 'APU' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="bg-[#12161b] p-3 rounded border border-[#2a323d] space-y-1">
                <div className="text-slate-400 text-[10px]">APU N%</div>
                <div className={`font-bold text-sm ${state.apuRpm >= 95 ? 'text-emerald-400' : state.apuRpm > 5 ? 'text-cyan-400' : 'text-slate-500'}`}>
                  {state.apuRpm.toFixed(1)}%
                </div>
              </div>
              <div className="bg-[#12161b] p-3 rounded border border-[#2a323d] space-y-1">
                <div className="text-slate-400 text-[10px]">APU EGT</div>
                <div className={`font-bold text-sm ${state.apuEgt > 620 ? 'text-rose-400' : state.apuEgt > 100 ? 'text-amber-400' : 'text-slate-500'}`}>
                  {Math.round(state.apuEgt)}°C
                </div>
              </div>
              <div className="bg-[#12161b] p-3 rounded border border-[#2a323d] space-y-1">
                <div className="text-slate-400 text-[10px]">APU AVAIL</div>
                <div className={`font-bold text-sm ${state.apuRunning ? 'text-emerald-400' : overhead.apuMaster ? 'text-amber-400' : 'text-slate-500'}`}>
                  {state.apuRunning ? 'AVAIL' : overhead.apuMaster ? 'STARTING' : 'OFF'}
                </div>
              </div>
              <div className="bg-[#12161b] p-3 rounded border border-[#2a323d] space-y-1">
                <div className="text-slate-400 text-[10px]">APU BLEED</div>
                <div className={`font-bold text-sm ${overhead.apuBleed && state.apuRunning ? 'text-emerald-400' : overhead.apuBleed ? 'text-amber-400' : 'text-slate-500'}`}>
                  {overhead.apuBleed ? (state.apuRunning ? 'OPEN' : 'NO AIR') : 'CLOSED'}
                </div>
              </div>
            </div>
          )}

          {/* COND Page Card */}
          {state.ecamPage === 'COND' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                {[
                  { label: 'COCKPIT ZONE', temp: `${state.cabinTemps.cockpit.toFixed(1)}°C`, bad: Math.abs(state.cabinTemps.cockpit - 22) > 4 },
                  { label: 'FWD CABIN', temp: `${state.cabinTemps.fwd.toFixed(1)}°C`, bad: Math.abs(state.cabinTemps.fwd - 22) > 4 },
                  { label: 'AFT CABIN', temp: `${state.cabinTemps.aft.toFixed(1)}°C`, bad: Math.abs(state.cabinTemps.aft - 22) > 4 },
                  { label: 'CABIN ALT', temp: `${Math.round(state.cabinAltFt).toLocaleString()} FT`, bad: state.cabinAltFt > 9500 },
                ].map((z) => (
                  <div key={z.label} className={`bg-[#12161b] p-3 rounded border space-y-1 ${z.bad && z.label === 'CABIN ALT' ? 'border-rose-500 bg-rose-950/30' : 'border-[#2a323d]'}`}>
                    <div className="text-slate-400 text-[10px]">{z.label}</div>
                    <div className={`font-bold text-sm ${z.bad ? (z.label === 'CABIN ALT' ? 'text-rose-400' : 'text-amber-400') : 'text-cyan-400'}`}>
                      {z.temp}
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap justify-between items-center gap-2 bg-[#12161b] p-2.5 rounded border border-[#2a323d] text-[11px]">
                <span className="text-slate-400">AMBIENT OAT ({state.distanceNm <= 25 ? state.arrivalIcao : state.departureIcao}): <span className="text-white font-bold">{oat}°C</span></span>
                <div className="flex items-center gap-2">
                  {onEmergencyAction && (cabinDepress || state.oxygenMasksDeployed) && (
                    <>
                      <button
                        onClick={() => onEmergencyAction('DEPLOY_OXYGEN')}
                        className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${state.oxygenMasksDeployed ? 'bg-emerald-600 text-white' : 'bg-cyan-600 text-white'}`}
                      >
                        {state.oxygenMasksDeployed ? 'OXY MASKS ON' : 'DEPLOY OXYGEN'}
                      </button>
                      <button
                        onClick={() => onEmergencyAction('EMERG_DESCENT')}
                        className="px-2 py-1 rounded bg-rose-700 hover:bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                      >
                        EMERG DESCENT
                      </button>
                    </>
                  )}
                  <span className={cabinDepress ? 'text-rose-400 font-bold' : pack1Flow > 0 || pack2Flow > 0 ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                    {cabinDepress ? 'DEPRESSURIZATION!' : pack1Flow > 0 || pack2Flow > 0 ? 'PACKS REGULATING' : 'NO PACK FLOW'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom ECAM Status Line */}
        <div className="bg-[#090d12] p-2 rounded border border-[#1f2937] flex justify-between text-xs font-mono text-slate-400 mt-3 tabular-nums">
          <div>GW: <span className="text-white">{grossWeightKg.toLocaleString()} KG</span></div>
          <div>TOTAL FUEL: <span className={totalFuel < 800 ? 'text-rose-400 font-bold' : 'text-amber-400'}>{Math.round(totalFuel).toLocaleString()} KG</span></div>
          <div>
            SYSTEM STATUS:{' '}
            <span className={hasCriticalAlert ? 'text-rose-400 font-bold' : anyPageFault ? 'text-amber-400 font-bold' : 'text-emerald-400 font-bold'}>
              {hasCriticalAlert ? 'WARNING' : anyPageFault ? 'CAUTION' : 'NORMAL'}
            </span>
          </div>
        </div>
      </div>

      {/* ECAM WARNING & CAUTION DISPLAY (Right col) */}
      <div className="bg-[#12161b] border-2 border-[#2a323d] rounded-xl p-4 flex flex-col justify-between shadow-xl min-h-[550px]">
        <div>
          <div className="flex justify-between items-center border-b border-[#222831] pb-2 mb-4">
            <span className="text-xs font-mono font-bold text-amber-400 tracking-wider">ECAM WARNING / CAUTIONS</span>
            <div className="flex space-x-2">
              <button
                onClick={() => {
                  cockpitAudio.playMasterWarning(state.soundEnabled);
                  onUpdateState({ masterWarning: !state.masterWarning });
                }}
                className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded cursor-pointer ${
                  state.masterWarning || hasCriticalAlert ? 'bg-rose-600 text-white animate-pulse' : 'bg-[#181d24] text-slate-400 border border-[#2a323d]'
                }`}
              >
                WARN
              </button>
              <button
                onClick={() => {
                  cockpitAudio.playButtonBeep(state.soundEnabled);
                  onUpdateState({ masterCaution: !state.masterCaution });
                }}
                className={`px-2 py-0.5 text-[10px] font-mono font-bold rounded cursor-pointer ${
                  state.masterCaution || anyPageFault ? 'bg-amber-600 text-white' : 'bg-[#181d24] text-slate-400 border border-[#2a323d]'
                }`}
              >
                CAUT
              </button>
            </div>
          </div>

          {/* Active Warnings / Alerts */}
          <div className="space-y-2 font-mono text-xs">
            {activeEmergs.map((em) => (
              <div
                key={em.id}
                className={`p-3 rounded border space-y-1 font-bold ${
                  em.severity === 'WARNING'
                    ? 'bg-rose-950/70 border-rose-500 text-rose-200'
                    : 'bg-amber-950/60 border-amber-500 text-amber-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ShieldAlert className={`w-4 h-4 shrink-0 ${em.severity === 'WARNING' ? 'text-rose-400' : 'text-amber-400'}`} />
                    <span>{em.title}</span>
                  </div>
                  <button
                    onClick={() => onUpdateState({ ecamPage: em.ecamPage })}
                    className="px-1.5 py-0.5 rounded bg-black/30 text-[9px] text-cyan-300 cursor-pointer"
                  >
                    {em.ecamPage}
                  </button>
                </div>
                <div className="text-[10px] font-normal text-slate-200">{em.detail}</div>
              </div>
            ))}

            {state.fuelStarved && (
              <div className="p-3 bg-rose-950/60 border border-rose-500 text-rose-200 rounded flex items-center space-x-2 font-bold">
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                <span>FUEL LOW / ENG FUEL STARVED</span>
              </div>
            )}

            {state.stallWarning && (
              <div className="p-3 bg-rose-950/60 border border-rose-500 text-rose-200 rounded flex items-center space-x-2 font-bold">
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                <span>STALL WARNING — LOWER NOSE &amp; ADD THRUST</span>
              </div>
            )}

            {state.overspeedAlert && (
              <div className="p-3 bg-rose-950/60 border border-rose-500 text-rose-200 rounded space-y-1">
                <div className="flex items-center space-x-2 font-bold">
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{state.overspeedAlert}</span>
                </div>
                <div className="text-[10px] text-rose-300">
                  STRUCTURAL STRESS: {Math.round(state.structuralStress)}% — REDUCE SPEED OR RETRACT
                </div>
              </div>
            )}

            {state.flapDamage && (
              <div className="p-3 bg-amber-950/60 border border-amber-500 text-amber-200 rounded flex items-center space-x-2 font-bold">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                <span>FLAP ASYMMETRY / STRUCTURAL DAMAGE (DRAG + TRIM PULL)</span>
              </div>
            )}

            {state.gearWear > 40 && (
              <div className="p-2.5 bg-amber-950/40 border border-amber-500/50 text-amber-300 rounded text-[11px]">
                L/G OVERLOAD WEAR: {Math.round(state.gearWear)}%
              </div>
            )}

            {missingPrereqs.length > 0 && (
              <div className="p-3 bg-amber-950/40 border border-amber-500/50 text-amber-300 rounded space-y-1">
                <div className="flex items-center space-x-2 font-bold">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>START PREREQUISITES MISSING:</span>
                </div>
                <ul className="list-disc list-inside pl-4 text-[11px] space-y-0.5 text-amber-200">
                  {missingPrereqs.map((req, idx) => (
                    <li key={idx}>{req}</li>
                  ))}
                </ul>
              </div>
            )}

            {missingPrereqs.length === 0 && !eng1Running && !eng2Running && (
              <div className="p-2.5 bg-cyan-950/30 border border-cyan-500/40 text-cyan-300 rounded flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>READY FOR ENGINE START</span>
              </div>
            )}

            {(eng1Running || eng2Running) && !hasCriticalAlert && (
              <div className="p-2.5 bg-emerald-950/30 border border-emerald-500/40 text-emerald-300 rounded flex items-center space-x-2">
                <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>ENGINES ACTIVE // LIVE TELEMETRY STABLE</span>
              </div>
            )}
          </div>
        </div>

        {/* Memo Section */}
        <div className="bg-[#090d12] p-3 rounded border border-[#1f2937] font-mono text-xs space-y-1 mt-4">
          <div className="text-slate-500 border-b border-[#1f2937] pb-1 mb-1">MEMO</div>
          <div className="text-cyan-400">WAYPOINT: {state.activeWaypoint}</div>
          <div className={overhead.lights.beacon ? 'text-emerald-400' : 'text-amber-400'}>
            BEACON: {overhead.lights.beacon ? 'ON' : 'OFF'}
          </div>
          <div className={overhead.engineModeSelector === 'IGN_START' ? 'text-emerald-400' : 'text-amber-400'}>
            ENG MODE: {overhead.engineModeSelector}
          </div>
          <div className={state.flapDamage ? 'text-rose-400' : 'text-cyan-400'}>
            FLAPS/SLATS: {state.flapDamage ? 'DAMAGED' : state.flaps === 0 ? 'CLEAN' : `POS ${state.flaps}`}
          </div>
        </div>
      </div>
    </div>
  );
};
