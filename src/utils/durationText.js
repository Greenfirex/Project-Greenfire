// Doba v sekundách napsaná krátce pro hráče: pod minutu „45 s“, jinak „9 min“.
export function durationText(seconds) {
  return seconds >= 60 ? `${Math.ceil(seconds / 60)} min` : `${Math.ceil(seconds)} s`;
}
