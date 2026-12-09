// Time, sun, season, water temperature and weather at a lake.
const RAD = Math.PI / 180;

export function sunElevation(ms, lat, lon) {
  const d = ms / 86400000 + 2440587.5 - 2451545.0;
  const g = (357.529 + 0.98560028 * d) * RAD;
  const q = 280.459 + 0.98564736 * d;
  const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD;
  const e = (23.439 - 0.00000036 * d) * RAD;
  const RA = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L));
  const dec = Math.asin(Math.sin(e) * Math.sin(L));
  const gmst = ((18.697374558 + 24.06570982441908 * d) % 24 + 24) % 24;
  const H = (gmst * 15 + lon) * RAD - RA;
  const la = lat * RAD;
  return Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(H)) / RAD;
}

// Sunrise, solar noon and sunset (UTC ms) for the day containing `ms` at the lake.
export function sunTimes(ms, lat, lon) {
  const solarNoonGuess = Math.floor((ms + lon / 15 * 3600000) / 86400000) * 86400000 + 12 * 3600000 - lon / 15 * 3600000;
  let noon = solarNoonGuess, best = -99;
  for (let t = solarNoonGuess - 2 * 3600000; t <= solarNoonGuess + 2 * 3600000; t += 300000) {
    const el = sunElevation(t, lat, lon); if (el > best) { best = el; noon = t; }
  }
  const cross = (dir) => {
    let prev = sunElevation(noon, lat, lon);
    for (let k = 1; k <= 160; k++) {
      const t = noon + dir * k * 300000, el = sunElevation(t, lat, lon);
      if ((prev > -0.833) !== (el > -0.833)) return t;
      prev = el;
    }
    return noon + dir * 6 * 3600000;
  };
  return { sunrise: cross(-1), noon, sunset: cross(1) };
}

export function localLabel(ms, tz, opts = { weekday: 'short', hour: 'numeric', minute: '2-digit' }) {
  try { return new Intl.DateTimeFormat('en-US', { timeZone: tz, ...opts }).format(new Date(ms)); }
  catch (e) { return new Date(ms).toLocaleTimeString(); }
}
export function localMonth(ms, tz) {
  try { return +new Intl.DateTimeFormat('en-US', { timeZone: tz, month: 'numeric' }).format(new Date(ms)); }
  catch (e) { return new Date(ms).getMonth() + 1; }
}

export const SEASONS = {
  spring: { label: 'Spring', north: 5, south: 3 },
  summer: { label: 'Summer', north: 7, south: 7 },
  fall: { label: 'Fall', north: 10, south: 11 },
  winter: { label: 'Winter', north: 2, south: 1 },
};
export const TIMES = { dawn: 'Dawn', day: 'Midday', dusk: 'Dusk', night: 'Night' };
export const WEATHER_PRESETS = {
  'calm-sun': { label: 'Calm and sunny', cloud: 10, wind: 3, windDir: 200, trend: 0.3, airF: 72 },
  'chop': { label: 'Overcast with a chop', cloud: 85, wind: 13, windDir: 230, trend: -0.8, airF: 64 },
  'front': { label: 'Day after a cold front', cloud: 5, wind: 14, windDir: 315, trend: 3.2, airF: 55 },
  'storm': { label: 'Front coming in (pressure falling)', cloud: 95, wind: 17, windDir: 180, trend: -3, airF: 66 },
};

export async function fetchWeather(lat, lon) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,cloud_cover,wind_speed_10m,wind_direction_10m,pressure_msl,precipitation&hourly=pressure_msl&past_hours=6&forecast_hours=1&wind_speed_unit=mph&temperature_unit=fahrenheit&timezone=auto`;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 6000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) return null;
    const j = await r.json();
    const c = j.current;
    const past = j.hourly?.pressure_msl?.find((v) => v != null);
    return { label: 'Live weather', live: true, cloud: c.cloud_cover, wind: c.wind_speed_10m, windDir: c.wind_direction_10m, airF: c.temperature_2m, pressure: c.pressure_msl, trend: past != null ? c.pressure_msl - past : 0, precip: c.precipitation };
  } catch (e) { return null; } finally { clearTimeout(t); }
}

// Build the trip clock and conditions.
export function startClock(lakeCfg, { when = 'live', season = 'summer', time = 'dawn' }) {
  const now = Date.now();
  if (when === 'live') return { startMs: now, live: true };
  const south = lakeCfg.lat < 34;
  const month = SEASONS[season][south ? 'south' : 'north'];
  const y = new Date().getUTCFullYear();
  const day = Date.UTC(y, month - 1, 15, 12) - lakeCfg.lon / 15 * 3600000;
  const st = sunTimes(day, lakeCfg.lat, lakeCfg.lon);
  const at = { dawn: st.sunrise - 25 * 60000, day: st.noon - 60 * 60000, dusk: st.sunset - 75 * 60000, night: st.sunset + 2.5 * 3600000 }[time];
  return { startMs: at, live: false };
}

export class Conditions {
  constructor(lakeCfg, clock, weather) {
    this.cfg = lakeCfg; this.startMs = clock.startMs; this.live = clock.live; this.realStart = Date.now();
    this.weather = weather || WEATHER_PRESETS['calm-sun'];
    this.forceIce = null;
    this.update();
  }
  get ms() { return this.startMs + (Date.now() - this.realStart); }
  update() {
    const ms = this.ms, cfg = this.cfg;
    this.month = localMonth(ms, cfg.tz);
    this.sunElev = sunElevation(ms, cfg.lat, cfg.lon);
    const st = sunTimes(ms, cfg.lat, cfg.lon);
    this.sun = st;
    const morning = ms < st.noon;
    const e = this.sunElev;
    this.period = e < -8 ? 'night' : e < 9 ? (morning ? 'dawn' : 'dusk') : 'day';
    const sunLight = Math.max(0, Math.min(1, (e + 6) / 40));
    const w = this.weather;
    this.effLight = sunLight * (1 - 0.45 * (w.cloud / 100)) * (1 - 0.25 * Math.min(1, w.wind / 15));
    // water temperature
    const T = cfg.waterTempF;
    const dom = +localLabel(ms, cfg.tz, { day: 'numeric' }) || 15;
    const m0 = this.month - 1, m1 = (m0 + (dom >= 15 ? 1 : 11)) % 12;
    const f = dom >= 15 ? (dom - 15) / 30 : (15 - dom) / 30;
    this.waterF = Math.round((T[m0] * (1 - f) + T[m1] * f) * 10) / 10;
    this.ice = this.forceIce != null ? this.forceIce : !!(cfg.ice && cfg.ice.months.includes(this.month));
    if (this.ice) this.waterF = 34;
    this.rising = this.month <= 6;
    this.band = this.ice ? 'ice' : this.waterF < 50 ? 'cold' : this.waterF < 65 ? 'cool' : this.waterF < 75 ? 'warm' : 'hot';
    this.stratified = !this.ice && this.month >= 6 && this.month <= 9 && this.waterF >= 62;
    const tr = w.trend || 0;
    this.mood = tr < -1.5 ? 1.18 : tr > 2 ? 0.72 : tr > 1 ? 0.88 : 1;
    this.timeLabel = localLabel(ms, cfg.tz);
    return this;
  }
  seasonLabel() {
    if (this.ice) return 'Ice';
    const m = this.month;
    return m <= 2 || m === 12 ? 'Winter' : m <= 5 ? 'Spring' : m <= 8 ? 'Summer' : 'Fall';
  }
}
