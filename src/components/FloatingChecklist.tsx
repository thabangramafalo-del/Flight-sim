import React, { useEffect, useRef, useState } from 'react';
import { FlightState, OverheadState } from '../types';
import { CHECKLIST_SECTIONS } from '../utils/checklists';
import { CheckCircle, ChevronDown, ChevronUp, ListChecks, Square } from 'lucide-react';
import { cockpitAudio } from '../utils/audio';

interface FloatingChecklistProps {
  overhead: OverheadState;
  state: FlightState;
  onUpdateState: (updates: Partial<FlightState>) => void;
}

/** Determine which checklist stage is currently relevant based on live flight progress */
function getStageRelevantSection(state: FlightState) {
  const completed = state.completedChecklistPhases || [];
  const activeElevFt = state.distanceNm <= 25 ? state.arrElevationFt : state.depElevationFt;
  const aglFt = Math.max(0, state.altitude - activeElevFt);

  // If grounded after landing, jump directly to SHUTDOWN if not done
  if (state.landingStatus !== 'IN_FLIGHT' && !completed.includes('SHUTDOWN')) {
    return CHECKLIST_SECTIONS.find((s) => s.phase === 'SHUTDOWN');
  }
  // If descending/approaching destination, surface APPROACH
  if (state.hasBeenAirborne && (state.distanceNm <= 24 || state.flightPhase === 'APPROACH') && !completed.includes('APPROACH')) {
    return CHECKLIST_SECTIONS.find((s) => s.phase === 'APPROACH');
  }
  // After liftoff / climb passing 10,000 ft, surface CLIMB_10000
  if (state.hasBeenAirborne && (aglFt >= 400 || state.flightPhase === 'CLIMB') && !completed.includes('CLIMB_10000')) {
    return CHECKLIST_SECTIONS.find((s) => s.phase === 'CLIMB_10000');
  }

  // Otherwise follow the first uncompleted pre-departure stage strictly in order
  return CHECKLIST_SECTIONS.find((sec) => !completed.includes(sec.phase));
}

