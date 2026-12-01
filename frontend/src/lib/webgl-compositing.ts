/**
 * In Gecko (including Zen), a transparent WebGL canvas can be presented as an
 * opaque black rectangle even though WebGL2 initialized and no context was
 * lost. Present the same WebGL scene through a 2D canvas on that engine.
 */
export function uses2dRobotPresentation(userAgent: string) {
  return /\bFirefox\/\d/.test(userAgent);
}

/** The mascot has a colored model surrounded by a transparent background. */
export function isVisibleRobotFrame(pixels: Uint8ClampedArray) {
  let colored = 0;
  let transparent = 0;
  for (let offset = 0; offset + 3 < pixels.length; offset += 4) {
    const alpha = pixels[offset + 3];
    if (alpha < 16) {
      transparent++;
    } else if (alpha >= 96) {
      const red = pixels[offset];
      const green = pixels[offset + 1];
      const blue = pixels[offset + 2];
      const max = Math.max(red, green, blue);
      if (max >= 48 && max - Math.min(red, green, blue) >= 12) colored++;
    }
    if (colored >= 3 && transparent >= 3) return true;
  }
  return false;
}
