import type { ExpressionSpecification, LayerSpecification, StyleSpecification } from 'maplibre-gl';

// OpenFreeMap uses the OpenMapTiles schema. Keep the palette local so the game
// doesn't inherit visual changes from a remotely hosted basemap style.
const colors = {
  land: '#e5ddcb',
  residential: '#eae2d4',
  building: '#eee5d8',
  buildingOutline: '#cbbfac',
  park: '#aaca6b',
  wood: '#85ad50',
  grass: '#bbd77d',
  water: '#68c8e5',
  waterEdge: '#a5e5ee',
  road: '#fff7e8',
  mainRoad: '#fffdf5',
  roadCasing: '#d1c7b5',
  label: '#435354',
  mutedLabel: '#697371',
  halo: '#f5f0e5',
};

const name: ExpressionSpecification = ['coalesce', ['get', 'name:de'], ['get', 'name:latin'], ['get', 'name']];
const source = { source: 'openmaptiles' };
const labelPaint = {
  'text-color': colors.label,
  'text-halo-color': colors.halo,
  'text-halo-width': 1.5,
  'text-halo-blur': 0.5,
};

// Draw minor streets first, then larger roads; dark casings keep junctions and
// bridges readable without the yellow motorway colors of a navigation map.
const roads: LayerSpecification[] = [
  { id: 'paths', classes: ['path', 'track', 'service'], color: '#f3edda', minzoom: 13, width: [0.3, 1, 4] },
  { id: 'streets', classes: ['minor'], color: colors.road, minzoom: 11, width: [0.4, 1.6, 9] },
  { id: 'main-streets', classes: ['secondary', 'tertiary'], color: '#fff9ed', minzoom: 8, width: [0.7, 2.4, 12] },
  { id: 'arterial-roads', classes: ['primary', 'trunk', 'motorway'], color: colors.mainRoad, minzoom: 5, width: [1, 3.2, 15] },
].flatMap(({ id, classes, color, minzoom, width }): LayerSpecification[] => {
  const filter: ExpressionSpecification = ['all',
    ['==', ['geometry-type'], 'LineString'],
    ['match', ['get', 'class'], classes, true, false],
  ];
  return [
    {
      id: `${id}-casing`, type: 'line', ...source, 'source-layer': 'transportation', minzoom, filter,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': colors.roadCasing,
        'line-width': ['interpolate', ['exponential', 1.2], ['zoom'], 10, width[0] + 1, 14, width[1] + 1.5, 19, width[2] + 2],
      },
    },
    {
      id, type: 'line', ...source, 'source-layer': 'transportation', minzoom, filter,
      layout: { 'line-cap': 'round', 'line-join': 'round' },
      paint: {
        'line-color': color,
        'line-opacity': ['case', ['==', ['get', 'brunnel'], 'tunnel'], 0.45, 1],
        'line-width': ['interpolate', ['exponential', 1.2], ['zoom'], 10, width[0], 14, width[1], 19, width[2]],
      },
    },
  ];
});

