import React from 'react';
import { EmergencyType, FlightState, OverheadState } from '../types';
import { EMERGENCY_LIST, getEmergencySteps } from '../utils/emergencies';
import { cockpitAudio } from '../utils/audio';
import { AlertTriangle, CheckCircle2, Flame, ShieldAlert, X, Zap } from 'lucide-react';

interface EmergencyDrawerProps {
  state: FlightState;
  overhead: OverheadState;
  onClose: () => void;
  onTriggerEmergency: (type: EmergencyType) => void;
  onUpdateState: (updates: Partial<FlightState>) => void;
  onUpdateOverhead: (updates: Partial<OverheadState>) => void;
  onEmergencyAction: (action: string) => void;
}

export const EmergencyDrawer: React.FC<EmergencyDrawerProps> = ({
  state,
  overhead,
  onClose,
  onTriggerEmergency,
  onUpdateState,
  onUpdateOverhead,
  onEmergencyAction,
}) => {
  const active = state.activeEmergencies.filter((e) => !e.resolved);

  return (
    <div className="fixed inset-0 z-[90] flex justify-end bg-black/60">
      <div className="w-full max-w-md h-full bg-[#12161b] border-l border-[#2a323d] flex flex-col shadow-2xl text-slate-100">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#222831] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2">
            <ShieldAlert className={`w-4 h-4 ${active.length > 0 ? 'text-rose-400' : 'text-amber-400'}`} />
            <div>
              <h2 className="text-sm font-mono font-bold tracking-wide">EMERGENCY DRILLS &amp; FAULTS</h2>
              <p className="text-[10px] font-mono text-slate-400">
                {active.length > 0 ? `${active.length} ACTIVE FAULT(S) — ACTION REQUIRED` : 'Multi-step ECAM troubleshooting'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close emergencies drawer"
            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 font-mono text-xs">
          {/* Random In-Flight Fault Toggle & Co-Pilot Assist */}
          <div className="bg-[#090d12] border border-[#222831] rounded-lg p-3 space-y-2.5">
            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <div>
                <div className="font-bold text-slate-200 text-[11px]">RANDOM IN-FLIGHT FAULTS</div>
                <div className="text-[10px] text-slate-400">Occasional surprise failure while airborne</div>
              </div>
              <input
                type="checkbox"
                checked={state.randomFailuresEnabled}
                onChange={(e) => {
                  cockpitAudio.playSwitchClick(e.target.checked, state.soundEnabled);
                  onUpdateState({ randomFailuresEnabled: e.target.checked });
                }}
                className="w-4 h-4 accent-amber-500 cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between gap-3 cursor-pointer pt-2 border-t border-[#1e242d]">
              <div>
                <div className="font-bold text-slate-200 text-[11px]">CO-PILOT STABILIZE ON EMERG</div>
                <div className="text-[10px] text-slate-400">FO holds wings level &amp; gives callouts during drills</div>
              </div>
              <input
                type="checkbox"
                checked={state.copilotStabilizeOnEmerg}
                onChange={(e) => {
                  cockpitAudio.playSwitchClick(e.target.checked, state.soundEnabled);
                  onUpdateState({ copilotStabilizeOnEmerg: e.target.checked });
                }}
                className="w-4 h-4 accent-cyan-500 cursor-pointer"
              />
            </label>
          </div>

          {/* Active Emergencies Step-by-Step Resolution */}
          {active.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-[11px] font-bold text-rose-400 tracking-wider">ACTIVE PROCEDURES</div>
              {active.map((em) => {
                const steps = getEmergencySteps(em, state, overhead);
                const isWarn = em.severity === 'WARNING';
                return (
                  <div
                    key={em.id}
                    className={`rounded-lg border p-3 space-y-2.5 ${
                      isWarn ? 'bg-rose-950/35 border-rose-500/80' : 'bg-amber-950/30 border-amber-500/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className={`font-bold flex items-center gap-1.5 ${isWarn ? 'text-rose-300' : 'text-amber-300'}`}>
                          {isWarn ? <Flame className="w-3.5 h-3.5 shrink-0" /> : <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
                          <span>{em.title}</span>
                        </div>
                        <p className="text-[10px] text-slate-300 mt-0.5 leading-relaxed">{em.detail}</p>
                      </div>
                      <button
                        onClick={() => {
                          cockpitAudio.playButtonBeep(state.soundEnabled);
                          onUpdateState({ activeTab: 'ecam', ecamPage: em.ecamPage });
                          onClose();
                        }}
                        className="px-2 py-1 rounded bg-[#090d12] border border-[#374151] text-[10px] text-cyan-300 hover:bg-slate-800 shrink-0 cursor-pointer"
                      >
                        {em.ecamPage} ECAM
                      </button>
                    </div>

                    <div className="space-y-1">
                      {steps.map((st) => (
                        <div key={st.id} className="flex items-center gap-2 text-[11px]">
                          <CheckCircle2 className={`w-3.5 h-3.5 shrink-0 ${st.done ? 'text-emerald-400' : 'text-slate-600'}`} />
                          <span className={st.done ? 'text-emerald-300 line-through' : 'text-slate-200'}>{st.label}</span>
                        </div>
                      ))}
                    </div>

                    {/* Direct Action Buttons matching the active fault */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {em.type === 'ENG_1_FIRE' && (
                        <>
                          <button
                            onClick={() => onEmergencyAction('ENG_1_IDLE')}
                            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-[10px] font-bold cursor-pointer"
                          >
                            THR 1 IDLE
                          </button>
                          <button
                            onClick={() => onUpdateOverhead({ engineMasters: { ...overhead.engineMasters, eng1: false } })}
                            className="px-2 py-1 rounded bg-rose-700 hover:bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                          >
                            ENG 1 OFF
                          </button>
                          <button
                            onClick={() => onEmergencyAction('FIRE_AGENT_1')}
                            disabled={state.fireAgentsDischarged.eng1}
                            className="px-2 py-1 rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white text-[10px] font-bold cursor-pointer"
                          >
                            {state.fireAgentsDischarged.eng1 ? 'AGENT 1 DISCHARGED' : 'DISCHARGE AGENT 1'}
                          </button>
                        </>
                      )}
                      {em.type === 'ENG_2_FIRE' && (
                        <>
                          <button
                            onClick={() => onEmergencyAction('ENG_2_IDLE')}
                            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-[10px] font-bold cursor-pointer"
                          >
                            THR 2 IDLE
                          </button>
                          <button
                            onClick={() => onUpdateOverhead({ engineMasters: { ...overhead.engineMasters, eng2: false } })}
                            className="px-2 py-1 rounded bg-rose-700 hover:bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                          >
                            ENG 2 OFF
                          </button>
                          <button
                            onClick={() => onEmergencyAction('FIRE_AGENT_2')}
                            disabled={state.fireAgentsDischarged.eng2}
                            className="px-2 py-1 rounded bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white text-[10px] font-bold cursor-pointer"
                          >
                            {state.fireAgentsDischarged.eng2 ? 'AGENT 2 DISCHARGED' : 'DISCHARGE AGENT 2'}
                          </button>
                        </>
                      )}
                      {em.type === 'HYD_LEAK_GREEN' && (
                        <button
                          onClick={() => onEmergencyAction('ISOLATE_HYD_GREEN')}
                          className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-bold cursor-pointer"
                        >
                          ISOLATE GREEN VALVE
                        </button>
                      )}
                      {em.type === 'HYD_LEAK_BLUE' && (
                        <button
                          onClick={() => onEmergencyAction('ISOLATE_HYD_BLUE')}
                          className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-bold cursor-pointer"
                        >
                          ISOLATE BLUE VALVE
                        </button>
                      )}
                      {em.type === 'HYD_LEAK_YELLOW' && (
                        <button
                          onClick={() => onEmergencyAction('ISOLATE_HYD_YELLOW')}
                          className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-bold cursor-pointer"
                        >
                          ISOLATE YELLOW VALVE
                        </button>
                      )}
                      {em.type === 'CABIN_DEPRESS' && (
                        <>
                          <button
                            onClick={() => onEmergencyAction('DEPLOY_OXYGEN')}
                            className="px-2.5 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-[10px] font-bold cursor-pointer"
                          >
                            {state.oxygenMasksDeployed ? 'OXY MASKS ON' : 'DEPLOY OXY MASKS'}
                          </button>
                          <button
                            onClick={() => onEmergencyAction('EMERG_DESCENT')}
                            className="px-2.5 py-1 rounded bg-rose-700 hover:bg-rose-600 text-white text-[10px] font-bold cursor-pointer"
                          >
                            EMERG DESCENT (9,000 FT)
                          </button>
                        </>
                      )}
                      {em.type === 'ELEC_BUS_FAULT' && (
                        <>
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
                            className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-bold cursor-pointer flex items-center gap-1"
                          >
                            <Zap className="w-3 h-3" />
                            <span>APU GEN / BUS TIE</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Trigger Drill Buttons */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold text-slate-400 tracking-wider">TRIGGER PRACTICE DRILL</div>
            <div className="grid grid-cols-1 gap-2">
              {EMERGENCY_LIST.map((tpl) => {
                const alreadyActive = active.some((e) => e.type === tpl.type);
                return (
                  <button
                    key={tpl.type}
                    disabled={alreadyActive}
                    onClick={() => onTriggerEmergency(tpl.type)}
                    className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                      tpl.severity === 'WARNING'
                        ? 'bg-[#181d24] border-rose-500/40 hover:bg-rose-950/40'
                        : 'bg-[#181d24] border-amber-500/40 hover:bg-amber-950/30'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`font-bold ${tpl.severity === 'WARNING' ? 'text-rose-300' : 'text-amber-300'}`}>
                        {tpl.title}
                      </span>
                      <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#090d12] text-slate-400">
                        {alreadyActive ? 'ACTIVE' : tpl.ecamPage}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">{tpl.detail}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
