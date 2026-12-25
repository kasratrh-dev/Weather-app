// The API returns nine fixed-offset days, including one day before today.
export function fixture(date, offset = 0, timezone = 'Europe/London') {
  const start = Date.parse(date) / 1000 - offset - 86400;
  const times = (count, step) => Array.from({length:count}, (_,i) => start+i*step);
  return {
    timezone, utc_offset_seconds:offset,
    current: {time:start+86400+12*3600,interval:900,temperature_2m:0,precipitation:0},
    daily: {time:times(9,86400),temperature_2m_min:Array(9).fill(0)},
    hourly: {time:times(216,3600),temperature_2m:Array(216).fill(0)}
  };
}
