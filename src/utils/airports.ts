export type AfricanBiome =
  | 'highveld'
  | 'fynbos'
  | 'subtropical'
  | 'desert'
  | 'plateau'
  | 'savanna'
  | 'tropical'
  | 'mediterranean'
  | 'kalahari'
  | 'miombo';

export interface AirportInfo {
  icao: string;
  name: string;
  city: string;
  country: string;
  runway: string;
  reciprocalRunway: string;
  runwayHeading: number;
  runwayLengthM: number;
  elevationFt: number;
  lat: number;
  lon: number;
  biome: AfricanBiome;
  hasParallelRunway?: boolean;
  hasCoastline?: boolean;
  hasTableMountain?: boolean;
  isBushStrip?: boolean;
  description: string;
}

export const AIRPORTS: AirportInfo[] = [
  {
    icao: 'FAOR',
    name: 'O.R. Tambo International',
    city: 'Johannesburg',
    country: 'South Africa',
    runway: '03L',
    reciprocalRunway: '21R',
    runwayHeading: 31,
    runwayLengthM: 4418,
    elevationFt: 5558,
    lat: -26.1392,
    lon: 28.246,
    biome: 'highveld',
    hasParallelRunway: true,
    description: 'Highveld golden-green grass, parallel runways, red-earth outskirts',
  },
  {
    icao: 'FACT',
    name: 'Cape Town International',
    city: 'Cape Town',
    country: 'South Africa',
    runway: '01',
    reciprocalRunway: '19',
    runwayHeading: 10,
    runwayLengthM: 3201,
    elevationFt: 151,
    lat: -33.9648,
    lon: 18.6017,
    biome: 'fynbos',
    hasCoastline: true,
    hasTableMountain: true,
    description: 'Coastal fynbos scrub, flat-topped Table Mountain silhouette',
  },
  {
    icao: 'FALE',
    name: 'King Shaka International',
    city: 'Durban',
    country: 'South Africa',
    runway: '06',
    reciprocalRunway: '24',
    runwayHeading: 60,
    runwayLengthM: 3700,
    elevationFt: 295,
    lat: -29.6144,
    lon: 31.1197,
    biome: 'subtropical',
    hasCoastline: true,
    description: 'Lush subtropical green hills, Indian Ocean coastline nearby',
  },
  {
    icao: 'HECA',
    name: 'Cairo International',
    city: 'Cairo',
    country: 'Egypt',
    runway: '05C',
    reciprocalRunway: '23C',
    runwayHeading: 52,
    runwayLengthM: 4000,
    elevationFt: 382,
    lat: 30.1219,
    lon: 31.4056,
    biome: 'desert',
    hasParallelRunway: true,
    description: 'Arid golden sand desert, parallel runways, warm hazy sky',
  },
  {
    icao: 'HAAB',
    name: 'Bole International',
    city: 'Addis Ababa',
    country: 'Ethiopia',
    runway: '07R',
    reciprocalRunway: '25L',
    runwayHeading: 73,
    runwayLengthM: 3800,
    elevationFt: 7625,
    lat: 8.9779,
    lon: 38.7993,
    biome: 'plateau',
    description: 'High-altitude green-brown plateau, rolling mountain ridges',
  },
  {
    icao: 'HKJK',
    name: 'Jomo Kenyatta International',
    city: 'Nairobi',
    country: 'Kenya',
    runway: '06',
    reciprocalRunway: '24',
    runwayHeading: 60,
    runwayLengthM: 4117,
    elevationFt: 5330,
    lat: -1.3192,
    lon: 36.9278,
    biome: 'savanna',
    description: 'East African acacia savanna plains, distant hills',
  },
  {
    icao: 'DNMM',
    name: 'Murtala Muhammed International',
    city: 'Lagos',
    country: 'Nigeria',
    runway: '18R',
    reciprocalRunway: '36L',
    runwayHeading: 184,
    runwayLengthM: 3900,
    elevationFt: 135,
    lat: 6.5774,
    lon: 3.3212,
    biome: 'tropical',
    hasCoastline: true,
    description: 'Tropical humid greenery, red laterite soil, coastal haze',
  },
  {
    icao: 'GMMN',
    name: 'Mohammed V International',
    city: 'Casablanca',
    country: 'Morocco',
    runway: '17R',
    reciprocalRunway: '35L',
    runwayHeading: 173,
    runwayLengthM: 3720,
    elevationFt: 656,
    lat: 33.3675,
    lon: -7.5899,
    biome: 'mediterranean',
    description: 'Dry Mediterranean scrubland, ochre earth',
  },
  {
    icao: 'FYWH',
    name: 'Hosea Kutako International',
    city: 'Windhoek',
    country: 'Namibia',
    runway: '08',
    reciprocalRunway: '26',
    runwayHeading: 80,
    runwayLengthM: 4532,
    elevationFt: 5640,
    lat: -22.4799,
    lon: 17.4709,
    biome: 'kalahari',
    description: 'Semi-arid Kalahari thornveld, reddish sand, ultra-clear sky',
  },
  {
    icao: 'FLKK',
    name: 'Kenneth Kaunda International',
    city: 'Lusaka',
    country: 'Zambia',
    runway: '10',
    reciprocalRunway: '28',
    runwayHeading: 100,
    runwayLengthM: 3962,
    elevationFt: 3779,
    lat: -15.3308,
    lon: 28.4526,
    biome: 'miombo',
    description: 'Miombo woodland green-gold bushveld, flat plateau',
  },
];

