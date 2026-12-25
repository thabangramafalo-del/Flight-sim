import React, { useState } from 'react';
import { OverheadState, FlightState } from '../types';
import { CHECKLIST_SECTIONS } from '../utils/checklists';
import { CheckSquare, Square, CheckCircle, ArrowRight, RotateCcw, FileText, Lock } from 'lucide-react';
import { cockpitAudio } from '../utils/audio';

interface ChecklistPanelProps {
  overhead: OverheadState;
  state: FlightState;
  onUpdateState: (updates: Partial<FlightState>) => void;
}

export const ChecklistPanel: React.FC<ChecklistPanelProps> = ({
  overhead,
  state,
  onUpdateState,
}) => {
  const [activeSectionIndex, setActiveSectionIndex] = useState<number>(0);

  const section = CHECKLIST_SECTIONS[activeSectionIndex];
  const isPhaseCompleted = state.completedChecklistPhases?.includes(section.phase);
  const manualIds = state.manualChecklistIds || [];

  const handleToggleManual = (itemId: string) => {
    if (isPhaseCompleted) return;
    cockpitAudio.playButtonBeep(state.soundEnabled);
    const next = manualIds.includes(itemId)
      ? manualIds.filter((id) => id !== itemId)
      : [...manualIds, itemId];
    onUpdateState({ manualChecklistIds: next });
  };

  const handleCompleteChecklistPhase = () => {
    cockpitAudio.playButtonBeep(state.soundEnabled);
    const completedList = state.completedChecklistPhases || [];
    if (!completedList.includes(section.phase)) {
      const nextCompleted = [...completedList, section.phase];
      const timestamp = new Date().toUTCString().slice(17, 25) + ' UTC';
      const logEntry = { event: `${section.phase}_DONE`, timestamp };

      onUpdateState({
        completedChecklistPhases: nextCompleted,
        recorderLog: [logEntry, ...(state.recorderLog || [])],
      });
    }

    // Advance to next uncompleted section
    if (activeSectionIndex < CHECKLIST_SECTIONS.length - 1) {
      setActiveSectionIndex(activeSectionIndex + 1);
    }
  };

  const handleResetFlight = () => {
    cockpitAudio.playButtonBeep(state.soundEnabled);
    if (window.confirm('Reset flight and start a brand-new sector?')) {
      window.location.reload();
    }
  };

  const allItemsChecked = section.items.every((item) => item.condition(overhead, state, manualIds.includes(item.id)));

  return (
    <div className="p-4 bg-[#0d1117] h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header & Reset */}
        <div className="bg-[#12161b] border-2 border-[#2a323d] rounded-xl p-4 flex flex-col md:flex-row justify-between items-center shadow-xl gap-4">
          <div>
            <h2 className="text-sm font-mono font-bold text-cyan-400">AIRBUS A320 SOP & LOCKED CHECKLISTS</h2>
            <p className="text-xs text-slate-400">Tap DONE to permanently lock completed phases in the Flight Recorder.</p>
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={handleResetFlight}
              className="flex items-center space-x-1 px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-mono text-xs font-bold transition-all shadow-md"
              title="Start a brand-new flight sector"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>RESET FLIGHT</span>
            </button>
          </div>
        </div>

        {/* Phase Selector Pills */}
        <div className="flex space-x-2 overflow-x-auto pb-2">
          {CHECKLIST_SECTIONS.map((sec, idx) => {
            const isDone = state.completedChecklistPhases?.includes(sec.phase);
            return (
              <button
                key={sec.title}
                onClick={() => {
                  cockpitAudio.playButtonBeep(state.soundEnabled);
                  setActiveSectionIndex(idx);
                }}
                className={`px-4 py-2 rounded-lg text-xs font-mono font-bold whitespace-nowrap transition-all shadow-md flex items-center space-x-1.5 ${
                  activeSectionIndex === idx
                    ? 'bg-cyan-600 text-white ring-2 ring-cyan-400'
                    : isDone
                    ? 'bg-emerald-950/40 border border-emerald-500/40 text-emerald-300'
                    : 'bg-[#12161b] text-slate-400 hover:text-slate-200 border border-[#2a323d]'
                }`}
              >
                {isDone && <Lock className="w-3 h-3 text-emerald-400" />}
                <span>{sec.title}</span>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Checklist Items Card (Left 2 cols) */}
          <div className="lg:col-span-2 bg-[#12161b] border-2 border-[#2a323d] rounded-xl p-6 shadow-xl space-y-4">
            <div className="border-b border-[#222831] pb-3 flex justify-between items-center">
              <div className="flex items-center space-x-2">
                <span className="text-sm font-mono font-bold text-amber-400 tracking-wider">{section.title}</span>
                {isPhaseCompleted && (
                  <span className="bg-emerald-950 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded text-[10px] font-bold">
                    LOCKED (DONE)
                  </span>
                )}
              </div>
              <span className="text-xs font-mono text-emerald-400">
                {section.items.filter((item) => item.condition(overhead, state, manualIds.includes(item.id))).length} / {section.items.length} COMPLETED
              </span>
            </div>

            <div className="space-y-3">
              {section.items.map((item) => {
                const isChecked = isPhaseCompleted || item.condition(overhead, state, manualIds.includes(item.id));

                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      if (!isPhaseCompleted && item.completedManually) {
                        handleToggleManual(item.id);
                      }
                    }}
                    className={`p-3.5 rounded-lg border font-mono text-xs flex items-center justify-between transition-all ${
                      isChecked
                        ? 'bg-emerald-950/20 border-emerald-500/40 text-emerald-300'
                        : 'bg-[#181d24] border-[#2a323d] text-slate-300'
                    } ${!isPhaseCompleted && item.completedManually ? 'cursor-pointer hover:bg-[#1f2630]' : ''}`}
                  >
                    <div className="flex items-center space-x-3">
                      {isChecked ? (
                        <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
                      ) : (
                        <Square className="w-5 h-5 text-slate-500 shrink-0" />
                      )}
                      <span className="font-semibold tracking-wide">{item.title}</span>
                    </div>
                    <div className="flex items-center space-x-2">
                      {!isPhaseCompleted && item.completedManually && !isChecked && (
                        <span className="text-[10px] bg-cyan-950 text-cyan-300 border border-cyan-500/30 px-2 py-0.5 rounded">
                          CLICK TO CHECK
                        </span>
                      )}
                      <span
                        className={`px-2.5 py-1 rounded text-[11px] font-bold ${
                          isChecked ? 'bg-emerald-600 text-white' : 'bg-amber-600/30 text-amber-300 border border-amber-500/30'
                        }`}
                      >
                        {isChecked ? 'DONE' : 'PENDING'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Checklist Complete / Done Button */}
            <div className="pt-4 flex justify-end">
              {!isPhaseCompleted ? (
                <button
                  onClick={handleCompleteChecklistPhase}
                  disabled={!allItemsChecked}
                  className={`flex items-center space-x-2 px-6 py-3 rounded font-mono text-xs font-bold shadow-lg transition-all ${
                    allItemsChecked
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-900/40 cursor-pointer animate-pulse'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>CHECKLIST COMPLETE / DONE</span>
                </button>
              ) : (
                <div className="flex items-center space-x-2 px-6 py-3 rounded bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 font-mono text-xs font-bold">
                  <Lock className="w-4 h-4 text-emerald-400" />
                  <span>PHASE LOCKED IN FLIGHT RECORDER</span>
                </div>
              )}
            </div>
          </div>

          {/* Compact Recorder Log Card (Right col) */}
          <div className="bg-[#12161b] border-2 border-[#2a323d] rounded-xl p-4 shadow-xl flex flex-col justify-between font-mono text-xs">
            <div>
              <div className="flex items-center space-x-2 border-b border-[#222831] pb-2 mb-3">
                <FileText className="w-4 h-4 text-cyan-400" />
                <span className="font-bold text-cyan-400">FLIGHT DATA RECORDER LOG</span>
              </div>
              <p className="text-[11px] text-slate-400 mb-3">Permanent record of completed cockpit actions and locked phases.</p>

              <div className="space-y-2 max-h-[350px] overflow-y-auto pr-1">
                {state.recorderLog && state.recorderLog.length > 0 ? (
                  state.recorderLog.map((log, idx) => (
                    <div key={idx} className="bg-[#181d24] p-2 rounded border border-[#2a323d] flex justify-between items-center text-[11px]">
                      <span className="text-emerald-400 font-bold">{log.event}</span>
                      <span className="text-slate-500 text-[10px]">{log.timestamp}</span>
                    </div>
                  ))
                ) : (
                  <div className="text-slate-500 text-center py-8">No recorded events yet.</div>
                )}
              </div>
            </div>

            <div className="bg-[#090d12] p-2.5 rounded border border-[#1f2937] text-[10px] text-slate-400 text-center mt-4">
              SECURE FDR MEMORY ACTIVE
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
