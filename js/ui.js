import { condition, format, placeLabel } from './utils.js';
export const get = id => document.getElementById(id);
export function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function icon({icon:name,text}, width) {
  const image = element('img');
  const svg = ['moon','cloudy-night','unknown'].includes(name);
  image.src = 'assets/images/icon-' + name + (svg ? '.svg' : '.webp');
  image.alt = text;
  image.width = image.height = width;
  return image;
}

function metrics(current, units) {
  const values = [
    ['Feels Like',format(current.apparent_temperature,units.temperature)],
    ['Humidity',format(current.relative_humidity_2m,'%')],
    ['Wind',format(current.wind_speed_10m,units.wind)],
    ['Precipitation',format(current.precipitation,units.precipitation)]
  ];
  get('metrics').replaceChildren(...values.map(([label,value]) => {
    const card = element('div');
    const title = element('dt',label);
    if (label === 'Precipitation') {
      const seconds = current.interval;
      if (Number.isFinite(seconds) && seconds > 0) {
        title.append(element('small','Last ' + (seconds%60 ? seconds+' sec' : seconds/60+' min')));
      } else value = '—';
    }
    card.append(title,element('dd',value));
    return card;
  }));
}

export function skeleton(units) {
  get('weather').inert = true;
  get('weather').classList.add('loading');
  get('day').disabled = true;
  get('day').textContent = '–';
  get('days').replaceChildren(...Array.from({length:7},() => element('div',null,'placeholder')));
  get('hours').replaceChildren(...Array.from({length:8},() => element('div',null,'hour')));
  metrics({},units);
}

export function renderWeather(state,reset=true) {
  const {location,forecast} = state.displayed;
  const {clock,current,days,hoursByDate} = forecast;
  const temp = value => format(value,state.units.temperature);
  const spoken = value => Number.isFinite(value) ? temp(value) + state.units.temperature : 'unavailable';
  const now = condition(current.weather_code,current.is_day);
  get('weather').classList.remove('loading');
  get('weather').inert = false;
  get('city').textContent = placeLabel(location,false);
  get('date').textContent = clock.title(current.time);
  const currentIcon = icon(now,120);
  currentIcon.alt = '';
  const degree = temp(current.temperature_2m);
  get('temperature').classList.toggle('long-value',degree.length > 3);
  get('temperature').replaceChildren(currentIcon,degree);
  get('temperature').setAttribute('role','img');
  get('temperature').setAttribute('aria-label','Temperature ' + spoken(current.temperature_2m));
  get('condition').textContent = now.text + ' · Updated at ' + clock.time(current.time);
  metrics(current,state.units);
  get('day').disabled = false;
  get('days').replaceChildren();
  get('choices').replaceChildren();
  days.forEach((day,i) => {
    const active = day.date === state.selectedDate;
    const tab = element('button');
    tab.id = 'tab-' + i;
    tab.setAttribute('role','tab');
    tab.setAttribute('aria-controls','hours');
    tab.setAttribute('aria-selected',active);
    tab.setAttribute('aria-label',day.name + ', ' + day.text + ', high ' + spoken(day.high) + ', low ' + spoken(day.low));
    tab.tabIndex = active ? 0 : -1;
    const range = element('span',null,'range');
    if (temp(day.high).length + temp(day.low).length > 8) range.classList.add('long-value');
    range.append(element('span',temp(day.high)),element('span',temp(day.low)));
    tab.append(element('span',day.name.slice(0,3)),icon(day,60),range);
    get('days').append(tab);
    const option = element('button',day.name);
    option.setAttribute('aria-pressed',active);
    get('choices').append(option);
    if (active) {
      get('day').textContent = day.name;
      get('day').setAttribute('aria-label',day.name + ', choose forecast day');
      get('hours').setAttribute('aria-labelledby',tab.id);
    }
  });
  const panel = get('hours');
  const scroll = panel.scrollTop;
  const rows = hoursByDate.get(state.selectedDate).map(entry => {
    const row = element('div',null,'hour');
    if (entry.time <= current.time && current.time < entry.time+3600) row.setAttribute('aria-current','time');
    const time = element('time',entry.label);
    time.dateTime = new Date(entry.time*1000).toISOString();
    const degree = element('span',temp(entry.temperature));
    degree.append(element('span',Number.isFinite(entry.temperature) ? state.units.temperature : ' unavailable','sr'));
    row.append(icon(entry,40),time,degree);
    return row;
  });
  panel.replaceChildren(...rows);
  const active = panel.querySelector('[aria-current]');
  panel.scrollTop = reset ? (active || rows[0]).offsetTop - rows[0].offsetTop : scroll;
}
