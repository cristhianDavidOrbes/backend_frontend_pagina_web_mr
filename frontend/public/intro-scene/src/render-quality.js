/** Conservative initial GPU budgets; no device fingerprint or extra dependency. */
export function renderQuality({ width, height, pixelRatio = 1, coarse = false, memory, cores, softwareComposition = false, level = 0 }) {
  const mobile = coarse || Math.min(width, height) < 700;
  const modest = (Number.isFinite(memory) && memory <= 4) || (Number.isFinite(cores) && cores <= 4);
  const basePixels = modest ? 320000 : softwareComposition && mobile ? 500000 : mobile ? 650000 : softwareComposition ? 1250000 : 2100000;
  const cap = modest ? .9 : softwareComposition && mobile ? 1 : mobile ? 1.15 : softwareComposition ? 1.1 : 1.5;
  const scale = level >= 2 ? .6 : level === 1 ? .8 : 1;
  const pixels = Math.round(basePixels * scale * scale);
  const ratio = scale * Math.min(Math.max(.1, pixelRatio), cap, Math.sqrt(basePixels / Math.max(1, width * height)));
  const shadowInterval = level >= 2 ? .125 : level === 1 || modest ? 1 / 14 : mobile || softwareComposition ? 1 / 20 : 0;
  const shadowCap = level >= 2 ? 512 : level === 1 ? 1024 : 2048;
  const shadowSize = Math.min(shadowCap, modest || (softwareComposition && mobile) ? 512 : mobile || softwareComposition ? 1024 : 2048);
  return { ratio, pixels, shadowSize, shadowInterval, antialias: !modest && !mobile, mobile, modest };
}

/** Sustain pressure before stepping down; never oscillate during the 20 s intro. */
export function createFrameBudget() {
  let level = 0;
  let pressure = 0;
  return {
    get level() { return level; },
    sample({ cost, gap }) {
      if (level === 2) return false;
      // Very large timer gaps can mean a hidden tab or a stalled audio clock.
      const late = Number.isFinite(gap) && gap >= 49 && gap < 250;
      pressure = cost >= 25 || late ? pressure + 1 : Math.max(0, pressure - 1);
      if (pressure < 7) return false;
      pressure = 0;
      level++;
      return true;
    },
    reset() { pressure = 0; },
  };
}
