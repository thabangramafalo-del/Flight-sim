import React from 'react';
import { OverheadState, FlightState } from '../types';
import { Zap, Flame, Wind, Droplets, Sun, Power, Sliders } from 'lucide-react';
import { cockpitAudio } from '../utils/audio';

interface OverheadPanelProps {
  overhead: OverheadState;
  state: FlightState;
  onUpdateOverhead: (updates: Partial<OverheadState>) => void;
  onUpdateState: (updates: Partial<FlightState>) => void;
}

export const OverheadPanel: React.FC<OverheadPanelProps> = ({
  overhead,
  state,
  onUpdateOverhead,
  onUpdateState,
}) => {
  const toggleSwitch = (key: keyof OverheadState, subKey?: string) => {
    cockpitAudio.playSwitchClick(true, state.soundEnabled);
    if (subKey && typeof overhead[key] === 'object' && overhead[key] !== null) {
      const nested = overhead[key] as any;
      onUpdateOverhead({
        [key]: {
          ...nested,
          [subKey]: !nested[subKey],
        },
      });
    } else {
      onUpdateOverhead({
        [key]: !overhead[key as keyof Omit<OverheadState, 'fuelPumps' | 'lights' | 'packs' | 'engineMasters'>],
      });
    }
  };

  const handleApuStart = () => {
    cockpitAudio.playSwitchClick(true, state.soundEnabled);
    if (!overhead.apuMaster) return;

    // Trigger APU Start sequence
    onUpdateOverhead({ apuStart: true });
    cockpitAudio.playApuStart(state.soundEnabled);

    setTimeout(() => {
      onUpdateState({ apuRunning: true });
      onUpdateOverhead({ apuStart: false });
    }, 3000);
  };

  return (
    <div className="p-4 bg-[#0d1117] h-full overflow-y-auto">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Overhead Panel Header */}
        <div className="bg-[#12161b] border-2 border-[#2a323d] rounded-xl p-4 flex justify-between items-center shadow-xl">
          <div className="flex items-center space-x-3">
            <Sliders className="w-5 h-5 text-cyan-400" />
            <div>
              <h2 className="text-sm font-mono font-bold text-cyan-400">AIRBUS A320 OVERHEAD COCKPIT PANEL</h2>
              <p className="text-xs text-slate-400">Flip electrical, APU, fuel pumps, and pneumatic switches to start aircraft.</p>
            </div>
          </div>
          <div className="bg-[#181d24] px-3 py-1.5 rounded border border-[#2a323d] text-xs font-mono text-emerald-400">
            PANEL LIVE ACTIVE
          </div>
        </div>

        {/* Panel Grid Sections */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* 1. ELECTRICAL POWER SECTION */}
          <div className="bg-[#12161b] border-2 border-[#2a323d] rounded-xl p-4 shadow-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center space-x-2 border-b border-[#222831] pb-2 mb-3">
                <Zap className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-mono font-bold text-slate-200">ELECTRICAL (BAT / EXT)</span>
              </div>
              <div className="space-y-3 font-mono text-xs">
                {/* BAT 1 */}
                <div className="flex justify-between items-center bg-[#181d24] p-2 rounded border border-[#2a323d]">
                  <span>BAT 1</span>
                  <button
                    onClick={() => toggleSwitch('bat1')}
                    className={`px-3 py-1 rounded font-bold transition-all ${
                      overhead.bat1 ? 'bg-emerald-600 text-white shadow-lg' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {overhead.bat1 ? 'ON (28V)' : 'OFF'}
                  </button>
                </div>

                {/* BAT 2 */}
                <div className="flex justify-between items-center bg-[#181d24] p-2 rounded border border-[#2a323d]">
                  <span>BAT 2</span>
                  <button
                    onClick={() => toggleSwitch('bat2')}
                    className={`px-3 py-1 rounded font-bold transition-all ${
                      overhead.bat2 ? 'bg-emerald-600 text-white shadow-lg' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {overhead.bat2 ? 'ON (28V)' : 'OFF'}
                  </button>
                </div>

                {/* External Power */}
                <div className="flex justify-between items-center bg-[#181d24] p-2 rounded border border-[#2a323d]">
                  <span>EXT PWR</span>
                  <button
                    onClick={() => {
                      const next = !overhead.extPwr;
                      onUpdateOverhead({ extPwr: next });
                      onUpdateState({ extPwrConnected: next });
                      cockpitAudio.playSwitchClick(next, state.soundEnabled);
                    }}
                    className={`px-3 py-1 rounded font-bold transition-all ${
                      overhead.extPwr ? 'bg-cyan-600 text-white shadow-lg' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {overhead.extPwr ? 'AVAIL / ON' : 'OFF'}
                  </button>
                </div>
              </div>
            </div>
            <div className="text-[10px] font-mono text-slate-500 mt-3 text-center">DC BUS / TR 1+2 NORMAL</div>
          </div>

          {/* 2. APU SYSTEM SECTION */}
          <div className="bg-[#12161b] border-2 border-[#2a323d] rounded-xl p-4 shadow-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center space-x-2 border-b border-[#222831] pb-2 mb-3">
                <Flame className="w-4 h-4 text-orange-400" />
                <span className="text-xs font-mono font-bold text-slate-200">APU (AUX POWER)</span>
              </div>
              <div className="space-y-3 font-mono text-xs">
                {/* APU Master */}
                <div className="flex justify-between items-center bg-[#181d24] p-2 rounded border border-[#2a323d]">
                  <span>APU MASTER</span>
                  <button
                    onClick={() => toggleSwitch('apuMaster')}
                    className={`px-3 py-1 rounded font-bold transition-all ${
                      overhead.apuMaster ? 'bg-amber-600 text-white shadow-lg' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {overhead.apuMaster ? 'ON / FLAP' : 'OFF'}
                  </button>
                </div>

                {/* APU Start & AVAIL */}
                <div className="flex justify-between items-center bg-[#181d24] p-2 rounded border border-[#2a323d]">
                  <div className="flex items-center space-x-2">
                    <span>APU START</span>
                    {state.apuRunning && (
                      <span className="text-[10px] bg-emerald-950 text-emerald-300 px-1.5 py-0.5 rounded border border-emerald-500/40 font-bold animate-pulse">
                        AVAIL
                      </span>
                    )}
                  </div>
                  <button
                    onClick={handleApuStart}
                    disabled={!overhead.apuMaster || state.apuRunning}
                    className={`px-3 py-1 rounded font-bold transition-all ${
                      state.apuRunning
                        ? 'bg-emerald-600 text-white'
                        : overhead.apuMaster
                        ? 'bg-cyan-600 hover:bg-cyan-500 text-white'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {state.apuRunning ? 'RUNNING' : 'START'}
                  </button>
                </div>

                {/* APU Bleed Switch */}
                <div className="flex justify-between items-center bg-[#181d24] p-2 rounded border border-[#2a323d]">
                  <span>APU BLEED</span>
                  <button
                    onClick={() => toggleSwitch('apuBleed')}
                    disabled={!state.apuRunning}
                    className={`px-3 py-1 rounded font-bold transition-all ${
                      overhead.apuBleed
                        ? 'bg-emerald-600 text-white shadow-lg'
                        : state.apuRunning
                        ? 'bg-slate-700 hover:bg-slate-600 text-slate-300'
                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                    }`}
                  >
                    {overhead.apuBleed ? 'OPEN (ON)' : 'CLOSED'}
                  </button>
                </div>

                {/* Engine Mode Selector */}
                <div className="bg-[#181d24] p-2.5 rounded border border-[#2a323d] space-y-1.5">
                  <span className="text-[11px] text-slate-400">ENG MODE SELECTOR</span>
                  <div className="grid grid-cols-3 gap-1">
                    {(['CRANK', 'NORM', 'IGN_START'] as const).map((mode) => (
                      <button
                        key={mode}
                        onClick={() => {
                          cockpitAudio.playSwitchClick(true, state.soundEnabled);
                          onUpdateOverhead({ engineModeSelector: mode });
                        }}
                        className={`py-1 text-[10px] font-bold rounded transition-all ${
                          overhead.engineModeSelector === mode
                            ? mode === 'IGN_START'
                              ? 'bg-cyan-600 text-white shadow-lg'
                              : 'bg-amber-600 text-white shadow-lg'
                            : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {mode === 'IGN_START' ? 'IGN/START' : mode}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
            <div className="text-[10px] font-mono text-slate-500 mt-3 text-center">APU RPM 100% // EGT 510°C</div>
          </div>

          {/* 3. FUEL PUMPS SECTION */}
          <div className="bg-[#12161b] border-2 border-[#2a323d] rounded-xl p-4 shadow-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center space-x-2 border-b border-[#222831] pb-2 mb-3">
                <Droplets className="w-4 h-4 text-cyan-400" />
                <span className="text-xs font-mono font-bold text-slate-200">FUEL PUMPS</span>
              </div>
              <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                {/* Left 1 */}
                <button
                  onClick={() => toggleSwitch('fuelPumps', 'left1')}
                  className={`p-2 rounded font-bold border transition-all ${
                    overhead.fuelPumps.left1 ? 'bg-cyan-600/30 border-cyan-500 text-cyan-300' : 'bg-[#181d24] border-[#2a323d] text-slate-400'
                  }`}
                >
                  L WING 1: {overhead.fuelPumps.left1 ? 'ON' : 'OFF'}
                </button>
                {/* Left 2 */}
                <button
                  onClick={() => toggleSwitch('fuelPumps', 'left2')}
                  className={`p-2 rounded font-bold border transition-all ${
                    overhead.fuelPumps.left2 ? 'bg-cyan-600/30 border-cyan-500 text-cyan-300' : 'bg-[#181d24] border-[#2a323d] text-slate-400'
                  }`}
                >
                  L WING 2: {overhead.fuelPumps.left2 ? 'ON' : 'OFF'}
                </button>
                {/* Center 1 */}
                <button
                  onClick={() => toggleSwitch('fuelPumps', 'center1')}
                  className={`p-2 rounded font-bold border transition-all ${
                    overhead.fuelPumps.center1 ? 'bg-cyan-600/30 border-cyan-500 text-cyan-300' : 'bg-[#181d24] border-[#2a323d] text-slate-400'
                  }`}
                >
                  CTR 1: {overhead.fuelPumps.center1 ? 'ON' : 'OFF'}
                </button>
                {/* Center 2 */}
                <button
                  onClick={() => toggleSwitch('fuelPumps', 'center2')}
                  className={`p-2 rounded font-bold border transition-all ${
                    overhead.fuelPumps.center2 ? 'bg-cyan-600/30 border-cyan-500 text-cyan-300' : 'bg-[#181d24] border-[#2a323d] text-slate-400'
                  }`}
                >
                  CTR 2: {overhead.fuelPumps.center2 ? 'ON' : 'OFF'}
                </button>
                {/* Right 1 */}
                <button
                  onClick={() => toggleSwitch('fuelPumps', 'right1')}
                  className={`p-2 rounded font-bold border transition-all ${
                    overhead.fuelPumps.right1 ? 'bg-cyan-600/30 border-cyan-500 text-cyan-300' : 'bg-[#181d24] border-[#2a323d] text-slate-400'
                  }`}
                >
                  R WING 1: {overhead.fuelPumps.right1 ? 'ON' : 'OFF'}
                </button>
                {/* Right 2 */}
                <button
                  onClick={() => toggleSwitch('fuelPumps', 'right2')}
                  className={`p-2 rounded font-bold border transition-all ${
                    overhead.fuelPumps.right2 ? 'bg-cyan-600/30 border-cyan-500 text-cyan-300' : 'bg-[#181d24] border-[#2a323d] text-slate-400'
                  }`}
                >
                  R WING 2: {overhead.fuelPumps.right2 ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
            <div className="text-[10px] font-mono text-slate-500 mt-3 text-center">FEED LINE PRESSURE NORMAL</div>
          </div>

          {/* 4. EXTERIOR LIGHTS & PACKS SECTION */}
          <div className="bg-[#12161b] border-2 border-[#2a323d] rounded-xl p-4 shadow-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center space-x-2 border-b border-[#222831] pb-2 mb-3">
                <Sun className="w-4 h-4 text-yellow-400" />
                <span className="text-xs font-mono font-bold text-slate-200">EXTERIOR LIGHTS & PACKS</span>
              </div>
              <div className="space-y-2 font-mono text-xs">
                {/* Beacon */}
                <div className="flex justify-between items-center bg-[#181d24] p-2 rounded border border-[#2a323d]">
                  <span>BEACON LIGHT</span>
                  <button
                    onClick={() => {
                      const next = !overhead.lights.beacon;
                      onUpdateOverhead({
                        lights: { ...overhead.lights, beacon: next },
                      });
                      cockpitAudio.playSwitchClick(next, state.soundEnabled);
                    }}
                    className={`px-3 py-1 rounded font-bold transition-all ${
                      overhead.lights.beacon ? 'bg-emerald-600 text-white shadow-lg' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {overhead.lights.beacon ? 'ON' : 'OFF'}
                  </button>
                </div>

                {/* Nav & Logo */}
                <div className="flex justify-between items-center bg-[#181d24] p-2 rounded border border-[#2a323d]">
                  <span>NAV & LOGO</span>
                  <button
                    onClick={() => {
                      const next = !overhead.lights.nav;
                      onUpdateOverhead({
                        lights: { ...overhead.lights, nav: next, logo: next },
                      });
                      cockpitAudio.playSwitchClick(next, state.soundEnabled);
                    }}
                    className={`px-3 py-1 rounded font-bold transition-all ${
                      overhead.lights.nav ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {overhead.lights.nav ? 'ON' : 'OFF'}
                  </button>
                </div>

                {/* Strobe */}
                <div className="flex justify-between items-center bg-[#181d24] p-2 rounded border border-[#2a323d]">
                  <span>STROBE LIGHTS</span>
                  <button
                    onClick={() => {
                      const next = !overhead.lights.strobe;
                      onUpdateOverhead({
                        lights: { ...overhead.lights, strobe: next },
                      });
                      cockpitAudio.playSwitchClick(next, state.soundEnabled);
                    }}
                    className={`px-3 py-1 rounded font-bold transition-all ${
                      overhead.lights.strobe ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {overhead.lights.strobe ? 'ON' : 'OFF'}
                  </button>
                </div>

                {/* Taxi / Nose Light */}
                <div className="flex justify-between items-center bg-[#181d24] p-2 rounded border border-[#2a323d]">
                  <span>TAXI / NOSE</span>
                  <button
                    onClick={() => {
                      const next = !overhead.lights.taxi;
                      onUpdateOverhead({
                        lights: { ...overhead.lights, taxi: next },
                      });
                      cockpitAudio.playSwitchClick(next, state.soundEnabled);
                    }}
                    className={`px-3 py-1 rounded font-bold transition-all cursor-pointer ${
                      overhead.lights.taxi ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {overhead.lights.taxi ? 'ON' : 'OFF'}
                  </button>
                </div>

                {/* Landing */}
                <div className="flex justify-between items-center bg-[#181d24] p-2 rounded border border-[#2a323d]">
                  <span>LANDING LIGHTS</span>
                  <button
                    onClick={() => {
                      const next = !overhead.lights.land;
                      onUpdateOverhead({
                        lights: { ...overhead.lights, land: next },
                      });
                      cockpitAudio.playSwitchClick(next, state.soundEnabled);
                    }}
                    className={`px-3 py-1 rounded font-bold transition-all cursor-pointer ${
                      overhead.lights.land ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {overhead.lights.land ? 'ON' : 'OFF'}
                  </button>
                </div>

                {/* Seatbelt Signs */}
                <div className="flex justify-between items-center bg-[#181d24] p-2 rounded border border-[#2a323d]">
                  <span>SEATBELTS</span>
                  <button
                    onClick={() => {
                      cockpitAudio.playSwitchClick(!state.seatbeltsOn, state.soundEnabled);
                      onUpdateState({ seatbeltsOn: !state.seatbeltsOn });
                    }}
                    className={`px-3 py-1 rounded font-bold transition-all cursor-pointer ${
                      state.seatbeltsOn ? 'bg-cyan-600 text-white' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {state.seatbeltsOn ? 'ON' : 'OFF'}
                  </button>
                </div>

                {/* No Smoking Signs */}
                <div className="flex justify-between items-center bg-[#181d24] p-2 rounded border border-[#2a323d]">
                  <span>NO SMOKING</span>
                  <button
                    onClick={() => {
                      cockpitAudio.playSwitchClick(!state.noSmokingOn, state.soundEnabled);
                      onUpdateState({ noSmokingOn: !state.noSmokingOn });
                    }}
                    className={`px-3 py-1 rounded font-bold transition-all cursor-pointer ${
                      state.noSmokingOn ? 'bg-cyan-600 text-white' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {state.noSmokingOn ? 'ON' : 'OFF'}
                  </button>
                </div>

                {/* Packs */}
                <div className="flex justify-between items-center bg-[#181d24] p-2 rounded border border-[#2a323d]">
                  <span>AIR COND PACK 1+2</span>
                  <button
                    onClick={() => {
                      const next = !overhead.packs.pack1;
                      onUpdateOverhead({
                        packs: { pack1: next, pack2: next },
                      });
                      cockpitAudio.playSwitchClick(next, state.soundEnabled);
                    }}
                    className={`px-3 py-1 rounded font-bold transition-all cursor-pointer ${
                      overhead.packs.pack1 ? 'bg-emerald-600 text-white' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {overhead.packs.pack1 ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            </div>
            <div className="text-[10px] font-mono text-slate-500 mt-3 text-center">EXTERIOR LIGHTING &amp; CABIN SIGNS</div>
          </div>
        </div>
      </div>
    </div>
  );
};
