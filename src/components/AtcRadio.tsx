import React, { useState, useRef } from 'react';
import { AtcClearances, FlightState } from '../types';
import { Radio, Send, Mic, MicOff, CheckCircle, Wind } from 'lucide-react';
import { cockpitAudio } from '../utils/audio';
import { computeWindComponents, formatMetarBrief } from '../utils/weather';

interface AtcRadioProps {
  state: FlightState;
  onGrantClearance: (key: keyof AtcClearances) => void;
  onLogEvent: (event: string) => void;
}

interface Message {
  sender: 'pilot' | 'atc';
  text: string;
  time: string;
}

interface QuickChip {
  label: string;
  key: keyof AtcClearances;
  prompt: (depIcao: string, depRwy: string, arrIcao: string, arrRwy: string) => string;
}

const QUICK_CHIPS: QuickChip[] = [
  {
    label: 'Clearance',
    key: 'clearance',
    prompt: (dep, _dr, arr) => `${dep} Delivery, Airbus A320 requesting IFR clearance to ${arr}.`,
  },
  {
    label: 'Push & Start',
    key: 'pushStart',
    prompt: (dep) => `${dep} Ground, Airbus A320 requesting pushback and engine start.`,
  },
  {
    label: 'Taxi',
    key: 'taxi',
    prompt: (dep, dr) => `${dep} Ground, Airbus A320 ready to taxi to runway ${dr}.`,
  },
  {
    label: 'Takeoff',
    key: 'takeoff',
    prompt: (dep, dr) => `${dep} Tower, Airbus A320 holding short runway ${dr}, ready for departure.`,
  },
  {
    label: 'Approach',
    key: 'approach',
    prompt: (_dep, _dr, arr, ar) => `${arr} Approach, Airbus A320 requesting ILS approach runway ${ar}.`,
  },
  {
    label: 'Landing',
    key: 'landing',
    prompt: (_dep, _dr, arr, ar) => `${arr} Tower, Airbus A320 established ILS runway ${ar}, requesting landing clearance.`,
  },
];

function detectClearanceKeys(text: string): Array<keyof AtcClearances> {
  const lower = text.toLowerCase();
  const keys = new Set<keyof AtcClearances>();
  if (lower.includes('push') || lower.includes('start')) keys.add('pushStart');
  if (lower.includes('taxi') || lower.includes('holding point') || lower.includes('alpha')) keys.add('taxi');
  if (lower.includes('takeoff') || lower.includes('take off') || lower.includes('departure') || lower.includes('line up')) keys.add('takeoff');
  if (lower.includes('approach') || lower.includes('ils') || lower.includes('descent')) keys.add('approach');
  if (lower.includes('cleared to land') || lower.includes('landing') || lower.includes('established') || lower.includes('final')) keys.add('landing');
  if (lower.includes('ifr') || lower.includes('squawk') || lower.includes('clearance')) keys.add('clearance');
  return Array.from(keys);
}

