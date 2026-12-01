/**
 * In Gecko (including Zen), a transparent WebGL canvas can be presented as an
 * opaque black rectangle even though WebGL2 initialized and no context was
 * lost. Keep decorative surfaces on their DOM/SVG rendering path there.
 */
export function needsCanvasCompositingFallback(userAgent: string) {
  return /\bFirefox\/\d/.test(userAgent);
}
