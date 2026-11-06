/**
 * Área de um polígono em hectares a partir de coordenadas [lat, lng].
 * Projeção equiretangular local + fórmula de Gauss (shoelace). Para áreas de
 * até algumas dezenas de km² o erro é desprezível frente à incerteza dos dados.
 */
export function polygonAreaHa(coords: [number, number][]): number {
  if (coords.length < 3) return 0;
  const lat0 = coords.reduce((s, c) => s + c[0], 0) / coords.length;
  const lng0 = coords.reduce((s, c) => s + c[1], 0) / coords.length;
  const mPerDegLat = 111_132;
  const mPerDegLng = 111_320 * Math.cos((lat0 * Math.PI) / 180);
  const pts = coords.map(
    ([lat, lng]) => [(lng - lng0) * mPerDegLng, (lat - lat0) * mPerDegLat] as const,
  );
  let sum = 0;
  for (let i = 0; i < pts.length; i++) {
    const [x1, y1] = pts[i]!;
    const [x2, y2] = pts[(i + 1) % pts.length]!;
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum) / 2 / 10_000;
}
