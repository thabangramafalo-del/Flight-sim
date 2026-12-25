import { AirportInfo } from './airports';

export interface AirportWeather {
  tempC: number;
  humidityPct: number;
  apparentTempC: number;
  isDay: boolean;
  precipitationMm: number;
  rainMm: number;
  weatherCode: number;
  cloudCoverPct: number;
  cloudLowPct: number;
  cloudMidPct: number;
  cloudHighPct: number;
  pressureMslHpa: number; // QNH
  surfacePressureHpa: number;
  windSpeedKt: number;
  windDirDeg: number;
  windGustsKt: number;
  windSpeed180mKt: number;
  windDir180mDeg: number;
  visibilityM: number;
  condition: string;
  ceilingFt: number;
  source: 'LIVE' | 'OFFLINE';
}

export interface WindComponents {
  headwindKt: number; // positive = headwind, negative = tailwind
  crosswindKt: number; // positive = from right, negative = from left
  recommendReciprocal: boolean;
  activeRunway: string;
}

function wmoToCondition(code?: number, cloudCoverPct = 20): string {
  if (typeof code !== 'number') {
    if (cloudCoverPct >= 80) return 'Overcast';
    if (cloudCoverPct >= 45) return 'Scattered Clouds';
    return 'Clear';
  }
  if (code === 0) return 'Clear';
  if (code <= 2) return 'Partly Cloudy';
  if (code === 3) return 'Overcast';
  if (code <= 48) return 'Mist / Haze';
  if (code <= 57) return 'Light Drizzle';
  if (code <= 65) return 'Rain';
  if (code <= 77) return 'Wintry Mix';
  if (code <= 82) return 'Rain Showers';
  if (code >= 95) return 'Thunderstorms';
  return 'Scattered Clouds';
}

function estimateCeilingFt(cloudLow: number, cloudMid: number, cloudHigh: number): number {
  if (cloudLow >= 50) return Math.round(1200 + (100 - cloudLow) * 35);
  if (cloudMid >= 50) return Math.round(6500 + (100 - cloudMid) * 80);
  if (cloudHigh >= 50) return 18000;
  return 25000;
}

function buildOfflineWeather(airport: AirportInfo): AirportWeather {
  const hash = airport.icao.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const biomeBaseTemp: Record<AirportInfo['biome'], number> = {
    highveld: 21,
    fynbos: 18,
    subtropical: 26,
    desert: 33,
    plateau: 17,
    savanna: 24,
    tropical: 29,
    mediterranean: 22,
    kalahari: 27,
    miombo: 23,
  };
  const tempC = biomeBaseTemp[airport.biome] + ((hash % 7) - 3);
  const windDirDeg = (airport.runwayHeading + ((hash * 17) % 140) - 55 + 360) % 360;
  const windSpeedKt = 5 + (hash % 14);
  const windGustsKt = windSpeedKt + (hash % 3 === 0 ? 6 : 2);
  const cloudCoverPct = (hash * 13) % 75;
  const cloudLowPct = Math.round(cloudCoverPct * 0.45);
  const cloudMidPct = Math.round(cloudCoverPct * 0.35);
  const cloudHighPct = Math.round(cloudCoverPct * 0.25);
  const visibilityM = cloudCoverPct > 60 ? 7500 : 10000;
  const pressureMslHpa = 1011 + (hash % 11);
  const hour = new Date().getUTCHours() + Math.round(airport.lon / 15);
  const localHour = ((hour % 24) + 24) % 24;
  const isDay = localHour >= 6 && localHour < 19;

  return {
    tempC,
    humidityPct: 48 + (hash % 30),
    apparentTempC: tempC + 1,
    isDay,
    precipitationMm: 0,
    rainMm: 0,
    weatherCode: cloudCoverPct > 60 ? 3 : cloudCoverPct > 25 ? 2 : 0,
    cloudCoverPct,
    cloudLowPct,
    cloudMidPct,
    cloudHighPct,
    pressureMslHpa,
    surfacePressureHpa: Math.max(760, Math.round(pressureMslHpa - airport.elevationFt * 0.035)),
    windSpeedKt,
    windDirDeg,
    windGustsKt,
    windSpeed180mKt: Math.round(windSpeedKt * 1.45),
    windDir180mDeg: (windDirDeg + 18) % 360,
    visibilityM,
    condition: wmoToCondition(undefined, cloudCoverPct),
    ceilingFt: estimateCeilingFt(cloudLowPct, cloudMidPct, cloudHighPct),
    source: 'OFFLINE',
  };
}

