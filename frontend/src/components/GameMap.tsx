import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { FeatureCollection } from 'geojson';
import { circlePolygon } from '../lib/geo.ts';
import { AttributionControl, GeoJSONSource, Marker, type MapMouseEvent, Map as MapLibreMap, NavigationControl, setWorkerUrl, type LngLatLike } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { LngLat, LobbyState } from '../../../shared/socket-events.ts';
import './MapMarkers.css';
import './GameMap.css';
import StatusMessage from './StatusMessage.tsx';
import { gameMapStyle } from '../lib/map-style.ts';
import { VIENNA_ATTRIBUTION, VIENNA_MAX_BOUNDS, viennaMask, viennaOutline } from '../lib/vienna.ts';

setWorkerUrl(maplibreWorkerUrl);
const VIENNA_CENTER: LngLatLike = [16.3738, 48.2082];
const AREA_SOURCE = 'areas';
/** Wie MAX_LIVES in backend/src/lobby/lobbies.ts */
const MAX_LIVES = 3;

export type PointVariant =
  | 'own'
  | 'other'
  | 'eliminated'
  | 'hiding-spot'
  | 'guess-hit'
  | 'guess-miss'
  | 'thermometer'
  | 'thermometer-closer'
  | 'poi';

/** Punkt auf der Karte mit Beschriftung */
export interface MapPoint {
  key: string;
  position: LngLat;
  label: string;
  variant: PointVariant;
  /** Blasser dargestellt, z. B. eine veraltete Antwort */
  faded?: boolean;
  /** Per Drag and Drop verschiebbar; das Ergebnis geht mit `key` an onPointMove */
  draggable?: boolean;
}

export type AreaVariant = 'miss' | 'radar-within' | 'radar-outside' | 'preview';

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
  // Kein Versteck im Radius: rot, Treffer im Radius: grün
  'radar-outside': '#e03131',
  preview: '#1f6feb',
};


const icons: Record<string, ReactNode> = {
  menu: <path d="M4 6h16M4 12h16M4 18h16" />,
  close: <path d="m6 6 12 12M6 18 18 6" />,
  pin: <><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
  people: <><circle cx="9" cy="7" r="3" /><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 4a3 3 0 0 1 0 6M18 13a5 5 0 0 1 3 5v3" /></>,
  layers: <><path d="m2 8 10-6 10 6-10 6L2 8Z" /><path d="m2 13 10 6 10-6M2 18l10 6 10-6" /></>,
  leave: <><path d="M10 4H4v16h6M10 12h11m-5-5 5 5-5 5" /></>,
};
function Icon({ name }: { name: string }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[name]}</svg>;
}
function cityZoom(container: HTMLElement) {
  return Math.min(17.1, 16 + Math.log2(Math.max(300, Math.min(container.clientWidth, container.clientHeight)) / 600));
}
function motionDuration(duration: number) {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : duration;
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

  element.setAttribute('role', 'img');
  element.setAttribute('aria-label', label);
  element.title = label;
  const badge = document.createElement('span');
  badge.className = 'map-marker-badge';
  badge.setAttribute('aria-hidden', 'true');
  const symbols: Partial<Record<PointVariant, string>> = {
    'hiding-spot': '⌂', 'guess-hit': '✓', 'guess-miss': '×', eliminated: '×',
  };
  badge.textContent = symbols[variant] ?? (variant.startsWith('thermometer') ? label : label.slice(0, 1).toUpperCase());
  element.append(badge);

  const text = document.createElement('span');
  text.className = 'map-marker-label';
  text.textContent = label;
  element.append(text);

  return element;
}