export const gameMapStyle: StyleSpecification = {
  version: 8,
  name: 'Wo (b)ist? · Vienna Quest',
  light: { anchor: 'map', color: '#fffaf2', intensity: 0.3, position: [1.5, 210, 45] },
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    openmaptiles: {
      type: 'vector',
      url: 'https://tiles.openfreemap.org/planet',
      attribution: '<a href="https://openfreemap.org/" target="_blank">OpenFreeMap</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a> contributors',
    },
  },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': colors.land } },
    {
      id: 'residential', type: 'fill', ...source, 'source-layer': 'landuse',
      filter: ['match', ['get', 'class'], ['residential', 'commercial', 'industrial', 'retail'], true, false],
      paint: { 'fill-color': colors.residential, 'fill-opacity': 0.7 },
    },
    {
      id: 'landcover', type: 'fill', ...source, 'source-layer': 'landcover',
      paint: {
        'fill-color': ['match', ['get', 'class'], 'wood', colors.wood, 'grass', colors.grass, 'sand', '#ead8a8', colors.land],
        'fill-opacity': 0.75,
      },
    },
    {
      id: 'green-landuse', type: 'fill', ...source, 'source-layer': 'landuse',
      filter: ['match', ['get', 'class'], ['cemetery', 'recreation_ground', 'pitch', 'garden'], true, false],
      paint: { 'fill-color': colors.park },
    },
    {
      id: 'parks', type: 'fill', ...source, 'source-layer': 'park',
      paint: { 'fill-color': colors.park, 'fill-outline-color': '#9dbb64' },
    },
    {
      id: 'water', type: 'fill', ...source, 'source-layer': 'water',
      paint: { 'fill-color': colors.water, 'fill-outline-color': colors.waterEdge },
    },
    {
      id: 'waterways', type: 'line', ...source, 'source-layer': 'waterway',
      paint: { 'line-color': colors.water, 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.6, 16, 3] },
    },
    {
      id: 'buildings', type: 'fill', ...source, 'source-layer': 'building', minzoom: 13,
      paint: {
        'fill-color': colors.building, 'fill-outline-color': colors.buildingOutline,
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0.35, 15, 0.9],
      },
    },
    ...roads,
    {
      id: 'railways', type: 'line', ...source, 'source-layer': 'transportation', minzoom: 12,
      filter: ['==', ['get', 'class'], 'rail'],
      paint: { 'line-color': '#a5a08c', 'line-opacity': 0.5, 'line-dasharray': [3, 2], 'line-width': 1 },
    },
    {
      id: 'administrative-boundaries', type: 'line', ...source, 'source-layer': 'boundary',
      filter: ['all', ['<=', ['get', 'admin_level'], 8], ['!=', ['get', 'maritime'], 1]],
      paint: { 'line-color': '#949e85', 'line-opacity': 0.4, 'line-dasharray': [4, 3], 'line-width': 1 },
    },
    {
      id: 'context-buildings', type: 'fill-extrusion', ...source, 'source-layer': 'building', minzoom: 14,
      filter: ['!=', ['get', 'hide_3d'], true],
      paint: {
        'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 10], 0, '#fbf3e7', 25, '#f1e7db', 60, '#e8dbce'],
        'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 14, 0, 14.5, ['coalesce', ['get', 'render_height'], 10]],
        'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
        'fill-extrusion-opacity': 1,
      },
    },
    // Text layers follow geometry so buildings and roads never cover a label.
    {
      id: 'water-labels', type: 'symbol', ...source, 'source-layer': 'water_name',
      layout: { 'text-field': name, 'text-font': ['Noto Sans Italic'], 'text-size': 12, 'text-letter-spacing': 0.08 },
      paint: { ...labelPaint, 'text-color': '#247c98' },
    },
    {
      id: 'street-labels', type: 'symbol', ...source, 'source-layer': 'transportation_name', minzoom: 16,
      layout: {
        'symbol-placement': 'line', 'text-field': name, 'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 13, 10, 17, 12],
      },
      paint: { ...labelPaint, 'text-color': colors.mutedLabel },
    },
    {
      id: 'landmark-labels', type: 'symbol', ...source, 'source-layer': 'poi', minzoom: 16,
      filter: ['match', ['get', 'class'], ['attraction', 'museum', 'castle', 'park', 'rail'], true, false],
      layout: { 'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': 11, 'text-max-width': 8 },
      paint: { ...labelPaint, 'text-color': '#5b7541' },
    },
    {
      id: 'neighborhood-labels', type: 'symbol', ...source, 'source-layer': 'place', minzoom: 10, maxzoom: 15.5,
      filter: ['match', ['get', 'class'], ['suburb', 'quarter', 'neighbourhood'], true, false],
      layout: {
        'text-field': name, 'text-font': ['Noto Sans Regular'], 'text-size': 11,
        'text-letter-spacing': 0.12, 'text-transform': 'uppercase', 'text-max-width': 10,
      },
      paint: { ...labelPaint, 'text-color': colors.mutedLabel },
    },
    {
      id: 'city-labels', type: 'symbol', ...source, 'source-layer': 'place', maxzoom: 14,
      filter: ['match', ['get', 'class'], ['city', 'town', 'village'], true, false],
      layout: {
        'text-field': name, 'text-font': ['Noto Sans Bold'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 5, 12, 12, 22, 16, 26],
      },
      paint: { ...labelPaint, 'text-color': '#283c40', 'text-halo-width': 2 },
    },
  ],
};
