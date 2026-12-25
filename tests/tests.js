import {format,condition,placeLabel,groupHours,localClock,dailyKey} from '../js/utils.js';
import {createState,beginForecast,acceptForecast,rejectForecast,london} from '../js/state.js';
import {searchPlaces,getForecast,normalize} from '../js/api.js';
import {fixture} from './fixtures/forecast.js';

const results = [];
function check(label, actual, expected) {
  results.push((actual === expected ? 'PASS ' : 'FAIL ') + label + ' (' + actual + (actual === expected ? '' : ', expected ' + expected) + ')');
}
check('Freezing',format(0,'F'),'32°');
check('Precipitation',format(1,'in'),'0.04 in');
check('Wind',format(14,'mph'),'9 mph');
check('No negative zero',format(-0.2,'C'),'0°');
check('Zero',format(0,'mm'),'0 mm');
check('Missing',format(null,'F'),'—');
check('Invalid',format(NaN,'mm'),'—');
check('Night',condition(0,0).icon,'moon');
check('Unknown',condition(999,1).text,'Unknown condition');
check('Adjacent duplicates',placeLabel({name:'Berlin',admin1:'Berlin',country:'Germany'}),'Berlin, Germany');
check('Tokyo date',localClock('Asia/Tokyo').key(Date.parse('2026-01-01T18:00Z')/1000),'2026-01-02');
check('Daily offset',dailyKey(Date.parse('2026-10-24T23:00Z')/1000,3600),'2026-10-25');
for (const [date,count] of [['2026-10-25',25],['2027-03-28',23]]) {
  const time = Array.from({length:72},(_,i) => Date.parse(date)/1000+(i-24)*3600);
  const rows = groupHours({time},localClock('Europe/London')).get(date);
  check(date,rows.length,count);
  check('Unique hours',new Set(rows.map(row => row.label)).size,count);
}
const state = createState();
const old = beginForecast(state,london);
const active = beginForecast(state,london);
check('Stale response',acceptForecast(state,old,{}),false);
acceptForecast(state,active,{today:'2026-01-01'});
rejectForecast(state,beginForecast(state,{name:'Tokyo'}),new Error());
check('Retain previous city',state.displayed.location.name,'London');
check('Retry target',state.failure.location.name,'Tokyo');
check('Late failure ignored',rejectForecast(state,old,new Error()),false);
check('Stale failure keeps retry target',state.failure.location.name,'Tokyo');
check('Fresh state defaults to metric',createState().units.temperature,'C');
check('Missing daylight icon',condition(2,null).icon,'unknown');
check('Overnight clouds',condition(2,0).icon,'cloudy-night');
check('Zero humidity',format(0,'%'),'0%');
check('Missing wind',format(Infinity,'mph'),'—');
check('Wind precision',format(0.5,'km/h'),'1 km/h');
check('Millimetres precision',format(1.25,'mm'),'1.3 mm');
check('No negative precipitation zero',format(-0.001,'in'),'0 in');
for (const [date,offset,count] of [['2026-10-25',0,25],['2027-03-28',3600,23]]) {
  const forecast = normalize(fixture(date,offset));
  check(date+' local day',forecast.today,date);
  check(date+' visible days',forecast.days.length,7);
  check(date+' hour count',forecast.hoursByDate.get(date).length,count);
  check(date+' daily label',forecast.days[0].name,'Sunday');
  check(date+' zero low',forecast.days[0].low,0);
  check(date+' missing high',format(forecast.days[0].high,'F'),'—');
  check(date+' missing condition',forecast.days[0].icon,'unknown');
}
const nepal = normalize(fixture('2026-02-01',20700,'Asia/Kathmandu'));
check('Quarter-hour offset',nepal.clock.time(nepal.hoursByDate.get(nepal.today)[0].time),'00:00');
check('Last local date',nepal.days.at(-1).date,'2026-02-07');
for (const [label,mutate] of [
  ['Missing hourly timestamp',data=>data.hourly.time.splice(40,1)],
  ['Truncated final day',data=>data.hourly.time.splice(190)],
  ['Missing daily timestamp',data=>data.daily.time.splice(3,1)],
  ['Malformed current',data=>data.current=null],
  ['Malformed timezone',data=>data.timezone=''],
  ['Missing UTC offset',data=>data.utc_offset_seconds=null],
  ['Duplicate hour',data=>data.hourly.time[35]=data.hourly.time[34]]
]) {
  const data = fixture('2026-01-03');
  mutate(data);
  check(label,await failureOf(()=>normalize(data)),'Error');
}
// Isolated to the test page. Exercise the actual request wrapper without a network.
const originalFetch = globalThis.fetch;
async function failureOf(run) {
  try { await run(); return 'Unexpected success'; }
  catch (error) { return error.name; }
}
try {
  const search = () => searchPlaces('London', new AbortController());
  const forecast = () => getForecast(london, new AbortController());
  let url;
  globalThis.fetch = async endpoint => {
    url = new URL(endpoint);
    return {ok:true,json:async () => ({results:Array(9).fill(london)})};
  };
  check('Search result cap',(await searchPlaces('  A&B  ',new AbortController())).length,8);
  check('Trim and encode',url.searchParams.get('name'),'A&B');
  check('Server limit',url.searchParams.get('count'),'8');
  globalThis.fetch = async () => ({ok:true,json:async () => ({results:[{name:'Invalid'}]})});
  check('Invalid coordinates',await failureOf(search),'Error');
  globalThis.fetch = async () => ({ok:true,json:async () => JSON.parse('{')});
  check('Bad JSON',await failureOf(forecast),'SyntaxError');
  globalThis.fetch = async () => ({ok:true,json:async () => ({})});
  check('Missing results', (await search()).length, 0);
  check('Malformed forecast',await failureOf(forecast),'Error');
  globalThis.fetch = async () => ({ok:false,status:503});
  check('HTTP failure',await failureOf(forecast),'Error');
  globalThis.fetch = async () => { throw new TypeError('Offline'); };
  check('Network failure',await failureOf(search),'TypeError');
  globalThis.fetch = (_, {signal}) => new Promise((resolve,reject) => {
    signal.addEventListener('abort',() => reject(signal.reason),{once:true});
  });
  const controller = new AbortController();
  const cancelled = failureOf(() => searchPlaces('London',controller));
  controller.abort();
  check('Abort previous search',await cancelled,'AbortError');
  if (typeof document !== 'undefined') document.getElementById('report').textContent = 'Testing 10-second timeout…';
  check('Request timeout',await failureOf(forecast),'TimeoutError');
} finally {
  globalThis.fetch = originalFetch;
}
const report = results.join('\n');
if (typeof document !== 'undefined') document.getElementById('report').textContent = report;
else console.log(report);
if (results.some(line => line.startsWith('FAIL'))) throw new Error('Tests failed');
