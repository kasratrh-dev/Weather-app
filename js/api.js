import { localClock, groupHours, dailyKey, condition } from './utils.js';

async function request(endpoint, params, controller) {
  const timer = setTimeout(() => controller.abort(new DOMException('Timed out','TimeoutError')),10000);
  try {
    const response = await fetch(endpoint + '?' + new URLSearchParams(params), {
      signal: controller.signal, cache: 'no-store'
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const data = await response.json();
    if (!data || typeof data !== 'object' || Array.isArray(data) || data.error) {
      throw new Error('Invalid API response');
    }
    return data;
  } finally {
    clearTimeout(timer);
  }
}

export async function searchPlaces(name, controller) {
  const data = await request('https://geocoding-api.open-meteo.com/v1/search',
    {name:name.trim(),count:8,language:'en',format:'json'},controller);
  if (!('results' in data)) return [];
  if (!Array.isArray(data.results) || !data.results.every(place =>
    typeof place?.name === 'string' && place.name.trim() &&
    Number.isFinite(place.latitude) && Number.isFinite(place.longitude) &&
    [place.admin1,place.country].every(field => field == null || typeof field === 'string')
  )) throw new Error('Invalid location');
  return data.results.slice(0,8);
}

export async function getForecast({latitude,longitude}, controller) {
  const data = await request('https://api.open-meteo.com/v1/forecast',{
    latitude,longitude,
    current:'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m',
    hourly:'temperature_2m,weather_code,is_day',
    daily:'weather_code,temperature_2m_max,temperature_2m_min',
    timezone:'auto',timeformat:'unixtime',past_days:1,forecast_days:8
  },controller);
  return normalize(data);
}

export function normalize({current,hourly,daily,timezone,utc_offset_seconds:offset}) {
  if (!Number.isFinite(current?.time) || !Number.isFinite(offset) ||
      typeof timezone !== 'string' || !timezone) throw new Error('Invalid time data');
  for (const series of [hourly,daily]) {
    if (!Array.isArray(series?.time) || !series.time.length ||
        !series.time.every((t,i) => Number.isFinite(t) && (!i || t > series.time[i-1])) ||
        Object.values(series).some(field => field != null && !Array.isArray(field))) {
      throw new Error('Invalid forecast series');
    }
  }
  // Validate elapsed hours, not wall-clock labels. DST skips or repeats labels.
  if (hourly.time.some((time,i) => i > 0 && time-hourly.time[i-1] !== 3600)) {
    throw new Error('Gap in hourly data');
  }
  const clock = localClock(timezone);
  const today = clock.key(current.time);
  const hoursByDate = groupHours(hourly,clock);
  const weekday = new Intl.DateTimeFormat('en-US',{weekday:'long',timeZone:'UTC'});
  const days = daily.time.map((time,i) => {
    const date = dailyKey(time,offset);
    return {
      date, name: weekday.format(Date.parse(date)),
      high: daily.temperature_2m_max?.[i], low: daily.temperature_2m_min?.[i],
      ...condition(daily.weather_code?.[i],1)
    };
  }).filter(day => day.date >= today).slice(0,7);
  if (days.length !== 7 || days.some((day,i) =>
    day.date !== dailyKey(Date.parse(today)/1000 + i*86400,0) || !hoursByDate.has(day.date)
  )) throw new Error('Incomplete forecast');
  // A local day can legitimately have 23 or 25 samples. Check that the
  // adjacent hours fall outside the visible range instead of assuming 24.
  const first = hoursByDate.get(today)[0].time;
  const lastDate = days.at(-1).date;
  const last = hoursByDate.get(lastDate).at(-1).time;
  if (clock.key(first-3600) === today || clock.key(last+3600) === lastDate) {
    throw new Error('Partial forecast day');
  }
  return {today,timezone,clock,current,days,hoursByDate};
}
