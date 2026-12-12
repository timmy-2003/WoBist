import { MercatorCoordinate, type Map as MapLibreMap } from 'maplibre-gl';
import type { Position } from 'geojson';
import { createMeshLayer } from './mesh-layer.ts';

type Point = [number, number, number];
// These are illustrative trees placed inside mapped park polygons, not tree
// cadastre records. Keep their placement stable as the camera moves.
const GRID_SCALE = MercatorCoordinate.fromLngLat([16.37, 48.21]).meterInMercatorCoordinateUnits();
const TREE_LAYER = 'illustrated-park-trees';

function insideRing(x: number, y: number, ring: Position[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function insidePark(x: number, y: number, rings: Position[][]): boolean {
  return insideRing(x, y, rings[0]) && !rings.slice(1).some((ring) => insideRing(x, y, ring));
}
function treeMesh(trees: { x: number; y: number; seed: number }[]): Float32Array {
  const vertices: number[] = [];
  function face(a: Point, b: Point, c: Point, color: number[], shade: number) {
    for (const point of [a, b, c]) vertices.push(...point, ...color.map((channel) => channel * shade));
  }
  for (const { x, y, seed } of trees) {
    const height = 8 + seed % 4;
    const radius = 3 + seed % 3 * 0.3;
    const color = [[0.59, 0.74, 0.13], [0.45, 0.63, 0.09], [0.69, 0.8, 0.16]][seed % 3];
    const ring = (i: number, r: number, z: number): Point => [x + Math.cos(i * Math.PI / 3) * r, y + Math.sin(i * Math.PI / 3) * r, z];
    for (let i = 0; i < 6; i++) {
      const a = ring(i, radius * 0.75, height * 0.4), b = ring(i + 1, radius * 0.75, height * 0.4);
      const c = ring(i + 1, radius, height * 0.7), d = ring(i, radius, height * 0.7);
      const shade = 0.75 + 0.22 * Math.max(0, Math.cos(i * Math.PI / 3 - 1));
      face([x, y, 2.7], b, a, color, shade * 0.8);
      face(a, b, c, color, shade);
      face(a, c, d, color, shade * 0.93);
      face(d, c, [x + 0.5, y - 0.3, height], color, Math.min(1, shade + 0.07));
      const ta = ring(i, 0.4, 0.1), tb = ring(i + 1, 0.4, 0.1);
      const tc = ring(i + 1, 0.3, 3.5), td = ring(i, 0.3, 3.5);
      face(ta, tb, tc, [0.42, 0.32, 0.19], shade);
      face(ta, tc, td, [0.42, 0.32, 0.19], shade);
    }
  }
  return new Float32Array(vertices);
}

export function createParkTrees(map: MapLibreMap) {
  let enabled = true, disposed = false, previousKey = '';
  function remove() { if (map.getLayer(TREE_LAYER)) map.removeLayer(TREE_LAYER); }
  function refresh() {
    if (disposed || !enabled) return;
    if (map.getZoom() < 15) { remove(); previousKey = ''; return; }
    const features = map.queryRenderedFeatures({ layers: ['parks', 'green-landuse', 'landcover'] });
    const center = map.getCenter();
    const key = `${center.lng.toFixed(4)}:${center.lat.toFixed(4)}:${map.getZoom().toFixed(1)}:${map.getBearing().toFixed(0)}:${features.length}`;
    if (previousKey === key) return;
    previousKey = key;
    const origin = MercatorCoordinate.fromLngLat(center);
    const scale = origin.meterInMercatorCoordinateUnits();
    const range = 500 * scale, step = 25 * GRID_SCALE;
    const trees: { x: number; y: number; seed: number }[] = [];
    const seen = new Set<string>();
    for (const feature of features) {
      if (trees.length >= 180) break;
      if (feature.properties?.class === 'pitch') continue;
      if (feature.layer.id === 'landcover' && !['wood', 'grass'].includes(feature.properties?.class)) continue;
      const geometry = feature.geometry;
      const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
      for (const polygon of polygons) {
        const rings = polygon.map((ring) => ring.map((point) => {
          const projected = MercatorCoordinate.fromLngLat([point[0], point[1]]);
          return [projected.x, projected.y];
        }));
        const outer = rings[0];
        if (!outer?.length) continue;
        const xmin = Math.max(origin.x - range, Math.min(...outer.map((p) => p[0])));
        const xmax = Math.min(origin.x + range, Math.max(...outer.map((p) => p[0])));
        const ymin = Math.max(origin.y - range, Math.min(...outer.map((p) => p[1])));
        const ymax = Math.min(origin.y + range, Math.max(...outer.map((p) => p[1])));
        for (let gx = Math.ceil(xmin / step); gx * step < xmax && trees.length < 180; gx++) {
          for (let gy = Math.ceil(ymin / step); gy * step < ymax && trees.length < 180; gy++) {
            const cell = `${gx}:${gy}`;
            if (seen.has(cell)) continue;
            const seed = Math.abs((Math.imul(gx, 73856093) ^ Math.imul(gy, 19349663)) >>> 0);
            const x = gx * step + (seed % 7 - 3) * GRID_SCALE;
            const y = gy * step + (seed % 5 - 2) * GRID_SCALE;
            const margin = 4 * GRID_SCALE;
            if (![[-margin, 0], [margin, 0], [0, -margin], [0, margin]].every(([dx, dy]) => insidePark(x + dx, y + dy, rings))) continue;
            seen.add(cell);
            trees.push({ x: (x - origin.x) / scale, y: -(y - origin.y) / scale, seed });
          }
        }
      }
    }
    remove();
    if (trees.length) map.addLayer(createMeshLayer({ id: TREE_LAYER, center: [center.lng, center.lat], mesh: treeMesh(trees), minZoom: 15 }));
  }
  map.on('idle', refresh);
  return {
    setEnabled(value: boolean) { enabled = value; previousKey = ''; if (!enabled) remove(); else refresh(); },
    dispose() { disposed = true; map.off('idle', refresh); remove(); },
  };
}
