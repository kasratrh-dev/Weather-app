# Phase 6 verification

Open /tests/tests.html on the local HTTP server. The request timeout check takes 10 seconds. The 63 automated checks passed in both Chrome 159.0.8154.58 and Edge 159.0.4402.78 on Windows. The separate browser scenarios below were exercised in temporary profiles. They are not included in the 63 checks.

| Scenario | Result | Observation |
| --- | --- | --- |
| Initial London forecast | Passed | Live city, seven daily tabs and hourly panel |
| Initial request blocked, then Retry | Passed | No forecast values, search available, retry restored London |
| Empty and single-character search | Passed | Invalid input marked, no request on single-character submission |
| Valid search and location selection | Passed | London to Tokyo using arrows and Enter |
| No matching place | Passed | Message shown, editing restored forecast |
| Adjacent duplicate labels | Passed | Berlin, Germany |
| Location time | Passed | Tokyo date boundary, Kathmandu offset and London DST fixtures |
| DST | Passed | 25 unique hourly labels on 2026-10-25, 23 on 2027-03-28 |
| Incomplete forecast | Passed after fix | A gap and a truncated final day were accepted before the fix. Both now fail validation |
| Conversions | Passed | Freezing point, inches, wind, precision and negative zero |
| Repeated changes | Passed | 40 preset changes, unchanged final readings and no API calls |
| Mixed units | Passed | Retained across cities. Reload restored metric units |
| Missing and zero values | Passed | Null and non-finite readings display a dash. Zero remains numeric |
| Unknown WMO code | Passed | Generic icon and description |
| Delayed and stale responses | Passed | Delayed first search could not replace the faster second result. Stale forecast success and failure ignored |
| Network, malformed JSON, HTTP error and timeout | Passed | Controlled fetch failures and 10-second timeout |
| Failed city switch | Passed | Blocked Berlin request retained Tokyo. Retry loaded Berlin |
| Keyboard and popups | Passed | Tab, arrows, Home, End, Escape, outside click, returned focus, synchronized controls |
| Interactive styling | Passed | Chrome hover, pressed and focus-visible styles checked |
| Layout | Passed after fix | Chrome long-name and wide-temperature stress checks at 320, 366, 375, 390, 640, 641, 768, 791, 1024, 1161 and 1440 CSS pixels. Edge overflow checks at 320, 375, 768 and 1440 |
| Firefox, Safari and previous Chrome/Edge versions | Not verified | Unavailable locally |
| Physical touch devices and screen reader speech | Not verified | Browser emulation and accessibility tree inspection only |

## Remaining manual checks

- Repeat the automated page and browser scenarios in each unverified browser version.
- On a phone, open the units and day menus, scroll the hourly list, rotate the screen and check for clipped controls.
- With a screen reader, check search result counts, active option, day selection, temperature units, errors and retry announcements.