interface GameMapProps {
  points: MapPoint[];
  areas: MapArea[];
  onPick: ((lngLat: LngLat) => void) | null;
  lobby: LobbyState;
  playerId: string;
  onLeave: () => void;
  /** Ein verschiebbarer Punkt wird gerade gezogen */
  onPointMoveStart: (key: string) => void;
  /** Losgelassen; bei false springt der Marker an seine alte Stelle zurück */
  onPointMove: (key: string, position: LngLat) => Promise<boolean>;
  /** Die Karte fliegt hierhin, sobald sich der Punkt ändert, z. B. zu einem in einer Frage gewählten Ort */
  focus?: LngLat | null;
}
export default function GameMap({ lobby, playerId, onLeave, points, areas, onPick, onPointMoveStart, onPointMove, focus }: GameMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const areasRef = useRef(areas);
  const markersRef = useRef(new Map<string, { marker: Marker; dragging: boolean; position: LngLat }>());
  const pointMoveRef = useRef(onPointMove);
  const pointMoveStartRef = useRef(onPointMoveStart);
  pointMoveRef.current = onPointMove;
  pointMoveStartRef.current = onPointMoveStart;
  const closeRef = useRef<HTMLButtonElement>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [isometric, setIsometric] = useState(true);
  const [panel, setPanel] = useState<'menu' | 'players' | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    setLoading(true);
    setLoadError(false);
    const map = new MapLibreMap({
      container: containerRef.current,
      style: gameMapStyle,
      center: VIENNA_CENTER,
      zoom: cityZoom(containerRef.current),
      pitch: 55,
      bearing: -35,
      // Gespielt wird nur in Wien: nicht weiter weg verschieben oder herauszoomen
      maxBounds: VIENNA_MAX_BOUNDS,
      minZoom: 9,
      maxZoom: 19,
      maxPitch: 65,
      attributionControl: false,
      locale: {
        'NavigationControl.ZoomIn': 'Vergrößern',
        'NavigationControl.ZoomOut': 'Verkleinern',
        'AttributionControl.ToggleAttribution': 'Quellenangaben anzeigen',
        'AttributionControl.MapFeedback': 'Kartenfehler melden',
      },
    });
    mapRef.current = map;
    map.addControl(new NavigationControl({ showCompass: false }), 'bottom-right');
    map.addControl(new AttributionControl({ compact: true }), 'bottom-left');
    map.getCanvas().setAttribute('aria-label', 'Interaktive isometrische Karte von Wien');
    map.on('load', () => {
      setLoading(false);
      setLoadError(false);
      const updateView = () => setIsometric(map.getPitch() > 15);
      map.on('moveend', updateView);
      updateView();
      // Alles außerhalb Wiens grau überdecken, die Stadtgrenze als Linie; liegt über Straßen und Beschriftungen
      map.addSource('vienna-mask', { type: 'geojson', data: viennaMask, attribution: VIENNA_ATTRIBUTION });
      map.addLayer({ id: 'vienna-mask', type: 'fill', source: 'vienna-mask', paint: { 'fill-color': '#d9dde1', 'fill-opacity': 0.7 } });
      map.addSource('vienna-outline', { type: 'geojson', data: viennaOutline });
      map.addLayer({
        id: 'vienna-outline',
        type: 'line',
        source: 'vienna-outline',
        paint: { 'line-color': '#172431', 'line-width': 1.2, 'line-opacity': 0.6 },
      });
      // Kreise (Tipps, Antworten) danach, damit sie über der Maske liegen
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
    map.on('error', () => { setLoading(false); setLoadError(true); });
    const observer = new ResizeObserver(() => map.resize());
    observer.observe(containerRef.current);
    return () => {
      for (const entry of markersRef.current.values()) entry.marker.remove();
      markersRef.current.clear();
      observer.disconnect();
      mapRef.current = null;
      map.remove();
    };
  }, [attempt]);

  useEffect(() => {
    if (!panel) return;
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setPanel(null); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); if (previous?.isConnected) previous.focus(); };
  }, [panel]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focus || loading) return;
    map.flyTo({ center: [focus.lng, focus.lat], zoom: Math.max(map.getZoom(), 15), duration: motionDuration(800) });
    // Nur bei neuen Koordinaten fliegen, nicht bei jedem neuen Objekt
  }, [focus?.lng, focus?.lat, loading]);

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
  }, [onPick, loading, attempt]);

  // Marker nach Schlüssel behalten, damit Updates anderer Spieler einen
  // gerade gezogenen eigenen Marker nicht entfernen.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const currentKeys = new Set(points.map((point) => point.key));
    for (const [key, entry] of markersRef.current) {
      if (!currentKeys.has(key)) { entry.marker.remove(); markersRef.current.delete(key); }
    }
    for (const point of points) {
      let entry = markersRef.current.get(point.key);
      const draggable = point.draggable === true;
      if (!entry) {
        const element = createMarkerElement(point);
        const marker = new Marker({ element, draggable }).setLngLat(point.position).addTo(map);
        const created = { marker, dragging: false, position: point.position };
        entry = created;
        markersRef.current.set(point.key, created);
        if (draggable) {
          marker.on('dragstart', () => {
            created.dragging = true;
            element.style.cursor = 'grabbing';
            pointMoveStartRef.current(point.key);
          });
          marker.on('dragend', async () => {
            created.dragging = false;
            element.style.cursor = 'grab';
            const { lng, lat } = marker.getLngLat();
            const saved = await pointMoveRef.current(point.key, { lng, lat });
            if (!saved && markersRef.current.get(point.key) === created) marker.setLngLat(created.position);
          });
        }
      }
      entry.position = point.position;
      if (!entry.dragging) {
        entry.marker.setDraggable(draggable);
        entry.marker.setLngLat(point.position);
        const fresh = createMarkerElement(point);
        const element = entry.marker.getElement();
        const nativeClasses = Array.from(element.classList).filter((name) => name.startsWith('maplibregl-'));
        element.className = [fresh.className, ...nativeClasses].join(' ');
        element.replaceChildren(...Array.from(fresh.childNodes));
        element.setAttribute('aria-label', point.label);
        element.title = draggable ? `${point.label} · Zum Verschieben ziehen` : point.label;
        if (draggable) element.style.cursor = 'grab';
      }
    }
  }, [points, loading, attempt]);


  function togglePerspective() {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ pitch: isometric ? 0 : 55, bearing: isometric ? 0 : -35,
      zoom: isometric ? map.getZoom() : Math.max(15, map.getZoom()), duration: motionDuration(650) });
  }
  function togglePanel(next: typeof panel) { setPanel((current) => current === next ? null : next); }
  const lives = lobby.players.find((player) => player.id === playerId)?.lives ?? 0;
  const drawerTitle = panel === 'players' ? 'Mit dir unterwegs' : 'Dein Stadtspiel';

  return (
    <section className="game-map-screen" aria-label="Spielkarte von Wien">
      <div ref={containerRef} className="game-map" />
      <div className="map-vignette" aria-hidden="true" />
      <header className="map-hud">
        <button className="map-icon-button map-menu-button" onClick={() => togglePanel('menu')} aria-label="Spielmenü öffnen" aria-expanded={panel === 'menu'} aria-controls="map-drawer"><Icon name="menu" /></button>
        <div className="map-session">
          <div className="map-brand"><Icon name="pin" /><span>Wo (b)ist?</span></div>
          <span className="map-lives" aria-label={`${lives} von ${MAX_LIVES} Leben`}>
            {Array.from({ length: MAX_LIVES }, (_, index) => (
              <span key={index} aria-hidden="true" className={index < lives ? '' : 'life-empty'}>♥</span>
            ))}
          </span>
        </div>
        <div className="map-hud-actions">
          <button className="map-players-button" onClick={() => togglePanel('players')} aria-label={`${lobby.players.length} Spieler*innen anzeigen`} aria-expanded={panel === 'players'} aria-controls="map-drawer"><Icon name="people" /><span>{lobby.players.length}</span></button>
        </div>
      </header>

      {panel && (
        <aside id="map-drawer" className={`map-drawer map-drawer--${panel}`} role="dialog" aria-labelledby="map-drawer-title">
          <div className="map-drawer-heading"><div><span className="map-eyebrow">WO (B)IST?</span><h2 id="map-drawer-title">{drawerTitle}</h2></div><button ref={closeRef} className="map-close-button" onClick={() => setPanel(null)} aria-label="Fenster schließen"><Icon name="close" /></button></div>
          {panel === 'menu' && <>
            <p>Entdecke Wien aus einer neuen Perspektive.</p>
            <button className="map-drawer-action" onClick={onLeave}><Icon name="leave" />Lobby verlassen</button>
          </>}
          {panel === 'players' && <>
            <p>{lobby.players.length} {lobby.players.length === 1 ? 'Person ist' : 'Personen sind'} in dieser Lobby.</p>
            <ul className="map-roster">{lobby.players.map((player, index) => <li key={player.id}><span className={`map-avatar map-avatar--${index % 4}`}>{player.name.slice(0, 1).toUpperCase()}</span><div className="map-roster-person"><strong>{player.name}</strong><small>{player.eliminated ? 'Ausgeschieden' : lobby.status === 'hiding' ? player.hasHidingSpot ? 'Versteck gewählt' : 'Wählt ein Versteck' : `${player.lives} Leben`}</small></div>{player.id === playerId && <span className="map-you">Du</span>}</li>)}</ul>
          </>}
        </aside>
      )}

      <div className="map-tools" aria-label="Kartenansicht steuern">
        <button className={`map-icon-button${isometric ? ' is-active' : ''}`} onClick={togglePerspective} aria-label={isometric ? 'Zur flachen Karte wechseln' : 'Zur isometrischen Ansicht wechseln'} title={isometric ? 'Flache Karte' : 'Isometrische Ansicht'}><Icon name="layers" /><span className="map-tool-badge">{isometric ? '3D' : '2D'}</span></button>
      </div>
      <p className="map-gesture-hint">Drehen & neigen mit Rechtsklick + Ziehen</p>
      {loading && <div className="map-feedback"><StatusMessage tone="loading">Dein Stadtplan wird geladen …</StatusMessage></div>}
      {loadError && <div className="map-feedback"><StatusMessage tone="error"><strong>Die Karte konnte nicht vollständig geladen werden.</strong><p>Prüfe deine Verbindung und lade die Karte erneut.</p><button onClick={() => setAttempt((current) => current + 1)}>Erneut laden</button></StatusMessage></div>}
    </section>
  );
}