// Backward-compatible alias
export const SA_AIRPORTS = AIRPORTS;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BUSH_NAMES = [
  { icao: 'FABS', name: 'Bushveld Strip', city: 'Limpopo', country: 'South Africa' },
  { icao: 'HKBM', name: 'Mara Bush', city: 'Maasai Mara', country: 'Kenya' },
  { icao: 'FBOK', name: 'Okavango Delta Strip', city: 'Maun', country: 'Botswana' },
  { icao: 'FYKB', name: 'Kalahari Dune Strip', city: 'Hardap', country: 'Namibia' },
  { icao: 'HTSG', name: 'Serengeti Plains Strip', city: 'Seronera', country: 'Tanzania' },
  { icao: 'FLMS', name: 'Luangwa Bush Strip', city: 'Mfuwe', country: 'Zambia' },
  { icao: 'FQGR', name: 'Gorongosa Airstrip', city: 'Sofala', country: 'Mozambique' },
  { icao: 'FAMS', name: 'Kruger Marula Strip', city: 'Mpumalanga', country: 'South Africa' },
];

const BUSH_BIOMES: AfricanBiome[] = ['savanna', 'highveld', 'kalahari', 'miombo', 'desert', 'subtropical', 'plateau'];

/** Procedurally generate a realistic fictional African regional/bush airport */
export function generateRandomAfricanAirport(seed: number): AirportInfo {
  const rng = mulberry32(seed);
  const template = BUSH_NAMES[Math.floor(rng() * BUSH_NAMES.length)];
  const biome = BUSH_BIOMES[Math.floor(rng() * BUSH_BIOMES.length)];
  const rwyNum = 1 + Math.floor(rng() * 18);
  const recipNum = rwyNum + 18;
  const rwyLabel = String(rwyNum).padStart(2, '0');
  const recipLabel = String(recipNum).padStart(2, '0');
  const lengthM = Math.round(1200 + rng() * 900); // 1,200m - 2,100m
  const elevFt = Math.round(450 + rng() * 4800);
  const lat = -28 + rng() * 34; // Sub-Saharan range
  const lon = 14 + rng() * 24;

  return {
    icao: `${template.icao.slice(0, 3)}${String.fromCharCode(65 + Math.floor(rng() * 26))}`,
    name: `${template.name} (${rwyLabel})`,
    city: template.city,
    country: template.country,
    runway: rwyLabel,
    reciprocalRunway: recipLabel,
    runwayHeading: rwyNum * 10,
    runwayLengthM: lengthM,
    elevationFt: elevFt,
    lat: Number(lat.toFixed(4)),
    lon: Number(lon.toFixed(4)),
    biome,
    isBushStrip: true,
    description: `Bush strip (${lengthM}m) · tin-roof terminal, open hangars, ${biome} scrub`,
  };
}

export function getAirport(icao: string, customList: AirportInfo[] = []): AirportInfo {
  return (
    AIRPORTS.find((a) => a.icao === icao) ||
    customList.find((a) => a.icao === icao) ||
    AIRPORTS[0]
  );
}

const toRad = (deg: number) => (deg * Math.PI) / 180;
const toDeg = (rad: number) => (rad * 180) / Math.PI;

/** Great-circle distance in nautical miles */
export function calculateDistanceNm(dep: AirportInfo, arr: AirportInfo): number {
  const R_NM = 3440.065;
  const dLat = toRad(arr.lat - dep.lat);
  const dLon = toRad(arr.lon - dep.lon);
  const lat1 = toRad(dep.lat);
  const lat2 = toRad(arr.lat);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.max(10, Math.round(R_NM * c));
}

/** Initial great-circle bearing in degrees (0-359) */
export function calculateBearingDeg(dep: AirportInfo, arr: AirportInfo): number {
  const lat1 = toRad(dep.lat);
  const lat2 = toRad(arr.lat);
  const dLon = toRad(arr.lon - dep.lon);

  const y = Math.sin(dLon) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return Math.round((toDeg(Math.atan2(y, x)) + 360) % 360);
}

/** Recommended trip fuel (kg) including taxi + climb + cruise + 1,100 kg reserve */
export function calculateRecommendedFuelKg(distanceNm: number): number {
  const raw = Math.round((1300 + distanceNm * 5.8) / 100) * 100;
  return Math.max(1500, Math.min(19000, raw));
}