export const FloatingChecklist: React.FC<FloatingChecklistProps> = ({
  overhead,
  state,
  onUpdateState,
}) => {
  const activeSection = getStageRelevantSection(state);
  const completedPhases = state.completedChecklistPhases || [];
  const manualIds = state.manualChecklistIds || [];

  const [expanded, setExpanded] = useState<boolean>(false);
  const lastPhaseRef = useRef<string | null>(null);
  const autoClosedPhasesRef = useRef<Set<string>>(new Set());

  const evaluated = activeSection
    ? activeSection.items.map((item) => ({
        item,
        done: item.condition(overhead, state, manualIds.includes(item.id)),
      }))
    : [];
  const doneCount = evaluated.filter((e) => e.done).length;
  const totalCount = evaluated.length;
  const remaining = evaluated.filter((e) => !e.done);
  const allChecked = totalCount > 0 && remaining.length === 0;

  // Smart auto-open when entering a new stage that requires actions (not during quiet cruise)
  useEffect(() => {
    if (!activeSection) {
      setExpanded(false);
      return;
    }

    const phase = activeSection.phase;
    const isQuietCruise =
      state.flightPhase === 'CRUISE' && phase !== 'APPROACH' && phase !== 'CLIMB_10000';

    if (lastPhaseRef.current !== phase) {
      lastPhaseRef.current = phase;
      if (!isQuietCruise && !allChecked) {
        setExpanded(true);
      } else {
        setExpanded(false);
      }
    }
  }, [activeSection?.phase, state.flightPhase, allChecked]);

  // Smart auto-close the moment every item in the active stage is checked off
  useEffect(() => {
    if (!activeSection || !allChecked) return;
    if (!autoClosedPhasesRef.current.has(activeSection.phase)) {
      autoClosedPhasesRef.current.add(activeSection.phase);
      setExpanded(false);
    }
  }, [activeSection, allChecked]);

  if (!activeSection) return null;

  const shortPhaseName = activeSection.title.replace(' CHECKLIST', '');

  const handleToggleManual = (id: string) => {
    cockpitAudio.playButtonBeep(state.soundEnabled);
    const next = manualIds.includes(id)
      ? manualIds.filter((x) => x !== id)
      : [...manualIds, id];
    onUpdateState({ manualChecklistIds: next });
  };

  const handleCompletePhase = () => {
    if (!allChecked) return;
    cockpitAudio.playButtonBeep(state.soundEnabled);
    const timestamp = new Date().toUTCString().slice(17, 25) + ' UTC';
    onUpdateState({
      completedChecklistPhases: [...completedPhases, activeSection.phase],
      recorderLog: [{ event: `${activeSection.phase}_DONE`, timestamp }, ...(state.recorderLog || [])],
    });
    setExpanded(false);
  };

  return (
    <div className="fixed bottom-3 right-3 z-40 font-mono">
      {!expanded ? (
        <button
          onClick={() => {
            cockpitAudio.playButtonBeep(state.soundEnabled);
            setExpanded(true);
          }}
          className={`flex items-center gap-2 px-3 py-2 rounded-full border shadow-xl text-[11px] font-bold cursor-pointer transition-all ${
            allChecked
              ? 'bg-emerald-700 border-emerald-400 text-white'
              : 'bg-[#12161b]/95 border-cyan-500/60 text-cyan-200 hover:bg-[#181d24]'
          }`}
          title="Open active stage checklist"
        >
          <ListChecks className="w-3.5 h-3.5" />
          <span className="max-w-[165px] truncate">{shortPhaseName}</span>
          <span className="tabular-nums opacity-90">
            {doneCount}/{totalCount}
          </span>
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
      ) : (
        <div className="w-80 bg-[#12161b]/95 backdrop-blur border border-[#2a323d] rounded-xl shadow-2xl overflow-hidden">
          <button
            onClick={() => {
              cockpitAudio.playButtonBeep(state.soundEnabled);
              setExpanded(false);
            }}
            className="w-full px-3 py-2 bg-[#181d24] border-b border-[#222831] flex items-center justify-between text-[11px] font-bold text-amber-400 cursor-pointer"
          >
            <div className="flex items-center gap-1.5 truncate">
              <ListChecks className="w-3.5 h-3.5 shrink-0 text-cyan-400" />
              <span className="truncate">{shortPhaseName}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0 text-emerald-400 tabular-nums">
              <span>{doneCount}/{totalCount}</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </div>
          </button>

          <div className="p-2.5 space-y-1.5 max-h-60 overflow-y-auto">
            {remaining.length === 0 ? (
              <div className="text-[11px] text-emerald-300 bg-emerald-950/30 border border-emerald-500/40 rounded px-2.5 py-2 flex items-center gap-2">
                <CheckCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Stage complete! Tap DONE to lock &amp; continue.</span>
              </div>
            ) : (
              remaining.map(({ item }) => (
                <div
                  key={item.id}
                  onClick={() => item.completedManually && handleToggleManual(item.id)}
                  className={`flex items-center gap-2 px-2 py-1.5 rounded border text-[10px] leading-snug bg-[#181d24] border-[#2a323d] text-slate-200 ${
                    item.completedManually ? 'cursor-pointer hover:border-cyan-500/50' : ''
                  }`}
                >
                  <Square className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="flex-1">{item.title}</span>
                  {item.completedManually && (
                    <span className="text-[9px] text-cyan-300 font-bold shrink-0">TAP</span>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="px-2.5 pb-2.5 pt-1.5 flex items-center justify-between gap-2 border-t border-[#222831]">
            <button
              onClick={() => {
                cockpitAudio.playButtonBeep(state.soundEnabled);
                onUpdateState({ activeTab: 'checklist' });
              }}
              className="text-[10px] text-cyan-400 hover:text-cyan-300 cursor-pointer"
            >
              ALL 9 STAGES
            </button>
            <button
              onClick={handleCompletePhase}
              disabled={!allChecked}
              className={`px-3 py-1 rounded text-[10px] font-bold flex items-center gap-1 transition-all ${
                allChecked
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer'
                  : 'bg-slate-800 text-slate-500 cursor-not-allowed'
              }`}
            >
              <CheckCircle className="w-3 h-3" />
              <span>DONE</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
