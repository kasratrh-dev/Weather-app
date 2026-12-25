import { createState, presets, london, beginForecast, acceptForecast, rejectForecast } from './state.js';
import { getForecast, searchPlaces } from './api.js';
import { placeLabel } from './utils.js';
import { get, element, skeleton, renderWeather } from './ui.js';

const state = createState();
let weatherController;
let searchController;
const fields = [
  ['temperature','Temperature','Celsius (°C)','Fahrenheit (°F)'],
  ['wind','Wind Speed','km/h','mph'],
  ['precipitation','Precipitation','Millimeters (mm)','Inches (in)']
];

function settings() {
  const toggle = element('button');
  toggle.onclick = () => update(isMetric() ? presets.imperial : presets.metric);
  const menu = get('settings');
  menu.replaceChildren(toggle);
  fields.forEach(([key,title,...labels]) => {
    const heading = element('p',title);
    heading.id = key + '-label';
    const group = element('div');
    group.setAttribute('role','group');
    group.setAttribute('aria-labelledby',heading.id);
    menu.append(heading,group);
    labels.forEach((label,i) => {
      const value = (i ? presets.imperial : presets.metric)[key];
      const button = element('button',label);
      button.dataset.key = key;
      button.dataset.value = value;
      button.onclick = () => update({...state.units,[key]:value});
      group.append(button);
    });
  });
  syncUnits();
}
function isMetric() {
  return fields.every(([key]) => state.units[key] === presets.metric[key]);
}
function syncUnits() {
  const menu = get('settings');
  menu.firstChild.textContent = isMetric() ? 'Switch to Imperial' : 'Switch to Metric';
  for (const button of menu.querySelectorAll('[data-key]')) {
    button.setAttribute('aria-pressed',state.units[button.dataset.key] === button.dataset.value);
  }
}
function update(units) {
  state.units = units;
  syncUnits();
  if (state.displayed) renderWeather(state,false);
  get('feedback').textContent = 'Units updated. ' + [...get('settings').querySelectorAll('[aria-pressed=true]')].map(b => b.textContent).join(', ');
}
const menus = {units:'settings',day:'choices',query:'results'};
function closeMenus() {
  searchController?.abort();
  searchController = null;
  get('progress').hidden = true;
  get('query').setAttribute('aria-busy','false');
  get('feedback').textContent = '';
  for (const [trigger,id] of Object.entries(menus)) {
    get(id).hidden = true;
    get(trigger).setAttribute('aria-expanded','false');
  }
  get('query').removeAttribute('aria-activedescendant');
}
function openMenu(trigger) {
  closeMenus();
  get(menus[trigger]).hidden = false;
  get(trigger).setAttribute('aria-expanded','true');
}
for (const trigger of ['units','day']) {
  get(trigger).onclick = () => get(menus[trigger]).hidden ? openMenu(trigger) : closeMenus();
  get(trigger).parentElement.addEventListener('keydown',event => {
    if (!['ArrowDown','ArrowUp','Home','End'].includes(event.key)) return;
    event.preventDefault();
    const menu = get(menus[trigger]);
    if (menu.hidden) openMenu(trigger);
    const buttons = [...menu.querySelectorAll('button')];
    const index = buttons.indexOf(event.target);
    const last = buttons.length - 1;
    const next = {Home:0,End:last,ArrowDown:index === last ? 0 : index+1,ArrowUp:index <= 0 ? last : index-1};
    buttons[next[event.key]].focus();
  });
}
// Close only the popup being left, including when tabbing into another control.
function dismissOutside(event) {
  for (const [trigger,id] of Object.entries(menus)) {
    const open = !get(id).hidden || (trigger === 'query' && !get('progress').hidden);
    if (open && !get(trigger).parentElement.contains(event.target)) {
      closeMenus();
      break;
    }
  }
}
document.addEventListener('pointerdown',dismissOutside);
document.addEventListener('focusin',dismissOutside);
document.addEventListener('keydown',event => {
  if (event.key !== 'Escape') return;
  const trigger = Object.keys(menus).find(key => !get(menus[key]).hidden);
  if (!trigger && get('progress').hidden) return;
  event.preventDefault();
  closeMenus();
  if (trigger) get(trigger).focus();
});

function choose(index) {
  state.selectedDate = state.displayed.forecast.days[index].date;
  renderWeather(state);
  get('feedback').textContent = 'Hourly forecast for ' + get('day').textContent;
}
for (const id of ['days','choices']) {
  const list = get(id);
  list.onclick = event => {
    const i = [...list.children].indexOf(event.target.closest('button'));
    if (i < 0) return;
    closeMenus();
    choose(i);
    (id === 'days' ? list.children[i] : get('day')).focus({preventScroll:true});
  };
}
get('days').onkeydown = event => {
  const i = [...get('days').children].indexOf(event.target);
  const next = {ArrowLeft:(i+6)%7,ArrowRight:(i+1)%7,Home:0,End:6}[event.key];
  if (!Number.isInteger(next)) return;
  event.preventDefault();
  choose(next);
  get('days').children[next].focus();
};