function buildLocalAtcReply(text: string, state: FlightState): { reply: string; clearanceKey?: keyof AtcClearances } {
  const lower = text.toLowerCase();
  const dep = state.departureAirport;
  const arr = state.arrivalAirport;
  const alt = Math.round(state.altitude);
  const hdg = String(Math.round(state.heading) % 360).padStart(3, '0');
  const depWind = computeWindComponents(state.depWeather, dep);
  const arrWind = computeWindComponents(state.arrWeather, arr);
  const depRwyText = depWind.recommendReciprocal
    ? `runway ${depWind.activeRunway} (tailwind swap from ${dep.runway})`
    : `runway ${dep.runway}`;
  const arrRwyText = arrWind.recommendReciprocal
    ? `runway ${arrWind.activeRunway} (tailwind advisory on ${arr.runway})`
    : `runway ${arr.runway}`;
  const spdNote = alt < 10000 && state.speed > 250 ? ' Maintain 250 knots or less below 10,000 feet.' : '';

  if (lower.includes('taxi')) {
    return {
      reply: `${dep.icao} Ground: Airbus A320, taxi holding point ${depRwyText} via Alpha. Crosswind ${Math.abs(depWind.crosswindKt)} knots.`,
      clearanceKey: 'taxi',
    };
  }
  if (lower.includes('push') || lower.includes('start')) {
    return {
      reply: `${dep.icao} Ground: Airbus A320, pushback and start approved facing ${depRwyText}. Dep weather ${formatMetarBrief(state.depWeather)}.`,
      clearanceKey: 'pushStart',
    };
  }
  if (lower.includes('takeoff') || lower.includes('take off') || lower.includes('departure') || lower.includes('ready')) {
    return {
      reply: `${dep.icao} Tower: ${formatMetarBrief(state.depWeather)}, ${depRwyText} cleared for takeoff. Climb ${Math.round(state.targetAltitude)} feet via ${state.activeWaypoint}, max 250 knots below 10,000.`,
      clearanceKey: 'takeoff',
    };
  }
  if (lower.includes('approach') || lower.includes('ils') || lower.includes('descent')) {
    const appAlt = arr.elevationFt + 3500;
    return {
      reply: `${arr.icao} Approach: Radar contact ${alt} feet, heading ${hdg}. Descend ${appAlt} feet direct ${state.activeWaypoint}, expect ILS ${arrRwyText}. ${formatMetarBrief(state.arrWeather)}.${spdNote}`,
      clearanceKey: 'approach',
    };
  }
  if (lower.includes('landing') || lower.includes('established') || lower.includes('final')) {
    return {
      reply: `${arr.icao} Tower: Airbus A320, ${arrRwyText}, ${formatMetarBrief(state.arrWeather)}, cleared to land. Report vacated.`,
      clearanceKey: 'landing',
    };
  }
  if (lower.includes('clearance') || lower.includes('ifr')) {
    return {
      reply: `${dep.icao} Delivery: Cleared to ${arr.icao} via ${state.activeWaypoint}, depart ${depRwyText}, initial climb ${Math.round(state.targetAltitude)} feet, squawk 2401.`,
      clearanceKey: 'clearance',
    };
  }
  return {
    reply: `${state.distanceNm <= 30 ? arr.icao : dep.icao} Control: Radar contact ${alt} feet, heading ${hdg}, leg ${state.activeWaypoint}. ${formatMetarBrief(state.distanceNm <= 30 ? state.arrWeather : state.depWeather)}.${spdNote}`,
  };
}