export async function fetchAirportWeather(airport: AirportInfo): Promise<AirportWeather> {
  const fallback = buildOfflineWeather(airport);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);

  try {
    const url =
      `https://api.open-meteo.com/v1/forecast` +
      `?latitude=${encodeURIComponent(airport.lat.toFixed(4))}` +
      `&longitude=${encodeURIComponent(airport.lon.toFixed(4))}` +
      `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,weather_code,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,pressure_msl,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m` +
      `&hourly=wind_speed_180m,wind_direction_180m,visibility` +
      `&wind_speed_unit=kn&forecast_days=1`;

    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return fallback;
    const data = await res.json();
    const cur = data?.current;
    if (!cur) return fallback;

    const hrIdx = Math.min(23, Math.max(0, new Date().getUTCHours()));
    const hourlyVis = data?.hourly?.visibility?.[hrIdx];
    const hourlyWs180 = data?.hourly?.wind_speed_180m?.[hrIdx];
    const hourlyWd180 = data?.hourly?.wind_direction_180m?.[hrIdx];

    const cloudCoverPct = typeof cur.cloud_cover === 'number' ? Math.round(cur.cloud_cover) : fallback.cloudCoverPct;
    const cloudLowPct = typeof cur.cloud_cover_low === 'number' ? Math.round(cur.cloud_cover_low) : fallback.cloudLowPct;
    const cloudMidPct = typeof cur.cloud_cover_mid === 'number' ? Math.round(cur.cloud_cover_mid) : fallback.cloudMidPct;
    const cloudHighPct = typeof cur.cloud_cover_high === 'number' ? Math.round(cur.cloud_cover_high) : fallback.cloudHighPct;
    const windSpeedKt = typeof cur.wind_speed_10m === 'number' ? Math.round(cur.wind_speed_10m) : fallback.windSpeedKt;
    const windGustsKt = typeof cur.wind_gusts_10m === 'number' ? Math.max(windSpeedKt, Math.round(cur.wind_gusts_10m)) : windSpeedKt;
    const weatherCode = typeof cur.weather_code === 'number' ? cur.weather_code : fallback.weatherCode;
    const pressureMslHpa = typeof cur.pressure_msl === 'number' ? Math.round(cur.pressure_msl) : fallback.pressureMslHpa;

    return {
      tempC: typeof cur.temperature_2m === 'number' ? Math.round(cur.temperature_2m) : fallback.tempC,
      humidityPct: typeof cur.relative_humidity_2m === 'number' ? Math.round(cur.relative_humidity_2m) : fallback.humidityPct,
      apparentTempC: typeof cur.apparent_temperature === 'number' ? Math.round(cur.apparent_temperature) : fallback.apparentTempC,
      isDay: typeof cur.is_day === 'number' ? cur.is_day === 1 : fallback.isDay,
      precipitationMm: typeof cur.precipitation === 'number' ? Number(cur.precipitation.toFixed(1)) : 0,
      rainMm: typeof cur.rain === 'number' ? Number(cur.rain.toFixed(1)) : 0,
      weatherCode,
      cloudCoverPct,
      cloudLowPct,
      cloudMidPct,
      cloudHighPct,
      pressureMslHpa,
      surfacePressureHpa: typeof cur.surface_pressure === 'number' ? Math.round(cur.surface_pressure) : fallback.surfacePressureHpa,
      windSpeedKt,
      windDirDeg: typeof cur.wind_direction_10m === 'number' ? Math.round(cur.wind_direction_10m) % 360 : fallback.windDirDeg,
      windGustsKt,
      windSpeed180mKt: typeof hourlyWs180 === 'number' ? Math.round(hourlyWs180) : Math.round(windSpeedKt * 1.4),
      windDir180mDeg: typeof hourlyWd180 === 'number' ? Math.round(hourlyWd180) % 360 : fallback.windDir180mDeg,
      visibilityM: typeof hourlyVis === 'number' ? Math.round(hourlyVis) : fallback.visibilityM,
      condition: wmoToCondition(weatherCode, cloudCoverPct),
      ceilingFt: estimateCeilingFt(cloudLowPct, cloudMidPct, cloudHighPct),
      source: 'LIVE',
    };
  } catch {
    return fallback;
  } finally {
    clearTimeout(timeout);
  }
}

export function computeWindComponents(
  weather: AirportWeather,
  airport: AirportInfo
): WindComponents {
  const diffRad = ((weather.windDirDeg - airport.runwayHeading) * Math.PI) / 180;
  const headwindKt = Math.round(weather.windSpeedKt * Math.cos(diffRad));
  const crosswindKt = Math.round(weather.windSpeedKt * Math.sin(diffRad));
  const recommendReciprocal = headwindKt < -6;
  return {
    headwindKt,
    crosswindKt,
    recommendReciprocal,
    activeRunway: recommendReciprocal ? airport.reciprocalRunway : airport.runway,
  };
}

export function formatMetarBrief(weather: AirportWeather): string {
  const dir = String(Math.round(weather.windDirDeg) % 360).padStart(3, '0');
  const gust = weather.windGustsKt > weather.windSpeedKt + 3 ? ` gusting ${weather.windGustsKt}` : '';
  const visKm = Math.min(10, Math.max(1, Math.round(weather.visibilityM / 1000)));
  return `wind ${dir} at ${weather.windSpeedKt}${gust} knots, QNH ${weather.pressureMslHpa}, ${weather.tempC}°C, visibility ${visKm} km, ceiling ${weather.ceilingFt} feet, ${weather.condition}`;
}

export function formatMetarCode(icao: string, weather: AirportWeather): string {
  const dir = String(Math.round(weather.windDirDeg) % 360).padStart(3, '0');
  const spd = String(weather.windSpeedKt).padStart(2, '0');
  const gust = weather.windGustsKt > weather.windSpeedKt + 3 ? `G${String(weather.windGustsKt).padStart(2, '0')}` : '';
  const vis = weather.visibilityM >= 9999 ? '9999' : String(Math.max(400, weather.visibilityM)).padStart(4, '0');
  const cloudTag =
    weather.cloudCoverPct >= 85 ? 'OVC' :
    weather.cloudCoverPct >= 55 ? 'BKN' :
    weather.cloudCoverPct >= 25 ? 'SCT' :
    weather.cloudCoverPct >= 10 ? 'FEW' : 'CAVOK';
  const cloudCode = cloudTag === 'CAVOK' ? 'CAVOK' : `${cloudTag}${String(Math.max(5, Math.round(weather.ceilingFt / 100))).padStart(3, '0')}`;
  const rainTag = weather.rainMm > 0.2 ? ' -RA' : '';
  return `${icao} ${dir}${spd}${gust}KT ${vis}${rainTag} ${cloudCode} ${weather.tempC}/${Math.max(-10, weather.tempC - Math.round((100 - weather.humidityPct) / 5))} Q${weather.pressureMslHpa}`;
}
