/** The lines of the strip under the hero banner, editable in Admin → Hero Banners. */
export const PROMISE_STRIP_SIZE = 3;
export const PROMISE_STRIP_MAX_LENGTH = 80;
export const DEFAULT_PROMISE_STRIP = [
  '100% Fresh, no preservatives',
  'Free delivery on orders over Rs. {amount}',
  'Open 24/7',
];

/**
 * The lines to show on the website. Empty lines are hidden. "{amount}" becomes the
 * free-delivery threshold; with no threshold that line falls back to "Fast doorstep delivery".
 */
export function promiseStripLines(lines: string[] | undefined, freeShippingThreshold: number): string[] {
  const source = Array.isArray(lines) ? lines : DEFAULT_PROMISE_STRIP;
  return source
    .map((line) => (typeof line === 'string' ? line.trim() : ''))
    .filter(Boolean)
    .map((line) => {
      if (!line.includes('{amount}')) return line;
      return freeShippingThreshold > 0
        ? line.split('{amount}').join(freeShippingThreshold.toLocaleString('en-US'))
        : 'Fast doorstep delivery';
    });
}
