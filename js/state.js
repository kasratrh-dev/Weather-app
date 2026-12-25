export const london = Object.freeze({
  name: 'London',
  country: 'United Kingdom',
  latitude: 51.50853,
  longitude: -0.12574,
});

export const presets = Object.freeze({
  metric: Object.freeze({ temperature: 'C', wind: 'km/h', precipitation: 'mm' }),
  imperial: Object.freeze({ temperature: 'F', wind: 'mph', precipitation: 'in' }),
});

export function createState() {
  return {
    units: presets.metric,
    displayed: null,
    selectedDate: null,
    pending: null,
    failure: null,
  };
}

export function beginForecast(state, location) {
  // Each attempt has its own identity, even when retrying the same city.
  const request = { location };
  state.pending = request;
  state.failure = null;
  return request;
}

export function acceptForecast(state, request, forecast) {
  if (!request || state.pending !== request) return false;
  state.displayed = { location: request.location, forecast };
  state.selectedDate = forecast.today;
  state.pending = null;
  return true;
}

export function rejectForecast(state, request, error) {
  if (!request || state.pending !== request) return false;
  state.failure = { location: request.location, error };
  state.pending = null;
  return true;
}
