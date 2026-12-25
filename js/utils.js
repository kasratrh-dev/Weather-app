export function format(value, unit) {
  if (!Number.isFinite(value)) return '—';
  if (unit === 'F') value = value * 1.8 + 32;
  if (unit === 'mph') value /= 1.609344;
  if (unit === 'in') value /= 25.4;
  const digits = unit === 'in' ? 2 : unit === 'mm' ? 1 : 0;
  const suffix = ['C','F'].includes(unit) ? '°' : unit === '%' ? '%' : ' ' + unit;
  return String(Number(value.toFixed(digits))) + suffix;
}

export function placeLabel(place, region = true) {
  return [place.name, region && place.admin1, place.country]
    .filter(Boolean).filter((part,i,list) => part !== list[i-1]).join(', ');
}

const conditions = new Map();
function group(icon, codes, descriptions) {
  codes.forEach((code,i) => conditions.set(code, {icon, text: descriptions[i]}));
}
group('sunny',[0,1],['Clear sky','Mainly clear']);
group('partly-cloudy',[2],['Partly cloudy']);
group('overcast',[3],['Overcast']);
group('fog',[45,48],['Fog','Rime fog']);
group('drizzle',[51,53,55,56,57],['Light drizzle','Moderate drizzle','Dense drizzle','Light freezing drizzle','Dense freezing drizzle']);
group('rain',[61,63,65,66,67,80,81,82],['Light rain','Moderate rain','Heavy rain','Light freezing rain','Heavy freezing rain','Light showers','Moderate showers','Violent showers']);
group('snow',[71,73,75,77,85,86],['Light snow','Moderate snow','Heavy snow','Snow grains','Light snow showers','Heavy snow showers']);
group('storm',[95,96,99],['Thunderstorm','Thunderstorm with hail','Thunderstorm with heavy hail']);

export function condition(code, daylight) {
  const match = conditions.get(code);
  if (!match) return {icon:'unknown', text:'Unknown condition'};
  if (code > 2 || daylight === 1) return match;
  const icon = daylight !== 0 ? 'unknown' : code === 2 ? 'cloudy-night' : 'moon';
  return {...match, icon};
}

export function localClock(timeZone) {
  const formatter = options => new Intl.DateTimeFormat('en-US', {timeZone,...options});
  const date = formatter({year:'numeric',month:'2-digit',day:'2-digit'});
  const time = formatter({hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  const title = formatter({weekday:'long',month:'short',day:'numeric',year:'numeric'});
  const hour = formatter({hour:'numeric',minute:'2-digit',hour12:true});
  const zone = formatter({timeZoneName:'shortOffset'});
  return {
    key(seconds) {
      const parts = Object.fromEntries(date.formatToParts(seconds*1000).map(p => [p.type,p.value]));
      return [parts.year,parts.month,parts.day].join('-');
    },
    time: seconds => time.format(seconds*1000),
    title: seconds => title.format(seconds*1000),
    hour: seconds => hour.format(seconds*1000).replace(':00',''),
    offset: seconds => zone.formatToParts(seconds*1000).find(p => p.type === 'timeZoneName').value
  };
}

export function groupHours(hourly, clock) {
  const groups = new Map();
  hourly.time.forEach((time,i) => {
    const key = clock.key(time);
    if (!groups.has(key)) groups.set(key,[]);
    const rows = groups.get(key);
    const label = clock.hour(time);
    const duplicate = rows.find(row => row.label === label);
    if (duplicate) duplicate.label += ' ' + clock.offset(duplicate.time);
    rows.push({
      time, label: duplicate ? label + ' ' + clock.offset(time) : label,
      temperature: hourly.temperature_2m?.[i],
      ...condition(hourly.weather_code?.[i],hourly.is_day?.[i])
    });
  });
  return groups;
}

// Daily aggregates use the API's fixed offset even across a DST change.
export function dailyKey(seconds, offset) {
  return new Date((seconds + offset)*1000).toISOString().slice(0,10);
}
