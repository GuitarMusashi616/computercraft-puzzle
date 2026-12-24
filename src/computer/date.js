const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const pad = (n, w = 2, c = "0") => String(n).padStart(w, c);

/** strftime, reading the UTC fields of `d`. */
export function formatDate(format, d) {
  const h = d.getUTCHours(), h12 = h % 12 || 12, ampm = h < 12 ? "AM" : "PM";
  const yday = Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000);
  const f = {
    a: () => DAYS[d.getUTCDay()].slice(0, 3), A: () => DAYS[d.getUTCDay()],
    b: () => MONTHS[d.getUTCMonth()].slice(0, 3), B: () => MONTHS[d.getUTCMonth()],
    c: () => go("%a %b %e %H:%M:%S %Y"), C: () => pad(Math.floor(d.getUTCFullYear() / 100)),
    d: () => pad(d.getUTCDate()), D: () => go("%m/%d/%y"), e: () => pad(d.getUTCDate(), 2, " "),
    F: () => go("%Y-%m-%d"), h: () => f.b(), H: () => pad(h), I: () => pad(h12), j: () => pad(yday + 1, 3),
    m: () => pad(d.getUTCMonth() + 1), M: () => pad(d.getUTCMinutes()), n: () => "\n", p: () => ampm,
    r: () => go("%I:%M:%S %p"), R: () => go("%H:%M"), S: () => pad(d.getUTCSeconds()), t: () => "\t",
    T: () => go("%H:%M:%S"), u: () => d.getUTCDay() || 7, w: () => d.getUTCDay(),
    U: () => pad(Math.floor((yday + 7 - d.getUTCDay()) / 7)), W: () => pad(Math.floor((yday + 7 - (d.getUTCDay() + 6) % 7) / 7)),
    x: () => go("%m/%d/%y"), X: () => go("%H:%M:%S"),
    y: () => pad(d.getUTCFullYear() % 100), Y: () => d.getUTCFullYear(), z: () => "+0000", Z: () => "", "%": () => "%",
  };
  const go = s => s.replace(/%(.)/g, (_, c) => f[c]());
  const bad = [...format.matchAll(/%(.?)/gs)].find(m => !f[m[1]]);
  return bad ? { error: bad[1] } : { text: go(format) };
}
