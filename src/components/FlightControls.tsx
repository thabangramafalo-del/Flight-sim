import React from 'react';
import { FlightState, OverheadState } from '../types';
import { Gamepad2, Gauge, Shield, Power, Navigation } from 'lucide-react';
import { cockpitAudio } from '../utils/audio';

interface FlightControlsProps {
  state: FlightState;
  overhead: OverheadState;
  onUpdateState: (updates: Partial<FlightState>) => void;
  onUpdateOverhead: (updates: Partial<OverheadState>) => void;
}

export const FlightControls: React.FC<FlightControlsProps> = ({
  state,
  overhead,
  onUpdateState,
  onUpdateOverhead,
}) => {
  const handleMasterThrottle = (val: number) => {
    onUpdateState({
      throttleMaster: val,
      throttleEng1: val,
      throttleEng2: val,
      throttle: val,
    });
  };

  const handleEng1Throttle = (val: number) => {
    const newMaster = Math.max(val, state.throttleEng2);
    onUpdateState({
      throttleEng1: val,
      throttleMaster: newMaster,
      throttle: newMaster,
    });
  };

  const handleEng2Throttle = (val: number) => {
    const newMaster = Math.max(state.throttleEng1, val);
    onUpdateState({
      throttleEng2: val,
      throttleMaster: newMaster,
      throttle: newMaster,
    });
  };

  const applyDetent = (val: number) => {
    cockpitAudio.playButtonBeep(state.soundEnabled);
    handleMasterThrottle(val);
  };

  return (
    <div className="p-4 bg-[#0d1117] h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="bg-[#12161b] border-2 border-[#2a323d] rounded-xl p-4 flex justify-between items-center shadow-xl">
          <div className="flex items-center space-x-3">
            <Gamepad2 className="w-5 h-5 text-cyan-400" />
            <div>
              <h2 className="text-sm font-mono font-bold text-cyan-400">THREE-PART THRUST LEVER ASSEMBLY & FLIGHT CONTROLS</h2>
              <p className="text-xs text-slate-400">Master, Engine 1, and Engine 2 independent thrust levers with detents, flaps, and gear.</p>
            </div>
          </div>
        </div>

        {/* Controls Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* 1. Three-Part Thrust Lever Assembly */}
          <div className="bg-[#12161b] border-2 border-[#2a323d] rounded-xl p-4 shadow-xl space-y-4 font-mono">
            <div className="flex items-center space-x-2 border-b border-[#222831] pb-2">
              <Power className="w-4 h-4 text-emerald-400" />
              <span className="text-xs font-bold text-slate-200">3-PART THRUST ASSEMBLY</span>
            </div>

            {/* Detent Quick Buttons */}
            <div className="grid grid-cols-4 gap-1">
              <button onClick={() => applyDetent(0)} className="bg-slate-800 hover:bg-slate-700 text-cyan-300 py-1 text-[10px] font-bold rounded">IDLE</button>
              <button onClick={() => applyDetent(75)} className="bg-slate-800 hover:bg-slate-700 text-cyan-300 py-1 text-[10px] font-bold rounded">CL</button>
              <button onClick={() => applyDetent(85)} className="bg-slate-800 hover:bg-slate-700 text-amber-300 py-1 text-[10px] font-bold rounded">FLX</button>
              <button onClick={() => applyDetent(100)} className="bg-slate-800 hover:bg-slate-700 text-rose-300 py-1 text-[10px] font-bold rounded">TOGA</button>
            </div>

            {/* Master Thrust Lever */}
            <div className="space-y-1 bg-[#181d24] p-2.5 rounded border border-[#2a323d]">
              <div className="flex justify-between text-xs">
                <span>MASTER THRUST</span>
                <span className="text-cyan-400 font-bold">{Math.round(state.throttleMaster)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={state.throttleMaster}
                onChange={(e) => handleMasterThrottle(Number(e.target.value))}
                className="w-full accent-cyan-500 cursor-pointer"
              />
            </div>

            {/* Engine 1 Thrust Lever */}
            <div className="space-y-1 bg-[#181d24] p-2.5 rounded border border-[#2a323d]">
              <div className="flex justify-between text-xs">
                <span>ENG 1 THRUST</span>
                <span className="text-emerald-400 font-bold">{Math.round(state.throttleEng1)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={state.throttleEng1}
                onChange={(e) => handleEng1Throttle(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            {/* Engine 2 Thrust Lever */}
            <div className="space-y-1 bg-[#181d24] p-2.5 rounded border border-[#2a323d]">
              <div className="flex justify-between text-xs">
                <span>ENG 2 THRUST</span>
                <span className="text-emerald-400 font-bold">{Math.round(state.throttleEng2)}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={state.throttleEng2}
                onChange={(e) => handleEng2Throttle(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>

            {/* Parking Brake */}
            <div className="flex justify-between items-center bg-[#181d24] p-2.5 rounded border border-[#2a323d]">
              <span className="text-xs">PARKING BRAKE</span>
              <button
                onClick={() => {
                  cockpitAudio.playButtonBeep(state.soundEnabled);
                  onUpdateState({ parkingBrake: !state.parkingBrake });
                }}
                className={`px-4 py-1.5 rounded text-xs font-bold transition-all ${
                  state.parkingBrake ? 'bg-rose-600 text-white shadow-lg' : 'bg-emerald-600 text-white'
                }`}
              >
                {state.parkingBrake ? 'SET (ON)' : 'RELEASED'}
              </button>
            </div>
          </div>

          {/* 2. Flaps, Gear & Speedbrakes */}
          <div className="bg-[#12161b] border-2 border-[#2a323d] rounded-xl p-4 shadow-xl space-y-4 font-mono">
            <div className="flex items-center space-x-2 border-b border-[#222831] pb-2">
              <Gauge className="w-4 h-4 text-cyan-400" />
              <span className="text-xs font-bold text-slate-200">FLAPS, GEAR & SPEEDBRAKE</span>
            </div>

            {/* Flaps Selector */}
            <div className="space-y-2 bg-[#181d24] p-3 rounded border border-[#2a323d]">
              <span className="text-xs text-slate-400">FLAPS LEVER</span>
              <div className="grid grid-cols-5 gap-1">
                {[0, 1, 2, 3, 4].map((f) => (
                  <button
                    key={f}
                    onClick={() => {
                      cockpitAudio.playFlapClunk(state.soundEnabled);
                      onUpdateState({ flaps: f });
                    }}
                    className={`py-2 text-xs font-bold rounded ${
                      state.flaps === f
                        ? 'bg-cyan-600 text-white shadow-lg'
                        : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {f === 0 ? 'UP' : f === 4 ? 'FULL' : f}
                  </button>
                ))}
              </div>
            </div>

            {/* Speedbrake Control */}
            <div className="space-y-2 bg-[#181d24] p-3 rounded border border-[#2a323d]">
              <span className="text-xs text-slate-400">SPEEDBRAKE LEVER</span>
              <div className="grid grid-cols-4 gap-1">
                {(['RET', 'ARM', 'HALF', 'FULL'] as const).map((sb) => (
                  <button
                    key={sb}
                    onClick={() => {
                      cockpitAudio.playButtonBeep(state.soundEnabled);
                      const isArmed = sb === 'ARM' || sb === 'HALF' || sb === 'FULL';
                      onUpdateState({
                        speedbrake: sb,
                        speedbrakesArmed: isArmed,
                      });
                    }}
                    className={`py-2 text-[10px] font-bold rounded ${
                      state.speedbrake === sb
                        ? 'bg-amber-600 text-white shadow-lg'
                        : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {sb}
                  </button>
                ))}
              </div>
            </div>

            {/* Landing Gear */}
            <div className="flex justify-between items-center bg-[#181d24] p-3 rounded border border-[#2a323d]">
              <span className="text-xs">LANDING GEAR</span>
              <button
                onClick={() => {
                  cockpitAudio.playGearClunk(!state.gearDown, state.soundEnabled);
                  onUpdateState({ gearDown: !state.gearDown });
                }}
                className={`px-4 py-2 rounded text-xs font-bold transition-all ${
                  state.gearDown ? 'bg-emerald-600 text-white shadow-lg' : 'bg-slate-700 text-slate-300'
                }`}
              >
                {state.gearDown ? 'DOWN (3 GREEN)' : 'UP'}
              </button>
            </div>
          </div>

          {/* 3. Pitch & Roll Flight Controls */}
          <div className="bg-[#12161b] border-2 border-[#2a323d] rounded-xl p-4 shadow-xl space-y-4 font-mono">
            <div className="flex items-center space-x-2 border-b border-[#222831] pb-2">
              <Navigation className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-bold text-slate-200">SIDESTICK (PITCH & ROLL)</span>
            </div>

            {/* Pitch Slider */}
            <div className="space-y-2 bg-[#181d24] p-3 rounded border border-[#2a323d]">
              <div className="flex justify-between text-xs">
                <span>PITCH ({state.pitch > 0 ? `+${state.pitch}°` : `${state.pitch}°`})</span>
                <span className="text-amber-400 font-bold">{state.pitch > 0 ? 'NOSE UP' : state.pitch < 0 ? 'NOSE DOWN' : 'LEVEL'}</span>
              </div>
              <input
                type="range"
                min="-15"
                max="25"
                value={state.pitch}
                onChange={(e) => onUpdateState({ pitch: Number(e.target.value) })}
                className="w-full accent-amber-500 cursor-pointer"
              />
            </div>

            {/* Roll Slider */}
            <div className="space-y-2 bg-[#181d24] p-3 rounded border border-[#2a323d]">
              <div className="flex justify-between text-xs">
                <span>ROLL ({state.roll > 0 ? `+${state.roll}°` : `${state.roll}°`})</span>
                <span className="text-cyan-400 font-bold">{state.roll > 0 ? 'BANK RIGHT' : state.roll < 0 ? 'BANK LEFT' : 'WINGS LEVEL'}</span>
              </div>
              <input
                type="range"
                min="-45"
                max="45"
                value={state.roll}
                onChange={(e) => onUpdateState({ roll: Number(e.target.value) })}
                className="w-full accent-cyan-500 cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
