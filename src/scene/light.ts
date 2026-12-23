/**
 * Daylight for the sea pictures: sunrise, day, sunset or night, by the sun's position
 * over the Haifa coast (computed locally, no network). People can also pick a fixed scene.
 * The choice is kept per device.
 */
export type LightMix = { from: number; to: number; mix: number };

const KEY = 'hanit-light';
const listeners = new Set<() => void>();

export function coastalLight(now = new Date()): LightMix {
  const { PI, sin, cos, acos } = Math;
  const rad = PI / 180;
  const year = now.getUTCFullYear();
  const g =
    (2 * PI * ((now.getTime() - Date.UTC(year, 0, 1)) / 86400000 - 0.5)) /
    ((Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86400000);
  const correction = 229.18 * (0.000075 + 0.001868 * cos(g) - 0.032077 * sin(g) - 0.014615 * cos(2 * g) - 0.040849 * sin(2 * g));
  const dec =
    0.006918 - 0.399912 * cos(g) + 0.070257 * sin(g) - 0.006758 * cos(2 * g) + 0.000907 * sin(2 * g) - 0.002697 * cos(3 * g) + 0.00148 * sin(3 * g);
  const lat = 32.82 * rad;
  const half = (4 * acos((cos(90.833 * rad) - sin(lat) * sin(dec)) / (cos(lat) * cos(dec)))) / rad;
  const t = (now.getTime() % 86400000) / 60000 + 4 * 34.99 + correction - 720;
  let current = 3;
  for (const [start, end, next] of [
    [-half - 60, -half - 20, 0],
    [-half + 45, -half + 105, 1],
    [half - 105, half - 45, 2],
    [half + 15, half + 60, 3],
  ]) {
    if (t <= start) break;
    if (t < end) {
      const f = (t - start) / (end - start);
      return { from: current, to: next, mix: f * f * (3 - 2 * f) };
    }
    current = next;
  }
  return { from: current, to: current, mix: 0 };
}

/** null = follow daylight automatically, 0..3 = fixed scene */
export function lightMode(): number | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === null || v === '' ? null : Number(v);
  } catch {
    return null;
  }
}

export function setLightMode(mode: number | null) {
  try {
    if (mode === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, String(mode));
  } catch {
    /* private mode */
  }
  listeners.forEach((f) => f());
}

export function boardLight(): LightMix {
  const mode = lightMode();
  return mode !== null && mode >= 0 && mode <= 3 ? { from: mode, to: mode, mix: 0 } : coastalLight();
}

/** The scene showing right now (0 sunrise, 1 day, 2 sunset, 3 night). */
export const activeLight = () => {
  const m = boardLight();
  return m.mix > 0.5 ? m.to : m.from;
};

export function onLightChange(f: () => void) {
  listeners.add(f);
  return () => listeners.delete(f);
}
