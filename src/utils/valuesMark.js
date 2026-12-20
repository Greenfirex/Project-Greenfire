// Kontrolní součet několika řad čísel: krátká značka, podle které se při přestavbě mapy pozná,
// že kus skály vyšel stejně jako minule, aniž by si hra musela držet kopii jeho bodů.
export function valuesMark(lists) {
  let a = 2166136261;
  let b = 52711;
  let sizes = '';
  for (const list of lists) {
    sizes += `${list ? list.length : '-'}|`;
    if (!list) continue;
    const words = new Uint32Array(list.buffer, list.byteOffset, list.length);
    for (let i = 0; i < words.length; i += 1) {
      a = Math.imul(a ^ words[i], 16777619);
      a ^= a >>> 15;
      b = Math.imul(b + words[i], 2246822519);
      b ^= b >>> 13;
    }
  }
  return `${sizes}${a >>> 0}|${b >>> 0}`;
}
