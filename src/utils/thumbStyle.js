/**
 * Computes CSS background crop styles for an item thumbnail inside a 1600x900 figure cut-out.
 * @param {object} figure - Figure data entry with x, y, w, h, url.
 * @param {object} item - Item data entry with hx, hy, r.
 * @param {number} sizePx - Target square thumbnail diameter in design UI pixels (66 for chips, 60 for bag fly).
 * @param {number|null} scaleN - Numeric --n scale factor; if null, outputs calc(var(--n) * ...).
 */
export function getItemThumbStyle(figure, item, sizePx = 66, scaleN = null) {
  const ix = figure.x + item.hx * figure.w;
  const iy = figure.y + item.hy * figure.h;
  const diam = 2 * item.r * figure.w;
  const zoom = sizePx / diam;
  const bgW = 1600 * zoom;
  const bgH = 900 * zoom;
  const posX = sizePx / 2 - ix * zoom;
  const posY = sizePx / 2 - iy * zoom;

  const fmt = (v) =>
    scaleN === null ? `calc(var(--n) * ${v.toFixed(2)})` : `${(v * scaleN).toFixed(2)}px`;

  return {
    backgroundImage: `url("${figure.url}")`,
    backgroundSize: `${fmt(bgW)} ${fmt(bgH)}`,
    backgroundPosition: `${fmt(posX)} ${fmt(posY)}`,
    backgroundRepeat: 'no-repeat',
    backgroundColor: '#f2f2f2',
  };
}
