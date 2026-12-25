import React from 'react';
import { FlightState } from '../types';
import { Award, AlertTriangle, CheckCircle, RotateCcw, X } from 'lucide-react';

interface MissionDebriefModalProps {
  state: FlightState;
  onNewMission: () => void;
  onClose: () => void;
}

export const MissionDebriefModal: React.FC<MissionDebriefModalProps> = ({
  state,
  onNewMission,
  onClose,
}) => {
  const totalPenalty = state.mistakes.reduce((sum, m) => sum + m.penalty, 0);
  const score = Math.max(0, 100 - totalPenalty);
  const fuelUsed = Math.max(0, Math.round(state.initialFuelKg - state.fuelKg));
  const tdVs = state.touchdownVsFpm !== null ? Math.round(state.touchdownVsFpm) : null;

  const grade =
    score >= 95 ? 'Captain Distinction' :
    score >= 85 ? 'Safe Commercial Flight' :
    score >= 70 ? 'Standard Pass — Minor Deviations' :
    'Review Required';

  const scoreColor =
    score >= 85 ? 'text-emerald-400' : score >= 70 ? 'text-amber-400' : 'text-rose-400';

  return (
    <div className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#12161b] border border-[#2a323d] rounded-xl max-w-2xl w-full shadow-2xl overflow-hidden text-slate-100 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#222831] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <Award className={`w-5 h-5 ${scoreColor}`} />
            <div>
              <h2 className="text-base font-semibold text-slate-100">Mission Debrief &amp; Score Report</h2>
              <p className="text-xs text-slate-400 font-mono tabular-nums">
                {state.departureIcao} → {state.arrivalIcao} · RWY {state.runwayLabel}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close debrief"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1">
          {/* Score & Metrics Row */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 pb-5 border-b border-[#222831]">
            <div>
              <div className="text-xs text-slate-400">Final Score</div>
              <div className={`text-3xl font-mono font-bold tabular-nums mt-1 ${scoreColor}`}>
                {score}<span className="text-sm text-slate-500 font-normal">/100</span>
              </div>
              <div className="text-xs text-slate-400 mt-0.5">{grade}</div>
            </div>

            <div>
              <div className="text-xs text-slate-400">Touchdown Rate</div>
              <div className={`text-xl font-mono font-bold tabular-nums mt-1 ${
                tdVs === null ? 'text-slate-400' : tdVs < -500 ? 'text-rose-400' : 'text-emerald-400'
              }`}>
                {tdVs === null ? '—' : `${tdVs} fpm`}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">Target ≥ -500 fpm</div>
            </div>

            <div>
              <div className="text-xs text-slate-400">Fuel Used</div>
              <div className="text-xl font-mono font-bold tabular-nums text-amber-400 mt-1">
                {fuelUsed.toLocaleString()} kg
              </div>
              <div className="text-xs text-slate-500 mt-0.5">
                {Math.round(state.fuelKg).toLocaleString()} kg left
              </div>
            </div>

            <div>
              <div className="text-xs text-slate-400">Infractions</div>
              <div className={`text-xl font-mono font-bold tabular-nums mt-1 ${
                state.mistakes.length === 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}>
                {state.mistakes.length}
              </div>
              <div className="text-xs text-slate-500 mt-0.5">-{totalPenalty} pts penalty</div>
            </div>
          </div>

          {/* Itemized Mistake List */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
              {state.mistakes.length === 0 ? (
                <>
                  <CheckCircle className="w-4 h-4 text-emerald-400" />
                  Perfect Flight — Zero SOP or Safety Violations
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 text-amber-400" />
                  Itemized Flight Mistakes
                </>
              )}
            </h3>

            {state.mistakes.length === 0 ? (
              <p className="text-xs text-slate-400">
                All takeoff, climb, speed, lighting, bank angle, approach, and landing checks were flown within limits.
              </p>
            ) : (
              <div className="divide-y divide-[#222831] border border-[#222831] rounded-lg overflow-hidden">
                {state.mistakes.map((m) => (
                  <div
                    key={m.id}
                    className="px-4 py-3 bg-[#181d24] flex items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="font-medium text-slate-100">{m.description}</div>
                      <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                        {m.timestamp} · {m.code}
                      </div>
                    </div>
                    <span className="font-mono font-bold text-rose-400 tabular-nums shrink-0">
                      -{m.penalty} pts
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Emergencies & Faults Debrief */}
          {state.emergencyHistory.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-[#222831]">
              <h3 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                Emergencies &amp; Fault Handling ({state.emergencyHistory.length})
              </h3>
              <div className="divide-y divide-[#222831] border border-[#222831] rounded-lg overflow-hidden">
                {state.emergencyHistory.map((eh) => (
                  <div
                    key={eh.id}
                    className="px-4 py-2.5 bg-[#181d24] flex items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="font-semibold text-slate-100">{eh.title}</div>
                      <div className="text-[11px] font-mono text-slate-400">
                        {eh.triggeredAt}{eh.resolvedAt ? ` → ${eh.resolvedAt}` : ''} · {eh.notes}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold shrink-0 ${
                        eh.outcome === 'RESOLVED'
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                          : eh.outcome === 'MISHANDLED'
                          ? 'bg-rose-950 text-rose-300 border border-rose-500/50'
                          : 'bg-amber-950 text-amber-300 border border-amber-500/50'
                      }`}
                    >
                      {eh.outcome}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#0d1117] border-t border-[#222831] flex items-center justify-between shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#181d24] border border-[#2a323d] text-slate-300 hover:bg-slate-800 cursor-pointer"
          >
            Continue Inspecting Cockpit
          </button>
          <button
            onClick={onNewMission}
            className="px-5 py-2 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            New Mission
          </button>
        </div>
      </div>
    </div>
  );
};
