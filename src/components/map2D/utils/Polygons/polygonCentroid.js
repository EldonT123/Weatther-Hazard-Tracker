
export function getPolygonCentroid(coords) {
  let x = 0, y = 0, area = 0;
  for (let i = 0, j = coords.length - 1; i < coords.length; j = i++) {
    const [x0, y0] = coords[j];
    const [x1, y1] = coords[i];
    const a = x0 * y1 - x1 * y0;
    area += a;
    x += (x0 + x1) * a;
    y += (y0 + y1) * a;
  }
  area *= 0.5;
  return [x / (6 * area), y / (6 * area)];
}
