# Weather Now

[Open the live app](https://kasratrh-dev.github.io/Weather-app/)

Weather Now opens in London and shows the selected city's current conditions, local date, hourly outlook and seven-day forecast. It runs in the browser with HTML, CSS and native JavaScript modules. No installation, build step or API key is required for the public Open-Meteo endpoints used here.

## Run locally

From the directory containing `index.html`, start a local HTTP server with Python 3.

```sh
python -m http.server 8074 --bind 127.0.0.1
```

Open [Weather Now locally](http://127.0.0.1:8074/). Stop the server with Ctrl+C. Live Server also works. Opening the file directly with `file://` can prevent module loading. Live weather and search require internet access.

## Use the dashboard

- Enter at least two characters and press Enter or Search. Choose a result with the pointer or the arrow keys and Enter. Escape closes the list.
- Select a daily card or use the day picker to update the hourly list. Left and Right move between tabs. Home and End select the first and last day. Today opens at the current forecast hour. Earlier hours remain available.
- Open Units to switch systems or change temperature, wind and precipitation independently. Mixed settings offer a shortcut back to Metric. Changes use the original metric readings without new requests. They persist across city changes and reset on reload.
- If a city fails to load, its name appears in the error. Retry requests that city again. Previously loaded readings remain labeled with their original city. Search stays available even if the first request fails.

## Data and limitations

Search terms go to the [Open-Meteo Geocoding API](https://open-meteo.com/en/docs/geocoding-api). Selected coordinates go to the [Forecast API](https://open-meteo.com/en/docs). Requests time out after ten seconds. The app does not store preferences in browser storage.

Current conditions are model estimates. Updated at shows the time of the returned current conditions in the city's timezone. Precipitation covers the interval shown on the card. Data does not refresh automatically. Reload for a fresh London forecast or select a place again.

Hourly timestamps are grouped in the location's IANA timezone, so a daylight-saving transition can yield 23 or 25 hours. Repeated clock labels include their UTC offsets. Daily summaries use the provider's fixed request-time offset, so their boundaries can differ from local midnight around a transition. A dash indicates missing data.

## Verification

From the source checkout, open [the local test page](http://127.0.0.1:8074/tests/tests.html) and allow about 10 seconds for the timeout test. The tests use isolated fixtures and simulated network failures. See [the verification report](tests/REPORT.md) for separate live browser checks, tested versions and remaining manual checks. Tests are excluded from the hosted site and runtime-only ZIP.

## Deployment

GitHub Pages publishes the root of `main`. All runtime paths are relative to the project URL. The CSS loads three local font files. Keep both font license files with any redistribution. Review [Open-Meteo usage terms](https://open-meteo.com/en/terms) before commercial or high-volume use.

## Credits

- Weather data from [Open-Meteo](https://open-meteo.com/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The app converts units, formats timestamps and maps condition codes to icons.
- Location data from [GeoNames](https://www.geonames.org/) via Open-Meteo.
- [DM Sans](assets/fonts/DM_Sans/OFL.txt) and [Bricolage Grotesque](assets/fonts/Bricolage_Grotesque/OFL.txt) are bundled under the SIL Open Font License.
