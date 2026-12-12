import type { FeatureCollection } from 'geojson';
import { useEffect, useRef } from 'react';
import {
  GeoJSONSource,
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  setWorkerUrl,
  type LngLatLike,
  type MapMouseEvent,
} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { LngLat } from '../../../shared/socket-events.ts';
import { circlePolygon } from '../lib/geo.ts';

// MapLibre 6 sucht seinen Worker neben der eigenen Datei. Vite bündelt MapLibre um,
// dort gibt es die Datei nicht und es bleibt bei einer grauen Fläche. Daher die URL explizit setzen.
setWorkerUrl(maplibreWorkerUrl);

const VIENNA_CENTER: LngLatLike = [16.3738, 48.2082];
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const AREA_SOURCE = 'areas';

export type PointVariant =
  | 'own'
  | 'other'
  | 'eliminated'
  | 'hiding-spot'
  | 'guess-hit'
  | 'guess-miss'
  | 'thermometer'
  | 'thermometer-closer';

/** Punkt auf der Karte mit Beschriftung */
export interface MapPoint {
  key: string;
  position: LngLat;
  label: string;
  variant: PointVariant;
  /** Blasser dargestellt, z. B. eine veraltete Antwort */
  faded?: boolean;
}

export type AreaVariant = 'miss' | 'radar-within' | 'radar-outside';

/** Kreisfläche mit echtem Radius, z. B. ein Fehltipp oder eine Radar-Antwort */
export interface MapArea {
  center: LngLat;
  radiusMeters: number;
  variant: AreaVariant;
  faded?: boolean;
}

const AREA_COLORS: Record<AreaVariant, string> = {
  miss: '#b3261e',
  'radar-within': '#2f9e44',
  'radar-outside': '#868e96',
};

interface GameMapProps {
  points: MapPoint[];
  areas: MapArea[];
  /** Gesetzt heißt: Der nächste Tipp auf die Karte wählt einen Punkt aus */
  onPick: ((lngLat: LngLat) => void) | null;
}

function toFeatureCollection(areas: MapArea[]): FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: areas.map((area) => ({
      type: 'Feature',
      properties: { color: AREA_COLORS[area.variant], opacity: area.faded ? 0.3 : 1 },
      geometry: circlePolygon(area.center, area.radiusMeters),
    })),
  };
}

function createMarkerElement({ label, variant, faded }: MapPoint): HTMLElement {
  const element = document.createElement('div');
  element.className = `map-marker map-marker--${variant}${faded ? ' map-marker--faded' : ''}`;

  const text = document.createElement('span');
  text.className = 'map-marker-label';
  text.textContent = label;
  element.append(text);

  return element;
}

export default function GameMap({ points, areas, onPick }: GameMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  // Flächen können sich ändern, bevor der Kartenstil geladen ist; beim Laden gilt der neueste Stand
  const areasRef = useRef(areas);

  useEffect(() => {
    if (!containerRef.current) return;

    const map = new MapLibreMap({
      container: containerRef.current,
      style: MAP_STYLE,
      center: VIENNA_CENTER,
      zoom: 12,
    });
    map.addControl(new NavigationControl(), 'top-right');
    map.on('load', () => {
      map.addSource(AREA_SOURCE, { type: 'geojson', data: toFeatureCollection(areasRef.current) });
      map.addLayer({
        id: 'areas-fill',
        type: 'fill',
        source: AREA_SOURCE,
        paint: { 'fill-color': ['get', 'color'], 'fill-opacity': ['*', 0.15, ['get', 'opacity']] },
      });
      map.addLayer({
        id: 'areas-outline',
        type: 'line',
        source: AREA_SOURCE,
        paint: { 'line-color': ['get', 'color'], 'line-width': 2, 'line-opacity': ['get', 'opacity'] },
      });
    });
    mapRef.current = map;

    return () => {
      mapRef.current = null;
      map.remove();
    };
  }, []);

  useEffect(() => {
    areasRef.current = areas;
    void mapRef.current?.getSource<GeoJSONSource>(AREA_SOURCE)?.setData(toFeatureCollection(areas));
  }, [areas]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !onPick) return;

    const onClick = (event: MapMouseEvent) => onPick({ lng: event.lngLat.lng, lat: event.lngLat.lat });
    map.on('click', onClick);
    map.getCanvas().style.cursor = 'crosshair';

    return () => {
      map.off('click', onClick);
      map.getCanvas().style.cursor = '';
    };
  }, [onPick]);

  // Marker bei jeder Änderung neu aufbauen; bei wenigen Punkten reicht das
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const markers = points.map((point) =>
      new Marker({ element: createMarkerElement(point) }).setLngLat(point.position).addTo(map),
    );
    return () => markers.forEach((marker) => marker.remove());
  }, [points]);

  return <div ref={containerRef} className="game-map" />;
}
