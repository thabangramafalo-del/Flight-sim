import React, { useEffect, useState } from 'react';
import { FlightState } from '../types';
import { cockpitAudio } from '../utils/audio';
import {
  BatteryCharging,
  CheckCircle2,
  ExternalLink,
  Mic,
  MonitorSmartphone,
  ShieldCheck,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';

interface AndroidSetupModalProps {
  state: FlightState;
  onClose: () => void;
}

interface NativeSettingsBridge {
  openAppInfo?: () => void;
  openBatteryOptimization?: () => void;
}

function getNativeBridge(): NativeSettingsBridge | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as { AndroidNativeSettings?: NativeSettingsBridge };
  return win.AndroidNativeSettings ?? null;
}

export const AndroidSetupModal: React.FC<AndroidSetupModalProps> = ({ state, onClose }) => {
  const [micStatus, setMicStatus] = useState<'granted' | 'denied' | 'prompt' | 'unknown'>('unknown');
  const [online, setOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const nativeBridge = getNativeBridge();
  const isCapacitorNative = Boolean(nativeBridge);

  useEffect(() => {
    const checkMic = async () => {
      if (typeof navigator === 'undefined' || !navigator.permissions?.query) return;
      try {
        const res = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        setMicStatus(res.state);
        res.onchange = () => setMicStatus(res.state);
      } catch {
        setMicStatus('prompt');
      }
    };
    checkMic();

    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleRequestMic = async () => {
    cockpitAudio.playButtonBeep(state.soundEnabled);
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatusMessage('Microphone API unavailable in this browser context.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((tr) => tr.stop());
      setMicStatus('granted');
      setStatusMessage('Microphone permission granted for Push-to-Talk ATC.');
    } catch {
      setMicStatus('denied');
      setStatusMessage('Microphone blocked — enable RECORD_AUDIO in Android App Info or browser site settings.');
    }
  };

  const handleOpenAppInfo = () => {
    cockpitAudio.playButtonBeep(state.soundEnabled);
    if (nativeBridge?.openAppInfo) {
      nativeBridge.openAppInfo();
    } else {
      setStatusMessage('Available inside the compiled Android APK (Settings → Apps → A320 Sim).');
    }
  };

  const handleOpenBatterySettings = () => {
    cockpitAudio.playButtonBeep(state.soundEnabled);
    if (nativeBridge?.openBatteryOptimization) {
      nativeBridge.openBatteryOptimization();
    } else {
      setStatusMessage('Inside the Android APK, this opens Battery Optimization so you can set Unrestricted.');
    }
  };

  const wxLive = state.depWeather.source === 'LIVE' || state.arrWeather.source === 'LIVE';

  return (
    <div className="fixed inset-0 z-[96] bg-black/75 flex items-center justify-center p-4">
      <div className="bg-[#12161b] border border-[#2a323d] rounded-xl max-w-xl w-full shadow-2xl overflow-hidden text-slate-100 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#222831] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <MonitorSmartphone className="w-5 h-5 text-cyan-400" />
            <div>
              <h2 className="text-sm font-mono font-bold tracking-wide">DEVICE PERMISSIONS &amp; ANDROID SETUP</h2>
              <p className="text-[10px] font-mono text-slate-400">
                {isCapacitorNative ? 'Capacitor Android Runtime Detected' : 'Web Preview · Ready for Capacitor APK build'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close setup"
            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto font-mono text-xs flex-1">
          {/* Microphone RECORD_AUDIO */}
          <div className="bg-[#090d12] border border-[#222831] rounded-lg p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Mic className={`w-4 h-4 mt-0.5 shrink-0 ${micStatus === 'granted' ? 'text-emerald-400' : 'text-amber-400'}`} />
              <div>
                <div className="font-bold text-slate-100">MICROPHONE (RECORD_AUDIO)</div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Required for Hold-to-Talk voice ATC radio clearances.
                </div>
                <div className={`text-[10px] font-bold mt-1 ${
                  micStatus === 'granted' ? 'text-emerald-400' : micStatus === 'denied' ? 'text-rose-400' : 'text-amber-300'
                }`}>
                  STATUS: {micStatus.toUpperCase()}
                </div>
              </div>
            </div>
            <button
              onClick={handleRequestMic}
              className={`px-3 py-1.5 rounded text-[10px] font-bold shrink-0 cursor-pointer ${
                micStatus === 'granted'
                  ? 'bg-emerald-700/60 text-emerald-100 border border-emerald-500/50'
                  : 'bg-cyan-600 hover:bg-cyan-500 text-white'
              }`}
            >
              {micStatus === 'granted' ? 'GRANTED' : 'REQUEST MIC'}
            </button>
          </div>

          {/* Network & Open-Meteo Weather */}
          <div className="bg-[#090d12] border border-[#222831] rounded-lg p-3.5 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {online ? (
                <Wifi className="w-4 h-4 mt-0.5 text-emerald-400 shrink-0" />
              ) : (
                <WifiOff className="w-4 h-4 mt-0.5 text-rose-400 shrink-0" />
              )}
              <div>
                <div className="font-bold text-slate-100">NETWORK &amp; OPEN-METEO WEATHER</div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  {online ? 'Connected — live winds, QNH, clouds & visibility enabled.' : 'Offline — using simulated biome fallback weather.'}
                </div>
              </div>
            </div>
            <span className={`px-2 py-1 rounded text-[10px] font-bold shrink-0 ${
              wxLive ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/50' : 'bg-amber-950 text-amber-300 border border-amber-500/50'
            }`}>
              {wxLive ? 'LIVE WX' : 'FALLBACK'}
            </span>
          </div>

          {/* Android App Info & Battery Optimization */}
          <div className="bg-[#090d12] border border-[#222831] rounded-lg p-3.5 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <BatteryCharging className="w-4 h-4 mt-0.5 text-amber-400 shrink-0" />
              <div>
                <div className="font-bold text-slate-100">ANDROID SYSTEM &amp; BATTERY EXEMPTION</div>
                <div className="text-[10px] text-slate-400 mt-0.5">
                  Exempt the simulator from background throttling so audio, WebGL, and flight physics stay uninterrupted during long flights.
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleOpenAppInfo}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#181d24] hover:bg-slate-800 border border-[#374151] text-cyan-300 text-[10px] font-bold cursor-pointer"
              >
                <ExternalLink className="w-3 h-3" />
                <span>OPEN APP INFO</span>
              </button>
              <button
                onClick={handleOpenBatterySettings}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#181d24] hover:bg-slate-800 border border-[#374151] text-amber-300 text-[10px] font-bold cursor-pointer"
              >
                <BatteryCharging className="w-3 h-3" />
                <span>BATTERY OPTIMIZATION</span>
              </button>
            </div>
          </div>

          {/* Game Mode & Display Configuration Summary */}
          <div className="bg-[#090d12] border border-[#222831] rounded-lg p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-slate-200 mb-1">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>ANDROID GAME-MODE &amp; DISPLAY CONFIG</span>
            </div>
            {[
              'Landscape orientation lock (sensorLandscape)',
              'Immersive full-screen sticky mode (hidden system bars)',
              'FLAG_KEEP_SCREEN_ON enabled during active flights',
              'android:appCategory="game" + game_mode_config.xml',
              'GitHub Actions workflow builds app-debug.apk artifact',
            ].map((item) => (
              <div key={item} className="flex items-center gap-2 text-[10px] text-slate-300">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{item}</span>
              </div>
            ))}
          </div>

          {statusMessage && (
            <div className="px-3 py-2 rounded bg-cyan-950/50 border border-cyan-500/40 text-cyan-200 text-[11px]">
              {statusMessage}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 bg-[#0d1117] border-t border-[#222831] flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white font-mono text-xs font-bold cursor-pointer"
          >
            DONE
          </button>
        </div>
      </div>
    </div>
  );
};
