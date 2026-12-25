import React, { useState, useEffect } from 'react';
import { FlightState } from '../types';
import { MapPin, FastForward, Eye, ArrowDownLeft, Shuffle, Fuel } from 'lucide-react';
import { cockpitAudio } from '../utils/audio';
import {
  AIRPORTS,
  AirportInfo,
  calculateBearingDeg,
  calculateDistanceNm,
  calculateRecommendedFuelKg,
  generateRandomAfricanAirport,
} from '../utils/airports';
import { PfdCanvas } from './PfdCanvas';
import { NdCanvas } from './NdCanvas';
import { WindshieldCanvas } from './WindshieldCanvas';

interface PfdNdProps {
  state: FlightState;
  landingLightsOn?: boolean;
  onUpdateState: (updates: Partial<FlightState>) => void;
  onSelectAirportPair: (dep: AirportInfo, arr: AirportInfo, fuelOverrideKg?: number) => void;
  onLoadFuelTruck: (fuelKg: number) => void;
  onQuickApproachSkip: (runwayHeading: number, runwayLabel: string) => void;
}

export const PfdNd: React.FC<PfdNdProps> = ({
  state,
  landingLightsOn = false,
  onUpdateState,
  onSelectAirportPair,
  onLoadFuelTruck,
  onQuickApproachSkip,
}) => {
  const depAirport = state.departureAirport;
  const arrAirport = state.arrivalAirport;
  const activeElevFt = state.distanceNm <= 25 ? state.arrElevationFt : state.depElevationFt;
  const aglFt = Math.max(0, state.altitude - activeElevFt);
  const routeDist = calculateDistanceNm(depAirport, arrAirport);
  const routeCourse = calculateBearingDeg(depAirport, arrAirport);
  const recommendedFuel = calculateRecommendedFuelKg(routeDist);

  const [fuelSlider, setFuelSlider] = useState<number>(state.requestedFuelKg || recommendedFuel);
  useEffect(() => {
    setFuelSlider(state.requestedFuelKg || recommendedFuel);
  }, [state.requestedFuelKg, recommendedFuel]);

  // Include any procedurally generated bush airports in dropdown lists
  const airportOptions: AirportInfo[] = [...AIRPORTS];
  if (!airportOptions.some((a) => a.icao === depAirport.icao)) airportOptions.push(depAirport);
  if (!airportOptions.some((a) => a.icao === arrAirport.icao)) airportOptions.push(arrAirport);

  const handleGenerateBushDestination = () => {
    cockpitAudio.playButtonBeep(state.soundEnabled);
    const bush = generateRandomAfricanAirport(Date.now());
    const dist = calculateDistanceNm(depAirport, bush);
    onSelectAirportPair(depAirport, bush, calculateRecommendedFuelKg(dist));
  };

  const handleQuickApproachSkip = () => {
    cockpitAudio.playButtonBeep(state.soundEnabled);
    onQuickApproachSkip(arrAirport.runwayHeading, arrAirport.runway);
  };

  const toggleApMaster = () => {
    cockpitAudio.playButtonBeep(state.soundEnabled);
    const next = !state.ap1;
    onUpdateState({
      ap1: next,
      hdgApActive: next ? true : state.hdgApActive,
      altApActive: next ? true : state.altApActive,
      apModeLateral: next && state.apModeLateral === 'OFF' ? 'HDG' : next ? state.apModeLateral : 'OFF',
      apModeVertical: next && state.apModeVertical === 'OFF' ? 'ALT' : next ? state.apModeVertical : 'OFF',
    });
  };

  const toggleHdg = () => {
    cockpitAudio.playButtonBeep(state.soundEnabled);
    onUpdateState({
      ap1: true,
      hdgApActive: true,
      followTripPlan: false,
      apprArmed: false,
      locArmed: false,
      apModeLateral: 'HDG',
    });
  };

  const toggleSpd = () => {
    cockpitAudio.playButtonBeep(state.soundEnabled);
    const next = !state.spdApActive;
    onUpdateState({ spdApActive: next, athrActive: next });
  };

  const toggleAlt = () => {
    cockpitAudio.playButtonBeep(state.soundEnabled);
    onUpdateState({
      ap1: true,
      altApActive: true,
      vsApActive: false,
      followTripPlan: false,
      apprArmed: false,
      apModeVertical: 'ALT',
    });
  };

  const toggleVs = () => {
    cockpitAudio.playButtonBeep(state.soundEnabled);
    onUpdateState({
      ap1: true,
      vsApActive: true,
      altApActive: false,
      followTripPlan: false,
      apprArmed: false,
      apModeVertical: 'VS',
    });
  };

  const toggleIlsLand = () => {
    cockpitAudio.playButtonBeep(state.soundEnabled);
    const next = !state.apprArmed;
    onUpdateState({
      apprArmed: next,
      locArmed: next,
      ilsArmed: next,
      ap1: next ? true : state.ap1,
      followTripPlan: false,
      apModeLateral: next ? 'LOC' : 'HDG',
      apModeVertical: next ? 'GS' : 'ALT',
    });
  };

  const toggleFollowTripPlan = () => {
    cockpitAudio.playButtonBeep(state.soundEnabled);
    const next = !state.followTripPlan;
    onUpdateState({
      followTripPlan: next,
      ap1: next ? true : state.ap1,
      apprArmed: false,
      locArmed: false,
      apModeLateral: next ? 'NAV' : 'HDG',
      apModeVertical: next ? 'ALT' : 'ALT',
    });
  };

  const cycleNdZoom = () => {
    cockpitAudio.playButtonBeep(state.soundEnabled);
    const zooms = [10, 20, 40, 80];
    const nextIdx = (zooms.indexOf(state.ndZoom || 40) + 1) % zooms.length;
    onUpdateState({ ndZoom: zooms[nextIdx] });
  };

  const toggleWx = () => {
    cockpitAudio.playButtonBeep(state.soundEnabled);
    onUpdateState({ wxOverlay: !state.wxOverlay });
  };

  const showIls = state.ilsArmed || state.apprArmed || state.locArmed || state.distanceNm <= 25;
  const activeWx = state.distanceNm <= 25 ? state.arrWeather : state.depWeather;

  return (
    <div className="flex flex-col h-full bg-[#0d1117] overflow-y-auto p-3 space-y-2.5">
      {/* 10-Airport African Mission & Pre-Flight Fuel Request Panel */}
      <div className="bg-[#12161b] border border-[#2a323d] rounded-xl p-2.5 space-y-2 shadow-lg">
        <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-cyan-400 shrink-0" />
            <div className="flex flex-col">
              <span className="text-xs font-mono font-bold text-cyan-400">
                AFRICAN MISSION SETUP ({depAirport.icao} → {arrAirport.icao})
              </span>
              <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                {routeDist} NM · CRS {String(routeCourse).padStart(3, '0')}° · WPT {state.activeWaypoint} · DEP {depAirport.runwayLengthM}m · ARR {arrAirport.runwayLengthM}m
              </span>
              {(state.overspeedAlert || state.stallWarning || state.flapDamage) && (
                <div className="flex flex-wrap gap-1.5 mt-1 font-mono text-[10px] font-bold">
                  {state.stallWarning && (
                    <span className="px-2 py-0.5 rounded bg-rose-950 border border-rose-500 text-rose-200 animate-pulse">
                      STALL WARNING
                    </span>
                  )}
                  {state.overspeedAlert && (
                    <span className="px-2 py-0.5 rounded bg-rose-950 border border-rose-500 text-rose-200 animate-pulse">
                      {state.overspeedAlert} ({Math.round(state.structuralStress)}%)
                    </span>
                  )}
                  {state.flapDamage && (
                    <span className="px-2 py-0.5 rounded bg-amber-950 border border-amber-500 text-amber-200">
                      FLAP DAMAGE (DRAG + TRIM PULL)
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full xl:w-auto">
            <select
              value={depAirport.icao}
              onChange={(e) => {
                cockpitAudio.playButtonBeep(state.soundEnabled);
                const nextDep = airportOptions.find((a) => a.icao === e.target.value) || AIRPORTS[0];
                const nextArr = nextDep.icao === arrAirport.icao
                  ? AIRPORTS.find((a) => a.icao !== nextDep.icao)!
                  : arrAirport;
                onSelectAirportPair(nextDep, nextArr);
              }}
              className="bg-[#090d12] border border-[#374151] rounded px-2 py-1 text-xs font-mono text-cyan-300 focus:outline-none focus:border-cyan-500 max-w-[230px]"
            >
              {airportOptions.map((a) => (
                <option key={a.icao} value={a.icao}>
                  {a.icao} — {a.city} ({a.runway}, {a.runwayLengthM}m)
                </option>
              ))}
            </select>

            <span className="text-slate-500 text-xs font-mono">→</span>

            <select
              value={arrAirport.icao}
              onChange={(e) => {
                cockpitAudio.playButtonBeep(state.soundEnabled);
                const nextArr = airportOptions.find((a) => a.icao === e.target.value) || AIRPORTS[1];
                const nextDep = nextArr.icao === depAirport.icao
                  ? AIRPORTS.find((a) => a.icao !== nextArr.icao)!
                  : depAirport;
                onSelectAirportPair(nextDep, nextArr);
              }}
              className="bg-[#090d12] border border-[#374151] rounded px-2 py-1 text-xs font-mono text-emerald-300 focus:outline-none focus:border-emerald-500 max-w-[230px]"
            >
              {airportOptions.map((a) => (
                <option key={a.icao} value={a.icao}>
                  {a.icao} — {a.city} ({a.runway}, {a.runwayLengthM}m)
                </option>
              ))}
            </select>

            <button
              onClick={handleGenerateBushDestination}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-[#181d24] border border-emerald-500/40 hover:bg-slate-800 text-emerald-300 font-mono text-[11px] font-bold cursor-pointer whitespace-nowrap"
              title="Procedurally generate a fictional African bush strip destination"
            >
              <Shuffle className="w-3 h-3" />
              <span>BUSH STRIP</span>
            </button>

            <button
              onClick={handleQuickApproachSkip}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white font-mono text-[11px] font-bold transition-all whitespace-nowrap cursor-pointer"
              title="Jump straight to 15 NM out on final approach with AP + APPR engaged"
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>SKIP 15 NM</span>
            </button>
          </div>
        </div>

        {/* Fuel Truck Request Row */}
        <div className="pt-1.5 border-t border-[#222831] flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <div className="flex items-center gap-2 text-amber-400">
            <Fuel className="w-3.5 h-3.5 shrink-0" />
            <span className="text-[11px] font-bold">FUEL TRUCK REQUEST</span>
            <span className="text-[10px] text-slate-400 tabular-nums">
              (Rec: {recommendedFuel.toLocaleString()} kg for {routeDist} NM)
            </span>
          </div>

          <div className="flex items-center gap-2 flex-1 sm:flex-initial max-w-md w-full sm:w-auto">
            <input
              type="range"
              min={500}
              max={19000}
              step={100}
              value={fuelSlider}
              onChange={(e) => setFuelSlider(Number(e.target.value))}
              className="flex-1 sm:w-40 accent-amber-500 cursor-pointer"
            />
            <span className={`tabular-nums font-bold text-[11px] w-16 text-right ${
              fuelSlider < recommendedFuel * 0.7 ? 'text-rose-400' : 'text-amber-300'
            }`}>
              {fuelSlider.toLocaleString()} kg
            </span>
            <button
              onClick={() => onLoadFuelTruck(fuelSlider)}
              className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-500 text-white text-[10px] font-bold cursor-pointer whitespace-nowrap"
            >
              LOAD FUEL
            </button>
          </div>
        </div>
      </div>

      {/* Windshield View Mode Bar + Pushback Controls */}
      <div className="bg-[#12161b] border border-[#2a323d] rounded-xl px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 shadow-lg font-mono text-xs">
        <div className="flex items-center gap-2">
          <Eye className="w-4 h-4 text-cyan-400 shrink-0" />
          <div className="flex items-center bg-[#090d12] rounded-lg border border-[#2a323d] p-0.5">
            {([
              { id: 'SPLIT', label: 'SPLIT VIEW' },
              { id: 'WINDOW', label: 'FULL WINDOW' },
              { id: 'INSTRUMENTS', label: 'INSTRUMENTS' },
            ] as const).map((m) => (
              <button
                key={m.id}
                onClick={() => {
                  cockpitAudio.playButtonBeep(state.soundEnabled);
                  onUpdateState({ viewMode: m.id });
                }}
                className={`px-2.5 py-1 rounded text-[10px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  state.viewMode === m.id ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {state.distanceNm > 20 && aglFt < 25 && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                cockpitAudio.playSwitchClick(!state.pushbackActive, state.soundEnabled);
                onUpdateState({ pushbackActive: !state.pushbackActive, parkingBrake: false });
              }}
              className={`flex items-center gap-1 px-2.5 py-1 rounded text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                state.pushbackActive
                  ? 'bg-amber-600 text-white'
                  : 'bg-[#181d24] border border-[#2a323d] text-amber-300 hover:bg-slate-800'
              }`}
            >
              <ArrowDownLeft className="w-3.5 h-3.5" />
              <span>{state.pushbackActive ? 'STOP PUSHBACK' : 'PUSHBACK'}</span>
            </button>
            <button
              onClick={() => {
                cockpitAudio.playButtonBeep(state.soundEnabled);
                onUpdateState({ depLocalX: 0, depLocalZ: -8, heading: depAirport.runwayHeading, pushbackActive: false });
              }}
              className="px-2.5 py-1 rounded text-[10px] font-bold bg-[#181d24] border border-[#2a323d] text-emerald-300 hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              LINE UP RWY {depAirport.runway}
            </button>
          </div>
        )}
      </div>

      {/* Live 3D-Perspective Outside Cockpit Windshield View */}
      {state.viewMode !== 'INSTRUMENTS' && (
        <div
          className={`w-full shrink-0 transition-all ${
            state.viewMode === 'WINDOW'
              ? 'h-[410px] sm:h-[490px] lg:h-[530px]'
              : 'h-[205px] sm:h-[235px]'
          }`}
        >
          <WindshieldCanvas
            pitch={state.pitch}
            roll={state.roll}
            heading={state.heading}
            speed={state.speed}
            altitude={state.altitude}
            aglFt={aglFt}
            distanceNm={state.distanceNm}
            crossTrackNm={state.crossTrackNm}
            depLocalX={state.depLocalX}
            depLocalZ={state.depLocalZ}
            depAirport={depAirport}
            arrAirport={arrAirport}
            isFullWindow={state.viewMode === 'WINDOW'}
            pushbackActive={state.pushbackActive}
            wxOverlay={state.wxOverlay}
            landingLightsOn={landingLightsOn}
            verticalSpeed={state.verticalSpeed}
            weather={activeWx}
            aiTraffic={state.aiTraffic}
          />
        </div>
      )}

      {/* Live TCAS / Runway Conflict Banner */}
      {(state.tcasAlert || state.runwayConflictMsg) && (
        <div className="px-3 py-1.5 rounded-lg bg-rose-950/90 border border-rose-500 font-mono text-xs font-bold text-rose-200 flex items-center justify-between gap-2 animate-pulse">
          <span>{state.tcasAlert || state.runwayConflictMsg}</span>
        </div>
      )}

      {/* Simplified Direct-Input Autopilot Bar (No Aviation Jargon) */}
      <div className="bg-[#12161b] border border-[#2a323d] rounded-xl px-3 py-2 flex flex-wrap items-center justify-between shadow-lg font-mono text-xs gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* HDG */}
          <div className="flex items-center gap-1 bg-[#181d24] px-2 py-1 rounded border border-[#2a323d]">
            <button onClick={toggleHdg} className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${state.ap1 && state.apModeLateral === 'HDG' ? 'bg-emerald-600 text-white' : 'text-slate-300'}`}>HDG</button>
            <button onClick={() => onUpdateState({ targetHeading: (Math.round(state.targetHeading) - 5 + 360) % 360, followTripPlan: false, ap1: true, apModeLateral: 'HDG' })} className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded cursor-pointer">-</button>
            <input
              type="number" min={0} max={359} step={1} value={Math.round(state.targetHeading) % 360}
              onChange={(e) => onUpdateState({ targetHeading: ((Number(e.target.value) % 360) + 360) % 360, followTripPlan: false, apModeLateral: 'HDG' })}
              className="w-12 bg-[#090d12] text-cyan-300 text-center rounded border border-[#374151] text-[11px] py-0.5 tabular-nums"
            />
            <button onClick={() => onUpdateState({ targetHeading: (Math.round(state.targetHeading) + 5) % 360, followTripPlan: false, ap1: true, apModeLateral: 'HDG' })} className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded cursor-pointer">+</button>
          </div>

          {/* SPD */}
          <div className="flex items-center gap-1 bg-[#181d24] px-2 py-1 rounded border border-[#2a323d]">
            <button onClick={toggleSpd} className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${state.spdApActive ? 'bg-emerald-600 text-white' : 'text-slate-300'}`}>SPD</button>
            <button onClick={() => onUpdateState({ targetSpeed: Math.max(130, Math.round(state.targetSpeed) - 10) })} className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded cursor-pointer">-</button>
            <input
              type="number" min={130} max={340} step={5} value={Math.round(state.targetSpeed)}
              onChange={(e) => onUpdateState({ targetSpeed: Math.max(130, Math.min(340, Number(e.target.value) || 250)) })}
              className="w-12 bg-[#090d12] text-cyan-300 text-center rounded border border-[#374151] text-[11px] py-0.5 tabular-nums"
            />
            <button onClick={() => onUpdateState({ targetSpeed: Math.min(340, Math.round(state.targetSpeed) + 10) })} className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-cyan-300 rounded cursor-pointer">+</button>
          </div>

          {/* ALT */}
          <div className="flex items-center gap-1 bg-[#181d24] px-2 py-1 rounded border border-[#2a323d]">
            <button onClick={toggleAlt} className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${state.ap1 && state.apModeVertical === 'ALT' ? 'bg-emerald-600 text-white' : 'text-slate-300'}`}>ALT</button>
            <button onClick={() => onUpdateState({ targetAltitude: Math.max(0, Math.round(state.targetAltitude) - 1000), followTripPlan: false, ap1: true, apModeVertical: 'ALT' })} className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded cursor-pointer">-</button>
            <input
              type="number" min={0} max={39000} step={500} value={Math.round(state.targetAltitude)}
              onChange={(e) => onUpdateState({ targetAltitude: Math.max(0, Math.min(39000, Number(e.target.value) || 0)), followTripPlan: false, apModeVertical: 'ALT' })}
              className="w-16 bg-[#090d12] text-amber-300 text-center rounded border border-[#374151] text-[11px] py-0.5 tabular-nums"
            />
            <button onClick={() => onUpdateState({ targetAltitude: Math.min(39000, Math.round(state.targetAltitude) + 1000), followTripPlan: false, ap1: true, apModeVertical: 'ALT' })} className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded cursor-pointer">+</button>
          </div>

          {/* V/S */}
          <div className="flex items-center gap-1 bg-[#181d24] px-2 py-1 rounded border border-[#2a323d]">
            <button onClick={toggleVs} className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${state.ap1 && state.apModeVertical === 'VS' ? 'bg-emerald-600 text-white' : 'text-slate-300'}`}>V/S</button>
            <button onClick={() => onUpdateState({ targetVs: Math.max(-4000, Math.round(state.targetVs) - 500), ap1: true, apModeVertical: 'VS' })} className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-emerald-300 rounded cursor-pointer">-</button>
            <input
              type="number" min={-4000} max={4000} step={100} value={Math.round(state.targetVs)}
              onChange={(e) => onUpdateState({ targetVs: Math.max(-4000, Math.min(4000, Number(e.target.value) || 0)), apModeVertical: 'VS' })}
              className="w-14 bg-[#090d12] text-emerald-300 text-center rounded border border-[#374151] text-[11px] py-0.5 tabular-nums"
            />
            <button onClick={() => onUpdateState({ targetVs: Math.min(4000, Math.round(state.targetVs) + 500), ap1: true, apModeVertical: 'VS' })} className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-emerald-300 rounded cursor-pointer">+</button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={toggleFollowTripPlan}
            className={`px-2.5 py-1 rounded text-[10px] font-bold cursor-pointer border ${
              state.followTripPlan
                ? 'bg-cyan-600 text-white border-cyan-400'
                : 'bg-slate-800 text-slate-300 border-[#2a323d]'
            }`}
          >
            FOLLOW TRIP PLAN: {state.followTripPlan ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={toggleIlsLand}
            className={`px-2.5 py-1 rounded text-[10px] font-bold cursor-pointer border ${
              state.apprArmed
                ? 'bg-emerald-600 text-white border-emerald-400'
                : 'bg-slate-800 text-slate-300 border-[#2a323d]'
            }`}
          >
            ILS LAND
          </button>
          <button
            onClick={toggleApMaster}
            className={`px-2.5 py-1 rounded text-[10px] font-bold cursor-pointer border ${
              state.ap1
                ? 'bg-emerald-600 text-white border-emerald-400'
                : 'bg-slate-800 text-slate-300 border-[#2a323d]'
            }`}
          >
            AP MASTER: {state.ap1 ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={() => {
              cockpitAudio.playSwitchClick(state.pilotFlying !== 'COPILOT', state.soundEnabled);
              const nextPf = state.pilotFlying === 'COPILOT' ? 'YOU' : 'COPILOT';
              onUpdateState({
                pilotFlying: nextPf,
                copilotAction: nextPf === 'COPILOT' ? 'Taking flight controls — stabilizing trajectory' : null,
              });
            }}
            className={`px-2.5 py-1 rounded text-[10px] font-bold cursor-pointer border ${
              state.pilotFlying === 'COPILOT'
                ? 'bg-cyan-600 text-white border-cyan-400'
                : 'bg-[#181d24] text-cyan-300 border-[#374151] hover:bg-slate-800'
            }`}
          >
            FLYING: {state.pilotFlying === 'COPILOT' ? 'CO-PILOT' : 'YOU'}
          </button>
        </div>
      </div>

      {/* PFD & ND Live Canvas Grid */}
      {state.viewMode !== 'WINDOW' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 flex-1 min-h-[320px]">
          <div className="bg-[#12161b] border border-[#2a323d] rounded-xl p-3 flex flex-col justify-between shadow-lg overflow-hidden min-h-[320px]">
            <div className="flex justify-between items-center border-b border-[#222831] pb-1.5 mb-2">
              <span className="text-xs font-mono font-bold text-cyan-400 tracking-wider">PFD</span>
              <span className="text-[10px] font-mono text-emerald-400 tabular-nums">
                P:{state.pitch.toFixed(1)}° · R:{state.roll.toFixed(1)}° · RA:{Math.round(aglFt)} ft
              </span>
            </div>

            <div className="flex-1 min-h-[230px]">
              <PfdCanvas
                pitch={state.pitch}
                roll={state.roll}
                speed={state.speed}
                altitude={state.altitude}
                verticalSpeed={state.verticalSpeed}
                heading={state.heading}
                localizerDeviation={state.localizerDeviation}
                glideslopeDeviation={state.glideslopeDeviation}
                targetAltitude={state.targetAltitude}
                targetSpeed={state.apprArmed && state.distanceNm <= 20 ? (state.flaps >= 3 ? 142 : 165) : state.targetSpeed}
                targetHeading={state.apModeLateral === 'NAV' ? arrAirport.runwayHeading : state.targetHeading}
                aglFt={aglFt}
                runwayHeading={arrAirport.runwayHeading}
                showIls={showIls}
                fdActive={state.fdActive}
                flaps={state.flaps}
                athrActive={state.athrActive}
                qnhHpa={activeWx.pressureMslHpa}
              />
            </div>

            <div className="grid grid-cols-4 gap-1 bg-[#090d12] p-1.5 rounded border border-[#1f2937] text-[10px] font-mono text-center mt-2">
              <button onClick={toggleSpd} className={`font-bold rounded py-1 cursor-pointer ${state.spdApActive ? 'bg-emerald-600 text-white' : 'text-amber-400'}`}>{state.spdApActive ? 'AUTO SPD' : 'MANUAL SPD'}</button>
              <button onClick={toggleFollowTripPlan} className={`font-bold rounded py-1 cursor-pointer ${state.followTripPlan ? 'bg-cyan-600 text-white' : 'text-slate-400'}`}>{state.followTripPlan ? 'TRIP PLAN' : 'HEADING'}</button>
              <button onClick={toggleIlsLand} className={`font-bold rounded py-1 cursor-pointer ${state.apprArmed ? 'bg-emerald-600 text-white' : 'text-cyan-400'}`}>{state.apprArmed ? 'ILS LAND' : 'ALT HOLD'}</button>
              <button onClick={toggleApMaster} className={`font-bold rounded py-1 cursor-pointer ${state.ap1 ? 'bg-emerald-600 text-white' : 'text-slate-400'}`}>{state.ap1 ? 'AP ON' : 'MANUAL'}</button>
            </div>
          </div>

          <div className="bg-[#12161b] border border-[#2a323d] rounded-xl p-3 flex flex-col justify-between shadow-lg overflow-hidden min-h-[320px]">
            <div className="flex justify-between items-center border-b border-[#222831] pb-1.5 mb-2">
              <span className="text-xs font-mono font-bold text-cyan-400 tracking-wider">ND ({state.ndZoom || 40} NM) · QNH {activeWx.pressureMslHpa}</span>
              <div className="flex gap-1.5">
                <button onClick={cycleNdZoom} className="px-2 py-0.5 text-[10px] font-mono bg-[#181d24] text-cyan-300 rounded border border-[#2a323d] hover:bg-slate-700 cursor-pointer">ZOOM: {state.ndZoom}</button>
                <button onClick={toggleWx} className={`px-2 py-0.5 text-[10px] font-mono rounded border cursor-pointer ${state.wxOverlay ? 'bg-emerald-600 text-white border-emerald-400' : 'bg-[#181d24] text-slate-400 border-[#2a323d]'}`}>WX</button>
              </div>
            </div>

            <div className="flex-1 min-h-[230px]">
              <NdCanvas
                heading={state.heading}
                speed={state.speed}
                distanceNm={state.distanceNm}
                ndZoom={state.ndZoom || 40}
                destCode={arrAirport.icao}
                runwayLabel={arrAirport.runway}
                runwayHeading={arrAirport.runwayHeading}
                crossTrackNm={state.crossTrackNm}
                wxOverlay={state.wxOverlay}
                showIls={showIls}
                onCycleZoom={cycleNdZoom}
                aiTraffic={state.aiTraffic}
                playerAltitudeFt={state.altitude}
              />
            </div>

            <div className="bg-[#090d12] p-1.5 rounded border border-[#1f2937] flex justify-between text-xs font-mono text-slate-300 mt-2 tabular-nums">
              <div>HDG <span className="text-cyan-400 font-bold">{String(Math.round(state.heading) % 360).padStart(3, '0')}°</span></div>
              <div>DIST <span className="text-emerald-400 font-bold">{Math.max(0, state.distanceNm).toFixed(1)} NM</span></div>
              <div>ILS <span className={showIls ? 'text-emerald-400 font-bold' : 'text-slate-500'}>{showIls ? `L:${state.localizerDeviation.toFixed(2)} G:${state.glideslopeDeviation.toFixed(2)}` : 'STBY'}</span></div>
            </div>
          </div>
        </div>
      )}

      {/* Landing Status Banner */}
      {state.landingStatus !== 'IN_FLIGHT' && (
        <div
          className={`px-4 py-2 rounded-lg border font-mono text-xs font-bold flex items-center justify-between ${
            state.landingStatus === 'TOUCHDOWN_SUCCESS'
              ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300'
              : 'bg-rose-950/60 border-rose-500 text-rose-300'
          }`}
        >
          <span>
            {state.landingStatus === 'TOUCHDOWN_SUCCESS' && `TOUCHDOWN CONFIRMED (${Math.round(state.touchdownVsFpm || 0)} FPM) — AUTOBRAKE ${state.autobrake}`}
            {state.landingStatus === 'HARD_LANDING' && `HARD LANDING DETECTED (${Math.round(state.touchdownVsFpm || 0)} FPM — LIMIT -500 FPM)`}
            {state.landingStatus === 'GEAR_UP_LANDING' && 'MASTER WARNING: GEAR UP LANDING DETECTED'}
          </span>
          <button onClick={() => onUpdateState({ landingStatus: 'IN_FLIGHT' })} className="px-2 py-0.5 bg-black/30 rounded text-[10px] hover:bg-black/50 cursor-pointer">DISMISS</button>
        </div>
      )}

      {/* Quick Flight Control Dock with AUTOBRAKE & AUTO-TRIM */}
      <div className="bg-[#12161b] border border-[#2a323d] rounded-xl p-2.5 shadow-lg font-mono text-xs space-y-2">
        <div className="flex justify-between items-center border-b border-[#222831] pb-1">
          <span className="font-bold text-cyan-400">QUICK FLIGHT CONTROL DOCK</span>
          <span className="text-[10px] text-slate-400">
            MODE: {state.ap1 ? `AUTOPILOT (${state.apModeLateral}/${state.apModeVertical})` : 'MANUAL FLIGHT'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-2.5">
          {/* 3-Part Thrust Levers */}
          <div className="bg-[#181d24] p-2 rounded border border-[#2a323d] space-y-1.5">
            <div className="flex justify-between items-center">
              <span className="text-[10px] text-slate-400 font-bold">THRUST (M / 1 / 2)</span>
              <div className="flex gap-1">
                {[{ label: 'ID', v: 0 }, { label: 'CL', v: 75 }, { label: 'FLX', v: 85 }, { label: 'TO', v: 100 }].map((d) => (
                  <button
                    key={d.label}
                    onClick={() => {
                      cockpitAudio.playButtonBeep(state.soundEnabled);
                      onUpdateState({ throttleMaster: d.v, throttleEng1: d.v, throttleEng2: d.v, throttle: d.v, athrActive: false });
                    }}
                    className="px-1 py-0.5 bg-slate-800 hover:bg-slate-700 text-[9px] text-cyan-300 rounded cursor-pointer"
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1">
              <input
                type="range" min="0" max="100" value={state.throttleMaster}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onUpdateState({ throttleMaster: val, throttleEng1: val, throttleEng2: val, throttle: val, athrActive: false });
                }}
                className="w-full accent-cyan-500 cursor-pointer"
              />
              <input
                type="range" min="0" max="100" value={state.throttleEng1}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  const avg = (val + state.throttleEng2) / 2;
                  onUpdateState({ throttleEng1: val, throttleMaster: avg, throttle: avg, athrActive: false });
                }}
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <input
                type="range" min="0" max="100" value={state.throttleEng2}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  const avg = (state.throttleEng1 + val) / 2;
                  onUpdateState({ throttleEng2: val, throttleMaster: avg, throttle: avg, athrActive: false });
                }}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>
            <div className="flex justify-between text-[9px] text-slate-500 tabular-nums">
              <span>M:{Math.round(state.throttleMaster)}%</span>
              <span>1:{Math.round(state.throttleEng1)}%</span>
              <span>2:{Math.round(state.throttleEng2)}%</span>
            </div>
          </div>

          {/* Sidestick Pitch & Roll Yoke + Auto-Trim */}
          <div className="bg-[#181d24] p-2 rounded border border-[#2a323d] space-y-1.5">
            <div className="flex justify-between items-center gap-1">
              <span className="text-[10px] text-slate-400 font-bold">YOKE</span>
              <div className="flex gap-1">
                <button
                  onClick={() => onUpdateState({ autoTrim: !state.autoTrim })}
                  className={`text-[9px] px-1.5 py-0.5 rounded cursor-pointer font-bold ${
                    state.autoTrim ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'
                  }`}
                  title="Auto-center roll trim when flying manually"
                >
                  AUTO-TRIM
                </button>
                <button
                  onClick={() => onUpdateState({ pitch: 0, roll: 0, ap1: false })}
                  className="text-[9px] px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded cursor-pointer"
                >
                  LEVEL
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-0.5">
                <span className="text-[9px] text-slate-500 tabular-nums">PITCH {state.pitch.toFixed(1)}°</span>
                <input
                  type="range" min="-15" max="25" step="0.5" value={state.pitch}
                  onChange={(e) => onUpdateState({ pitch: Number(e.target.value), ap1: false })}
                  className="w-full accent-amber-500 cursor-pointer"
                />
              </div>
              <div className="space-y-0.5">
                <span className="text-[9px] text-slate-500 tabular-nums">ROLL {state.roll.toFixed(1)}°</span>
                <input
                  type="range" min="-45" max="45" step="1" value={state.roll}
                  onChange={(e) => onUpdateState({ roll: Number(e.target.value), ap1: false })}
                  className="w-full accent-cyan-500 cursor-pointer"
                />
              </div>
            </div>
          </div>

          {/* Flaps & Gear */}
          <div className="bg-[#181d24] p-2 rounded border border-[#2a323d] space-y-1.5">
            <span className="text-[10px] text-slate-400 font-bold">FLAPS &amp; GEAR</span>
            <div className="flex gap-1">
              {[0, 1, 2, 3, 4].map((f) => (
                <button
                  key={f}
                  onClick={() => {
                    cockpitAudio.playFlapClunk(state.soundEnabled);
                    onUpdateState({ flaps: f });
                  }}
                  className={`flex-1 py-1 text-[10px] font-bold rounded cursor-pointer ${state.flaps === f ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                >
                  {f === 0 ? 'UP' : f === 4 ? 'FULL' : f}
                </button>
              ))}
            </div>
            <button
              onClick={() => {
                cockpitAudio.playGearClunk(!state.gearDown, state.soundEnabled);
                onUpdateState({ gearDown: !state.gearDown });
              }}
              className={`w-full py-1 text-[10px] font-bold rounded cursor-pointer ${state.gearDown ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'}`}
            >
              GEAR: {state.gearDown ? 'DOWN' : 'UP'}
            </button>
          </div>

          {/* Speedbrake & AUTOBRAKE */}
          <div className="bg-[#181d24] p-2 rounded border border-[#2a323d] space-y-1.5">
            <span className="text-[10px] text-slate-400 font-bold">SPEEDBRAKE / AUTOBRAKE</span>
            <div className="grid grid-cols-4 gap-1">
              {(['RET', 'ARM', 'HALF', 'FULL'] as const).map((sb) => (
                <button
                  key={sb}
                  onClick={() => {
                    cockpitAudio.playSwitchClick(sb !== 'RET', state.soundEnabled);
                    onUpdateState({ speedbrake: sb, speedbrakesArmed: sb !== 'RET' });
                  }}
                  className={`py-1 text-[9px] font-bold rounded cursor-pointer ${state.speedbrake === sb ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                >
                  {sb}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-4 gap-1">
              {(['OFF', 'LOW', 'MED', 'MAX'] as const).map((ab) => (
                <button
                  key={ab}
                  onClick={() => {
                    cockpitAudio.playButtonBeep(state.soundEnabled);
                    onUpdateState({ autobrake: ab });
                  }}
                  className={`py-1 text-[9px] font-bold rounded cursor-pointer ${state.autobrake === ab ? 'bg-cyan-600 text-white' : 'bg-slate-800 text-slate-400'}`}
                >
                  {ab === 'OFF' ? 'AB OFF' : ab}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