export const AtcRadio: React.FC<AtcRadioProps> = ({ state, onGrantClearance, onLogEvent }) => {
  const dep = state.departureAirport;
  const arr = state.arrivalAirport;

  const [messages, setMessages] = useState<Message[]>([
    {
      sender: 'atc',
      text: `${dep.icao} Delivery: Airbus A320, standby on 121.90 MHz for IFR clearance to ${arr.icao} runway ${arr.runway}. QNH 1013.`,
      time: new Date().toUTCString().slice(17, 22) + ' UTC',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [micNote, setMicNote] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  const handleSend = async (customPrompt?: string, explicitClearanceKey?: keyof AtcClearances) => {
    const textToSend = (customPrompt ?? input).trim();
    if (!textToSend) return;

    cockpitAudio.playButtonBeep(state.soundEnabled);
    const time = new Date().toUTCString().slice(17, 22) + ' UTC';
    setMessages((prev) => [...prev, { sender: 'pilot', text: textToSend, time }]);
    if (!customPrompt) setInput('');
    setLoading(true);
    onLogEvent(`RADIO_TX_${textToSend.slice(0, 22).toUpperCase().replace(/[^A-Z0-9]+/g, '_')}`);

    const localEval = buildLocalAtcReply(textToSend, state);
    const initialKeys = new Set<keyof AtcClearances>(detectClearanceKeys(textToSend));
    if (explicitClearanceKey) initialKeys.add(explicitClearanceKey);
    if (localEval.clearanceKey) initialKeys.add(localEval.clearanceKey);

    // Immediately grant detected clearances so checklists update instantly without waiting on network
    initialKeys.forEach((k) => onGrantClearance(k));

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    try {
      const activeAp = state.distanceNm <= 30 ? arr : dep;
      const activeWx = state.distanceNm <= 30 ? state.arrWeather : state.depWeather;
      const activeWind = computeWindComponents(activeWx, activeAp);

      const res = await fetch('/api/atc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          message: textToSend,
          flightPhase: state.flightPhase,
          altitude: Math.round(state.altitude),
          heading: Math.round(state.heading) % 360,
          speed: Math.round(state.speed),
          departureIcao: dep.icao,
          departureRunway: dep.runway,
          arrivalIcao: arr.icao,
          arrivalRunway: arr.runway,
          distanceNm: Math.round(state.distanceNm),
          activeWaypoint: state.activeWaypoint,
          depWeather: state.depWeather,
          arrWeather: state.arrWeather,
          recommendedRunway: activeWind.activeRunway,
          headwindKt: activeWind.headwindKt,
          crosswindKt: activeWind.crosswindKt,
        }),
      });

      const data = await res.json();
      const rawReply: string = data?.response || '';
      const useLocal = !rawReply || rawReply.includes('GEMINI_API_KEY not configured');
      const finalReply = useLocal ? localEval.reply : rawReply;

      // Also grant any clearance phrases returned in the AI reply
      detectClearanceKeys(finalReply).forEach((k) => {
        if (!initialKeys.has(k)) onGrantClearance(k);
      });

      setMessages((prev) => [
        ...prev,
        { sender: 'atc', text: finalReply, time: new Date().toUTCString().slice(17, 22) + ' UTC' },
      ]);
      cockpitAudio.speakAtc(finalReply, state.soundEnabled, state.volume);
    } catch {
      setMessages((prev) => [
        ...prev,
        { sender: 'atc', text: localEval.reply, time: new Date().toUTCString().slice(17, 22) + ' UTC' },
      ]);
      cockpitAudio.speakAtc(localEval.reply, state.soundEnabled, state.volume);
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  const startPtt = () => {
    setMicNote(null);
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setMicNote('Voice mic unavailable in this browser — use the 1-tap radio call chips below.');
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (event: any) => {
        const transcript = event.results?.[0]?.[0]?.transcript;
        if (transcript) {
          handleSend(transcript);
        }
      };
      rec.onerror = () => {
        setMicNote('Could not capture voice — try again or tap a quick radio chip.');
        setListening(false);
      };
      rec.onend = () => {
        setListening(false);
      };
      recognitionRef.current = rec;
      setListening(true);
      cockpitAudio.playSwitchClick(true, state.soundEnabled);
      rec.start();
    } catch {
      setMicNote('Microphone access blocked — use the 1-tap radio call chips below.');
      setListening(false);
    }
  };

  const stopPtt = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
    }
    setListening(false);
  };

  return (
    <div className="p-4 bg-[#0d1117] h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto space-y-4">
        {/* Header */}
        <div className="bg-[#12161b] border border-[#2a323d] rounded-xl p-4 flex flex-wrap justify-between items-center gap-3 shadow-lg">
          <div className="flex items-center gap-3">
            <Radio className="w-5 h-5 text-cyan-400" />
            <div>
              <h2 className="text-sm font-mono font-bold text-cyan-400">VHF VOICE ATC RADIO</h2>
              <p className="text-xs text-slate-400 font-mono tabular-nums">
                {dep.icao} RWY {dep.runway} → {arr.icao} RWY {arr.runway} · {state.flightPhase.replace(/_/g, ' ')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-emerald-400">FREQ 121.90 MHz</span>
            <button
              onMouseDown={startPtt}
              onMouseUp={stopPtt}
              onMouseLeave={listening ? stopPtt : undefined}
              onTouchStart={(e) => { e.preventDefault(); startPtt(); }}
              onTouchEnd={(e) => { e.preventDefault(); stopPtt(); }}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer select-none ${
                listening
                  ? 'bg-rose-600 text-white shadow-lg'
                  : 'bg-cyan-600 hover:bg-cyan-500 text-white'
              }`}
              title="Hold to speak to ATC"
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span>{listening ? 'LISTENING...' : 'HOLD TO TALK (PTT)'}</span>
            </button>
          </div>
        </div>

        {micNote && (
          <div className="px-3 py-2 rounded-lg bg-amber-950/40 border border-amber-500/40 text-amber-300 text-xs font-mono">
            {micNote}
          </div>
        )}

        {/* Live Weather & Active Runway Strip */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
          {[
            { label: 'DEP', ap: dep, wx: state.depWeather },
            { label: 'ARR', ap: arr, wx: state.arrWeather },
          ].map(({ label, ap, wx }) => {
            const wc = computeWindComponents(wx, ap);
            return (
              <div
                key={label}
                className="bg-[#12161b] border border-[#2a323d] rounded-lg px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Wind className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="font-bold text-slate-200">{label} {ap.icao}</span>
                  <span className="text-slate-400 truncate">
                    {String(wx.windDirDeg).padStart(3, '0')}°/{wx.windSpeedKt}kt · {wx.tempC}°C · {wx.condition}
                  </span>
                </div>
                <span className={wc.recommendReciprocal ? 'text-amber-400 font-bold shrink-0' : 'text-emerald-400 font-bold shrink-0'}>
                  RWY {wc.activeRunway}{wc.recommendReciprocal ? ' (SWAP)' : ''}
                </span>
              </div>
            );
          })}
        </div>

        {/* 6 One-Tap Quick Radio Call Chips */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2 font-mono text-xs">
          {QUICK_CHIPS.map((chip) => {
            const granted = state.atcClearances[chip.key];
            return (
              <button
                key={chip.key}
                onClick={() => handleSend(chip.prompt(dep.icao, dep.runway, arr.icao, arr.runway), chip.key)}
                className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer flex items-center justify-between gap-1 ${
                  granted
                    ? 'bg-emerald-950/30 border-emerald-500/50 text-emerald-300'
                    : 'bg-[#12161b] border-[#2a323d] text-cyan-300 hover:bg-[#181d24]'
                }`}
              >
                <span className="truncate font-semibold">{chip.label}</span>
                {granted && <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
              </button>
            );
          })}
        </div>

        {/* Radio Log Box */}
        <div className="bg-[#12161b] border border-[#2a323d] rounded-xl p-4 shadow-lg min-h-[300px] flex flex-col justify-between">
          <div className="space-y-3 overflow-y-auto max-h-[340px] pr-1">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex font-mono text-xs ${m.sender === 'pilot' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-lg p-3 rounded-xl border ${
                    m.sender === 'pilot'
                      ? 'bg-cyan-950/40 border-cyan-500/40 text-cyan-200'
                      : 'bg-[#181d24] border-[#2a323d] text-slate-200'
                  }`}
                >
                  <div className="flex justify-between items-center gap-4 mb-1 text-[10px] text-slate-400">
                    <span className="font-bold">{m.sender === 'pilot' ? 'CAPTAIN' : 'ATC'}</span>
                    <span className="tabular-nums">{m.time}</span>
                  </div>
                  <p className="leading-relaxed">{m.text}</p>
                </div>
              </div>
            ))}
            {loading && (
              <div className="text-xs font-mono text-cyan-400">ATC transmitting...</div>
            )}
          </div>

          {/* Text Fallback Input */}
          <div className="mt-4 pt-3 border-t border-[#2a323d] flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder={`Call ${state.distanceNm <= 30 ? arr.icao : dep.icao} ATC...`}
              className="flex-1 bg-[#090d12] border border-[#374151] rounded-lg px-4 py-2 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500"
            />
            <button
              onClick={() => handleSend()}
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <span>TX</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
