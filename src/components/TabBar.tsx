import React from 'react';
import { FlightState } from '../types';
import { Monitor, Cpu, Sliders, CheckSquare, Gamepad2, Radio, Compass } from 'lucide-react';
import { cockpitAudio } from '../utils/audio';

interface TabBarProps {
  state: FlightState;
  onSelectTab: (tab: FlightState['activeTab']) => void;
}

export const TabBar: React.FC<TabBarProps> = ({ state, onSelectTab }) => {
  const tabs = [
    { id: 'planner', label: 'TRIP PLANNER', icon: Compass },
    { id: 'pfd', label: 'PFD / ND', icon: Monitor },
    { id: 'ecam', label: 'ECAM', icon: Cpu },
    { id: 'overhead', label: 'OVERHEAD', icon: Sliders },
    { id: 'checklist', label: 'CHECKLIST', icon: CheckSquare },
    { id: 'controls', label: 'CONTROLS', icon: Gamepad2 },
    { id: 'atc', label: 'ATC RADIO', icon: Radio },
  ] as const;

  return (
    <div className="bg-[#12161b] border-b border-[#2a323d] px-4 flex space-x-1 overflow-x-auto select-none">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const isActive = state.activeTab === tab.id;
        return (
          <button
            key={tab.id}
            onClick={() => {
              cockpitAudio.playButtonBeep(state.soundEnabled);
              onSelectTab(tab.id);
            }}
            className={`flex items-center space-x-2 px-5 py-2.5 text-xs font-bold tracking-wider transition-all border-b-2 whitespace-nowrap ${
              isActive
                ? 'border-cyan-400 text-cyan-400 bg-[#1a222c]'
                : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-[#181d24]'
            }`}
          >
            <Icon className={`w-4 h-4 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
};