function message(text='', empty=false) {
  get('message').textContent = text;
  get('weather').hidden = empty || (!state.displayed && !!state.failure);
}
function reason(error) {
  if (error.name === 'TimeoutError') return 'The request timed out.';
  return error instanceof TypeError ? 'Check your connection and try again.' : 'Weather data is unavailable.';
}
async function loadWeather(place) {
  weatherController?.abort();
  weatherController = new AbortController();
  const request = beginForecast(state,place);
  get('error').hidden = true;
  get('weather').hidden = false;
  get('weather').setAttribute('aria-busy','true');
  get('status').textContent = 'Loading ' + placeLabel(place,false) + '…';
  if (!state.displayed) skeleton(state.units);
  try {
    const data = await getForecast(place,weatherController);
    if (!acceptForecast(state,request,data)) return;
    get('weather').setAttribute('aria-busy','false');
    const restoreDay = get('choices').contains(document.activeElement) || get('days').contains(document.activeElement);
    get('status').textContent = '';
    get('choices').hidden = true;
    get('day').setAttribute('aria-expanded','false');
    renderWeather(state);
    if (restoreDay) get('day').focus();
    get('feedback').textContent = 'Weather loaded for ' + placeLabel(place) + '. ' + get('condition').textContent;
  } catch (error) {
    if (!rejectForecast(state,request,error)) return;
    get('weather').setAttribute('aria-busy','false');
    get('weather').hidden = !state.displayed;
    get('status').textContent = '';
    const previous = state.displayed ? ' Still showing ' + placeLabel(state.displayed.location) + '.' : '';
    get('failure').textContent = 'Could not load ' + placeLabel(place) + '. ' + reason(error) + previous;
    get('retry').setAttribute('aria-label','Retry weather for ' + placeLabel(place));
    get('error').hidden = false;
    get('feedback').textContent = get('failure').textContent;
  }
}
get('retry').onclick = () => {
  query.focus();
  message();
  loadWeather(state.failure.location);
};

function results(items) {
  if (!items.length) return message('No search result found!',true);
  get('results').replaceChildren(...items.map((place,i) => {
    const option = element('div',placeLabel(place));
    option.setAttribute('role','option');
    option.setAttribute('aria-selected','false');
    option.id = 'place-' + i;
    option.onclick = () => {
      closeMenus();
      query.value = '';
      query.focus();
      message();
      loadWeather(place);
    };
    return option;
  }));
  openMenu('query');
  get('feedback').textContent = items.length + (items.length === 1 ? ' place found.' : ' places found.') + ' Use the arrow keys to select.';
}
const query = get('query');
query.oninput = () => { closeMenus(); query.removeAttribute('aria-invalid'); message(); };
query.onkeydown = event => {
  if (event.isComposing || get('results').hidden) return;
  const options = [...get('results').children];
  const index = options.findIndex(item => item.id === query.getAttribute('aria-activedescendant'));
  if (event.key === 'Enter' && index >= 0) {
    event.preventDefault();
    options[index].click();
  }
  if (!['ArrowDown','ArrowUp'].includes(event.key)) return;
  event.preventDefault();
  const next = event.key === 'ArrowDown' ? (index+1)%options.length : index <= 0 ? options.length-1 : index-1;
  options.forEach((item,i) => item.setAttribute('aria-selected',i===next));
  options[next].scrollIntoView({block:'nearest'});
  query.setAttribute('aria-activedescendant',options[next].id);
};

document.querySelector('form').onsubmit = async event => {
  event.preventDefault();
  closeMenus();
  const term = query.value.trim();
  query.focus();
  if ([...term].length < 2) {
    query.setAttribute('aria-invalid','true');
    return message('Enter at least 2 characters.');
  }
  query.removeAttribute('aria-invalid');
  message();
  get('progress').hidden = false;
  query.setAttribute('aria-busy','true');
  get('feedback').textContent = 'Searching for ' + term;
  const controller = new AbortController();
  searchController = controller;
  try {
    const places = await searchPlaces(term,controller);
    if (controller !== searchController) return;
    closeMenus();
    results(places);
  } catch (error) {
    if (controller !== searchController) return;
    closeMenus();
    message(error.name === 'TimeoutError' ? 'Search timed out. Try again.' : 'Unable to search. Try again.');
  }
};

settings();
loadWeather(london);
