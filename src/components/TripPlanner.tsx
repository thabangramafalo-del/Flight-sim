import React, { useEffect, useState } from 'react';
import { FlightState } from '../types';
import {
  AIRPORTS,
  AirportInfo,
  calculateBearingDeg,
  calculateDistanceNm,
  calculateRecommendedFuelKg,
  generateRandomAfricanAirport,
} from '../utils/airports';
import { computeWindComponents, formatMetarCode } from '../utils/weather';
import { cockpitAudio } from '../utils/audio';
import { CloudRain, Compass, Fuel, Moon, Navigation, Plane, Shuffle, Sun, Wind } from 'lucide-react';

interface TripPlannerProps {
  state: FlightState;
  onSelectAirportPair: (dep: AirportInfo, arr: AirportInfo, fuelOverrideKg?: number) => void;
  onLoadFuelTruck: (fuelKg: number) => void;
  onUpdateState: (updates: Partial<FlightState>) => void;
}

const CRUISE_OPTIONS = [12000, 18000, 24000, 28000, 34000];

export const TripPlanner: React.FC<TripPlannerProps> = ({
  state,
  onSelectAirportPair,
  onLoadFuelTruck,
  onUpdateState,
}) => {
  const dep = state.departureAirport;
  const arr = state.arrivalAirport;
  const distNm = calculateDistanceNm(dep, arr);
  const courseDeg = calculateBearingDeg(dep, arr);
  const recFuelKg = calculateRecommendedFuelKg(distNm);
  const estMinutes = Math.max(12, Math.round((distNm / 410) * 60 + 14));
  const estHours = Math.floor(estMinutes / 60);
  const estRemMin = estMinutes % 60;

  const [fuelSlider, setFuelSlider] = useState<number>(state.requestedFuelKg || recFuelKg);
  useEffect(() => {
    setFuelSlider(state.requestedFuelKg || recFuelKg);
  }, [state.requestedFuelKg, recFuelKg]);

  const airportOptions: AirportInfo[] = [...AIRPORTS];
  if (!airportOptions.some((a) => a.icao === dep.icao)) airportOptions.push(dep);
  if (!airportOptions.some((a) => a.icao === arr.icao)) airportOptions.push(arr);

  const handleBushStrip = () => {
    cockpitAudio.playButtonBeep(state.soundEnabled);
    const bush = generateRandomAfricanAirport(Date.now());
    const d = calculateDistanceNm(dep, bush);
    onSelectAirportPair(dep, bush, calculateRecommendedFuelKg(d));
  };

  return (
    <div className="p-4 bg-[#0d1117] h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto space-y-4 font-mono">
        {/* Header */}
        <div className="bg-[#12161b] border border-[#2a323d] rounded-xl p-4 flex flex-wrap justify-between items-center gap-3 shadow-lg">
          <div className="flex items-center gap-3">
            <Compass className="w-5 h-5 text-cyan-400" />
            <div>
              <h2 className="text-sm font-bold text-cyan-400">PRE-FLIGHT TRIP PLANNER &amp; LIVE METAR</h2>
              <p className="text-xs text-slate-400">
                Choose your route, cruise altitude, and fuel load. Toggle FOLLOW TRIP PLAN on the autopilot once airborne.
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              cockpitAudio.playButtonBeep(state.soundEnabled);
              onUpdateState({ activeTab: 'pfd' });
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
          >
            <Plane className="w-4 h-4" />
            <span>GO TO COCKPIT</span>
          </button>
        </div>

        {/* Route & Cruise Setup */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[#12161b] border border-[#2a323d] rounded-xl p-4 space-y-3 shadow-lg">
            <div className="text-xs font-bold text-amber-400 border-b border-[#222831] pb-2">
              1. ROUTE SELECTION
            </div>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">DEPARTURE AIRPORT</label>
                <select
                  value={dep.icao}
                  onChange={(e) => {
                    cockpitAudio.playButtonBeep(state.soundEnabled);
                    const nextDep = airportOptions.find((a) => a.icao === e.target.value) || AIRPORTS[0];
                    const nextArr = nextDep.icao === arr.icao ? AIRPORTS.find((a) => a.icao !== nextDep.icao)! : arr;
                    onSelectAirportPair(nextDep, nextArr);
                  }}
                  className="w-full bg-[#090d12] border border-[#374151] rounded px-3 py-2 text-cyan-300 focus:outline-none focus:border-cyan-500"
                >
                  {airportOptions.map((a) => (
                    <option key={a.icao} value={a.icao}>
                      {a.icao} — {a.city} (RWY {a.runway}, {a.runwayLengthM}m, {a.elevationFt} ft)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">ARRIVAL AIRPORT</label>
                <div className="flex gap-2">
                  <select
                    value={arr.icao}
                    onChange={(e) => {
                      cockpitAudio.playButtonBeep(state.soundEnabled);
                      const nextArr = airportOptions.find((a) => a.icao === e.target.value) || AIRPORTS[1];
                      const nextDep = nextArr.icao === dep.icao ? AIRPORTS.find((a) => a.icao !== nextArr.icao)! : dep;
                      onSelectAirportPair(nextDep, nextArr);
                    }}
                    className="flex-1 bg-[#090d12] border border-[#374151] rounded px-3 py-2 text-emerald-300 focus:outline-none focus:border-emerald-500"
                  >
                    {airportOptions.map((a) => (
                      <option key={a.icao} value={a.icao}>
                        {a.icao} — {a.city} (RWY {a.runway}, {a.runwayLengthM}m, {a.elevationFt} ft)
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={handleBushStrip}
                    className="px-3 py-2 rounded bg-[#181d24] border border-emerald-500/40 text-emerald-300 text-[11px] font-bold hover:bg-slate-800 cursor-pointer flex items-center gap-1"
                    title="Generate random African bush strip"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    <span>BUSH</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#222831] text-center tabular-nums">
              <div className="bg-[#181d24] p-2 rounded border border-[#2a323d]">
                <div className="text-[9px] text-slate-400">DISTANCE</div>
                <div className="text-sm font-bold text-cyan-300">{distNm} NM</div>
              </div>
              <div className="bg-[#181d24] p-2 rounded border border-[#2a323d]">
                <div className="text-[9px] text-slate-400">EST. TIME</div>
                <div className="text-sm font-bold text-white">
                  {estHours > 0 ? `${estHours}h ${estRemMin}m` : `${estRemMin}m`}
                </div>
              </div>
              <div className="bg-[#181d24] p-2 rounded border border-[#2a323d]">
                <div className="text-[9px] text-slate-400">COURSE</div>
                <div className="text-sm font-bold text-amber-300">{String(courseDeg).padStart(3, '0')}°</div>
              </div>
            </div>
          </div>

          {/* Cruise Altitude & Fuel Load */}
          <div className="bg-[#12161b] border border-[#2a323d] rounded-xl p-4 space-y-3 shadow-lg">
            <div className="text-xs font-bold text-amber-400 border-b border-[#222831] pb-2">
              2. CRUISE ALTITUDE &amp; FUEL LOAD
            </div>
            <div className="space-y-2">
              <label className="text-[10px] text-slate-400 block">PLANNED CRUISE ALTITUDE</label>
              <div className="grid grid-cols-5 gap-1.5">
                {CRUISE_OPTIONS.map((alt) => (
                  <button
                    key={alt}
                    onClick={() => {
                      cockpitAudio.playButtonBeep(state.soundEnabled);
                      onUpdateState({ cruiseAltitudeFt: alt, targetAltitude: alt });
                    }}
                    className={`py-2 rounded text-[11px] font-bold border cursor-pointer transition-all ${
                      state.cruiseAltitudeFt === alt
                        ? 'bg-cyan-600 text-white border-cyan-400'
                        : 'bg-[#181d24] text-slate-300 border-[#2a323d] hover:border-cyan-500/40'
                    }`}
                  >
                    {(alt / 1000).toFixed(0)}k
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 space-y-2">
              <div className="flex justify-between items-center text-[11px]">
                <span className="text-amber-300 flex items-center gap-1.5 font-bold">
                  <Fuel className="w-3.5 h-3.5" /> FUEL LOAD
                </span>
                <span className="text-slate-400 tabular-nums">
                  Required: <span className="text-white font-bold">{recFuelKg.toLocaleString()} kg</span>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={500}
                  max={19000}
                  step={100}
                  value={fuelSlider}
                  onChange={(e) => setFuelSlider(Number(e.target.value))}
                  className="flex-1 accent-amber-500 cursor-pointer"
                />
                <span className={`text-xs font-bold w-20 text-right tabular-nums ${fuelSlider < recFuelKg * 0.75 ? 'text-rose-400' : 'text-amber-300'}`}>
                  {fuelSlider.toLocaleString()} kg
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className={`text-[10px] ${state.fuelLoaded ? 'text-emerald-400 font-bold' : 'text-amber-400'}`}>
                  {state.fuelLoaded ? `LOADED: ${Math.round(state.fuelKg).toLocaleString()} KG` : 'Tap LOAD FUEL to confirm fuel truck'}
                </span>
                <button
                  onClick={() => onLoadFuelTruck(fuelSlider)}
                  className="px-4 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer"
                >
                  LOAD FUEL
                </button>
              </div>
            </div>

            <div className="pt-2 border-t border-[#222831] flex items-center justify-between text-[11px]">
              <span className="text-slate-300 flex items-center gap-1.5">
                <Navigation className="w-3.5 h-3.5 text-emerald-400" />
                AUTO-FOLLOW TRIP PLAN
              </span>
              <button
                onClick={() => {
                  cockpitAudio.playButtonBeep(state.soundEnabled);
                  onUpdateState({ followTripPlan: !state.followTripPlan });
                }}
                className={`px-3 py-1 rounded text-[11px] font-bold cursor-pointer ${
                  state.followTripPlan ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'
                }`}
              >
                {state.followTripPlan ? 'ARMED (ON)' : 'OFF'}
              </button>
            </div>
          </div>
        </div>

        {/* Live Open-Meteo ATIS / METAR Summary Strip */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[
            { role: 'DEPARTURE ATIS', ap: dep, wx: state.depWeather },
            { role: 'ARRIVAL ATIS', ap: arr, wx: state.arrWeather },
          ].map(({ role, ap, wx }) => {
            const wc = computeWindComponents(wx, ap);
            return (
              <div key={role} className="bg-[#12161b] border border-[#2a323d] rounded-xl p-4 space-y-2.5 shadow-lg">
                <div className="flex justify-between items-center border-b border-[#222831] pb-2">
                  <div className="flex items-center gap-2">
                    <Wind className="w-4 h-4 text-cyan-400" />
                    <span className="text-xs font-bold text-cyan-400">
                      {role} — {ap.icao} ({ap.city})
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    {wx.isDay ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-indigo-300" />}
                    <span className={wx.source === 'LIVE' ? 'text-emerald-400 font-bold' : 'text-slate-400'}>
                      {wx.source === 'LIVE' ? 'OPEN-METEO LIVE' : 'OFFLINE WX'}
                    </span>
                  </div>
                </div>

                {/* Readable METAR String */}
                <div className="bg-[#090d12] border border-[#1f2937] rounded px-3 py-2 text-xs text-emerald-300 font-bold tracking-wide overflow-x-auto whitespace-nowrap">
                  {formatMetarCode(ap.icao, wx)}
                </div>

                <div className="grid grid-cols-4 gap-2 text-center text-[10px] tabular-nums">
                  <div className="bg-[#181d24] p-2 rounded border border-[#2a323d]">
                    <div className="text-slate-400">WIND</div>
                    <div className="font-bold text-white">{String(wx.windDirDeg).padStart(3, '0')}°/{wx.windSpeedKt}kt</div>
                    <div className="text-amber-300">G{wx.windGustsKt}kt</div>
                  </div>
                  <div className="bg-[#181d24] p-2 rounded border border-[#2a323d]">
                    <div className="text-slate-400">QNH</div>
                    <div className="font-bold text-cyan-300">{wx.pressureMslHpa}</div>
                    <div className="text-slate-500">hPa</div>
                  </div>
                  <div className="bg-[#181d24] p-2 rounded border border-[#2a323d]">
                    <div className="text-slate-400">CEIL / VIS</div>
                    <div className="font-bold text-white">{Math.round(wx.ceilingFt / 100) * 100} ft</div>
                    <div className="text-slate-400">{Math.round(wx.visibilityM / 1000)} km</div>
                  </div>
                  <div className="bg-[#181d24] p-2 rounded border border-[#2a323d]">
                    <div className="text-slate-400">RUNWAY</div>
                    <div className={`font-bold ${wc.recommendReciprocal ? 'text-amber-400' : 'text-emerald-400'}`}>
                      {wc.activeRunway}
                    </div>
                    <div className="text-slate-400">
                      XW {Math.abs(wc.crosswindKt)}kt
                    </div>
                  </div>
                </div>

                {wx.rainMm > 0 && (
                  <div className="flex items-center gap-1.5 text-[10px] text-cyan-300">
                    <CloudRain className="w-3.5 h-3.5" />
                    <span>Precipitation: {wx.rainMm} mm/h ({wx.condition})</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
