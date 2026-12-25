import React, { useState } from 'react';
import { ChevronRight, ChevronLeft, CheckCircle, X, Compass } from 'lucide-react';

interface FirstFlightBriefingProps {
  onDismissPermanently: () => void;
  onOpenSetup?: () => void;
}

const BRIEFING_STEPS = [
  {
    title: '01. Cold & Dark Startup',
    subtitle: 'Power up the flight deck',
    points: [
      'Open the OVERHEAD tab and switch on BAT 1, BAT 2, Fuel Pumps, and BEACON light.',
      'Turn on APU MASTER, tap APU START, wait for AVAIL, then switch APU BLEED ON.',
      'Set Engine Mode Selector to IGN/START, open ECAM, and turn Engine Master 1 & 2 ON.',
    ],
  },
  {
    title: '02. Taxi & Takeoff',
    subtitle: 'Clearance and departure',
    points: [
      'Use ATC RADIO (Hold-to-Talk mic or quick chips) to request Push & Start, Taxi, and Takeoff clearance.',
      'Release the parking brake, set Flaps 1 or 2, turn on Taxi/Landing lights, and advance thrust to FLX or TO/GA.',
      'Rotate smoothly after 130 kt, retract landing gear, and keep speed under 250 kt below 10,000 ft AGL.',
    ],
  },
  {
    title: '03. Autopilot Climb & Cruise',
    subtitle: 'Fly the FCU automatically',
    points: [
      'Pick any South African airport pair in PFD / ND to compute real NM distance and bearing.',
      'Engage AP 1 with NAV (track destination) or HDG, set ALT + V/S to climb, and turn on A/THR for target speed.',
      'Use the 1x / 2x / 4x toggle in the top bar during cruise to shorten long sectors.',
    ],
  },
  {
    title: '04. ILS Approach & Landing',
    subtitle: 'Guided descent to touchdown',
    points: [
      'Within 20 NM (or using Quick Approach Skip), arm APPR + LOC + A/THR to capture the localizer and 3° glideslope.',
      'Arm Speedbrake, set Flaps 3 or FULL, lower Landing Gear before 1,000 ft AGL, and follow GPWS callouts.',
      'Disconnect AP 1 near the threshold to flare gently for a touchdown gentler than -500 fpm.',
    ],
  },
  {
    title: '05. Gate Shutdown & Debrief',
    subtitle: 'Complete the mission',
    points: [
      'After rollout, set the parking brake, switch Engine Masters 1 & 2 OFF, and complete the Shutdown checklist.',
      'Your Mission Debrief screen will open automatically with your final score, touchdown rate, fuel used, and mistakes.',
    ],
  },
];

export const FirstFlightBriefing: React.FC<FirstFlightBriefingProps> = ({ onDismissPermanently, onOpenSetup }) => {
  const [step, setStep] = useState(0);
  const current = BRIEFING_STEPS[step];
  const isLast = step === BRIEFING_STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#12161b]/95 border border-[#2a323d] rounded-xl max-w-xl w-full shadow-2xl overflow-hidden text-slate-100">
        {/* Header */}
        <div className="px-6 py-4 border-b border-[#222831] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Compass className="w-5 h-5 text-cyan-400 shrink-0" />
            <div>
              <h2 className="text-base font-semibold tracking-wide text-slate-100">
                First Flight Captain&apos;s Briefing
              </h2>
              <p className="text-xs text-slate-400">
                Step {step + 1} of {BRIEFING_STEPS.length} · One-time overview
              </p>
            </div>
          </div>
          <button
            onClick={onDismissPermanently}
            aria-label="Dismiss briefing permanently"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step progress bar */}
        <div className="h-1 bg-[#1b222c] w-full">
          <div
            className="h-full bg-cyan-500 transition-all duration-200"
            style={{ width: `${((step + 1) / BRIEFING_STEPS.length) * 100}%` }}
          />
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          <div>
            <h3 className="text-lg font-semibold text-amber-400">{current.title}</h3>
            <p className="text-xs text-slate-400 mt-0.5">{current.subtitle}</p>
          </div>
          <ul className="space-y-3 text-sm text-slate-200 leading-relaxed">
            {current.points.map((pt, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="text-cyan-400 font-mono text-xs mt-1 shrink-0">{i + 1}.</span>
                <span>{pt}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#0d1117] border-t border-[#222831] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              onClick={onDismissPermanently}
              className="text-xs font-medium text-slate-400 hover:text-slate-100 transition-colors cursor-pointer"
            >
              Got It — Never Show Again
            </button>
            {onOpenSetup && (
              <button
                onClick={onOpenSetup}
                className="text-xs font-mono font-bold text-cyan-400 hover:text-cyan-300 cursor-pointer"
              >
                Mic &amp; Device Setup
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              disabled={step === 0}
              className="px-3 py-2 rounded-lg text-xs font-semibold bg-[#181d24] border border-[#2a323d] text-slate-300 hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Back
            </button>
            {isLast ? (
              <button
                onClick={onDismissPermanently}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle className="w-3.5 h-3.5" />
                Got It — Never Show Again
              </button>
            ) : (
              <button
                onClick={() => setStep((s) => Math.min(BRIEFING_STEPS.length - 1, s + 1))}
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-cyan-600 hover:bg-cyan-500 text-white flex items-center gap-1 cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
