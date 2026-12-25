import React, { useEffect, useState } from 'react';
import { FlightPhase, FlightState } from '../types';
import { Volume2, VolumeX, Play, Pause, Fuel, Clock, Maximize2, Award, ShieldAlert, Settings, Users } from 'lucide-react';
import { cockpitAudio } from '../utils/audio';

interface TopStatusBarProps {
  state: FlightState;
  onUpdateState: (updates: Partial<FlightState>) => void;
  onOpenDebrief: () => void;
  onOpenEmergencies: () => void;
  onOpenSetup: () => void;
}

export const TopStatusBar: React.FC<TopStatusBarProps> = ({
  state,
  onUpdateState,
  onOpenDebrief,
  onOpenEmergencies,
  onOpenSetup,
}) => {
  const [utcTime, setUtcTime] = useState<string>('');
  const activeEmergCount = state.activeEmergencies.filter((e) => !e.resolved).length;

  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      const cptTime = new Date(now.getTime() + 2 * 60 * 60 * 1000);
      setUtcTime(cptTime.toUTCString().slice(17, 25) + ' UTC+2');
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  const formatPhaseName = (phase: FlightPhase) => phase.replace(/_/g, ' ');

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else if (document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  };

  return (
    <div className="bg-[#12161b] border-b border-[#2a323d] px-3 py-2 flex items-center justify-between text-slate-200 select-none shadow-md z-50 gap-2 overflow-x-auto">
      {/* Left: Aircraft Title & Flight Phase */}
      <div className="flex items-center gap-3 shrink-0">
        <span className="font-bold tracking-wider text-sm text-cyan-400 whitespace-nowrap">AIRBUS A320-200</span>
        <div className="bg-[#1e2229] px-2.5 py-1 rounded border border-[#374151] flex items-center gap-1.5 whitespace-nowrap">
          <span className="text-[11px] text-slate-400 font-medium">PHASE</span>
          <span className="text-[11px] font-bold text-amber-400 tracking-wide uppercase font-mono">
            {formatPhaseName(state.flightPhase)}
          </span>
        </div>
        <span className="hidden xl:inline text-xs font-mono text-slate-400 whitespace-nowrap">
          {state.departureIcao} → {state.arrivalIcao}
        </span>
      </div>

      {/* Center: Live UTC Clock, Fuel & Time Compression */}
      <div className="hidden md:flex items-center gap-3 shrink-0">
        <div className="flex items-center gap-1.5 bg-[#1e2229] px-2.5 py-1 rounded border border-[#374151]">
          <Clock className="w-3.5 h-3.5 text-cyan-400" />
          <span className="font-mono text-xs tabular-nums font-semibold text-slate-100 whitespace-nowrap">
            {utcTime || '12:00:00 UTC'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 bg-[#1e2229] px-2.5 py-1 rounded border border-[#374151]">
          <Fuel className="w-3.5 h-3.5 text-amber-400" />
          <span className="font-mono text-xs tabular-nums font-semibold text-slate-100 whitespace-nowrap">
            {Math.round(state.fuelKg).toLocaleString()} <span className="text-[10px] text-slate-400">KG</span>
          </span>
        </div>

        {/* Time Compression 1x / 2x / 4x */}
        <div className="flex items-center bg-[#1e2229] rounded border border-[#374151] p-0.5">
          {([1, 2, 4] as const).map((mult) => (
            <button
              key={mult}
              onClick={() => {
                cockpitAudio.playButtonBeep(state.soundEnabled);
                onUpdateState({ timeCompression: mult });
              }}
              className={`px-2 py-0.5 rounded text-[11px] font-mono font-bold transition-colors cursor-pointer ${
                state.timeCompression === mult
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
              title={`Simulation speed ${mult}x`}
            >
              {mult}x
            </button>
          ))}
        </div>
      </div>

      {/* Right: PF/PM Toggle, Emergencies, Device Setup, Debrief, Pause/Resume, Volume/Mute, Fullscreen */}
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          onClick={() => {
            cockpitAudio.playSwitchClick(state.pilotFlying !== 'COPILOT', state.soundEnabled);
            const nextPf = state.pilotFlying === 'COPILOT' ? 'YOU' : 'COPILOT';
            onUpdateState({
              pilotFlying: nextPf,
              copilotAction: nextPf === 'COPILOT' ? 'Taking flight controls — managing headings & speed' : null,
            });
          }}
          className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-mono font-bold border transition-colors cursor-pointer whitespace-nowrap ${
            state.pilotFlying === 'COPILOT'
              ? 'bg-cyan-600 text-white border-cyan-400'
              : 'bg-[#1e2229] text-cyan-300 border-[#374151] hover:bg-slate-700'
          }`}
          title="Toggle Pilot Flying between You and First Officer (Co-Pilot)"
        >
          <Users className="w-3.5 h-3.5" />
          <span>FLYING: {state.pilotFlying === 'COPILOT' ? 'CO-PILOT' : 'YOU'}</span>
        </button>

        <button
          onClick={() => {
            cockpitAudio.playButtonBeep(state.soundEnabled);
            onOpenEmergencies();
          }}
          className={`flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-mono font-bold border transition-colors cursor-pointer whitespace-nowrap ${
            activeEmergCount > 0
              ? 'bg-rose-700 text-white border-rose-400'
              : 'bg-[#1e2229] text-amber-300 border-[#374151] hover:bg-slate-700'
          }`}
          title="Open Emergency Drills & Fault Troubleshooting"
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>EMERG{activeEmergCount > 0 ? ` (${activeEmergCount})` : ''}</span>
        </button>

        <button
          onClick={() => {
            cockpitAudio.playButtonBeep(state.soundEnabled);
            onOpenSetup();
          }}
          className="flex items-center gap-1 px-2 py-1 rounded bg-[#1e2229] border border-[#374151] hover:bg-slate-700 text-slate-300 text-[11px] font-mono cursor-pointer whitespace-nowrap"
          title="Device Permissions & Android Setup"
        >
          <Settings className="w-3.5 h-3.5 text-cyan-400" />
          <span className="hidden xl:inline">SETUP</span>
        </button>

        {(state.missionEnded || state.mistakes.length > 0 || state.hasBeenAirborne || state.emergencyHistory.length > 0) && (
          <button
            onClick={() => {
              cockpitAudio.playButtonBeep(state.soundEnabled);
              onOpenDebrief();
            }}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#1e2229] border border-[#374151] hover:bg-slate-700 text-xs font-mono text-slate-200 cursor-pointer whitespace-nowrap"
            title="View Flight Score & Debrief"
          >
            <Award className="w-3.5 h-3.5 text-amber-400" />
            <span className="tabular-nums">
              {Math.max(0, 100 - state.mistakes.reduce((s, m) => s + m.penalty, 0))}
            </span>
          </button>
        )}

        <button
          onClick={() => {
            cockpitAudio.playButtonBeep(state.soundEnabled);
            onUpdateState({ isPaused: !state.isPaused });
          }}
          className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
            state.isPaused
              ? 'bg-amber-600 text-white hover:bg-amber-500'
              : 'bg-slate-700 text-slate-200 hover:bg-slate-600'
          }`}
          title={state.isPaused ? 'Resume Simulation' : 'Pause Simulation'}
        >
          {state.isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
          <span>{state.isPaused ? 'RESUME' : 'PAUSE'}</span>
        </button>

        {/* Mute + Volume */}
        <div className="flex items-center gap-1.5 bg-[#1e2229] border border-[#374151] rounded px-2 py-1">
          <button
            onClick={() => {
              const newSound = !state.soundEnabled;
              onUpdateState({ soundEnabled: newSound });
              cockpitAudio.playSwitchClick(newSound, newSound);
              if (!newSound) cockpitAudio.stopAll();
            }}
            className="text-slate-300 hover:text-white cursor-pointer"
            title={state.soundEnabled ? 'Mute Cockpit Sound' : 'Enable Cockpit Sound'}
          >
            {state.soundEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-rose-400" />}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={state.volume}
            onChange={(e) => {
              const vol = Number(e.target.value);
              onUpdateState({ volume: vol, soundEnabled: vol > 0 });
              cockpitAudio.unlockAudio(vol > 0, vol);
            }}
            className="w-12 hidden sm:block accent-cyan-500 cursor-pointer"
            title="Cockpit Volume"
          />
        </div>

        <button
          onClick={toggleFullscreen}
          className="hidden sm:flex p-1.5 rounded bg-[#1e2229] border border-[#374151] hover:bg-slate-700 text-slate-300 transition-all cursor-pointer"
          title="Toggle Fullscreen Landscape Mode"
        >
          <Maximize2 className="w-3.5 h-3.5 text-cyan-400" />
        </button>
      </div>
    </div>
  );
};
