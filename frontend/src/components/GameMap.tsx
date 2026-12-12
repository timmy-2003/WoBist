import { useEffect, useRef, useState } from 'react';
import {
  Map as MapLibreMap,
  Marker,
  NavigationControl,
  setWorkerUrl,
  type LngLatLike,
  type MapMouseEvent,
} from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import type { LngLat, Player } from '../../../shared/socket-events.ts';

// MapLibre 6 sucht seinen Worker neben der eigenen Datei. Vite bündelt MapLibre um,
// dort gibt es die Datei nicht und es bleibt bei einer grauen Fläche. Daher die URL explizit setzen.
setWorkerUrl(maplibreWorkerUrl);

const VIENNA_CENTER: LngLatLike = [16.3738, 48.2082];
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

type PlacementTarget = 'hidingSpot' | 'position';

const PLACEMENT_LABELS: Record<PlacementTarget, string> = {
  hidingSpot: 'dein Versteck',
  position: 'deine Position',
};

interface GameMapProps {
  /** Versteckphase oder Suchphase */
  status: 'hiding' | 'running';
  players: Player[];
  playerId: string;
  hidingSpot: LngLat | null;
  /** Liefern eine Fehlermeldung oder null bei Erfolg */
  onSetPosition: (position: LngLat) => Promise<string | null>;
  onSetHidingSpot: (hidingSpot: LngLat) => Promise<string | null>;
}

function createMarkerElement(label: string, variant: 'own' | 'other' | 'hiding-spot'): HTMLElement {
  const element = document.createElement('div');
  element.className = `map-marker map-marker--${variant}`;

  const text = document.createElement('span');
  text.className = 'map-marker-label';
  text.textContent = label;
  element.append(text);

  return element;
}

function phaseText(status: GameMapProps['status'], players: Player[], hidingSpot: LngLat | null): string {
  if (status === 'running') {
    const remaining = players.filter((player) => !player.eliminated).length;
    return `Suchphase · ${remaining} von ${players.length} noch unentdeckt`;
  }

  const hidden = players.filter((player) => player.hasHidingSpot).length;
  const progress = `${hidden} von ${players.length} versteckt`;
  return hidingSpot ? `Warte auf die anderen · ${progress}` : `Versteckphase · Wähle dein Versteck · ${progress}`;
}

export default function GameMap({
  status,
  players,
  playerId,
  hidingSpot,
  onSetPosition,
  onSetHidingSpot,
}: GameMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [placing, setPlacing] = useState<PlacementTarget | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const map = new MapLibreMap({
      container: containerRef.current,
      style: MAP_STYLE,
      center: VIENNA_CENTER,
      zoom: 12,
    });
    map.addControl(new NavigationControl(), 'top-right');
    mapRef.current = map;

    return () => {
      mapRef.current = null;
      map.remove();
    };
  }, []);

  const place = async (target: PlacementTarget, lngLat: LngLat) => {
    setPlacing(null);
    setError(target === 'hidingSpot' ? await onSetHidingSpot(lngLat) : await onSetPosition(lngLat));
  };

  // Im Setz-Modus setzt der nächste Tipp auf die Karte den Punkt.
  // Ohne Abhängigkeitsliste, damit der Handler immer die aktuellen Props verwendet.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !placing) return;

    const onClick = (event: MapMouseEvent) => void place(placing, { lng: event.lngLat.lng, lat: event.lngLat.lat });
    map.on('click', onClick);
    map.getCanvas().style.cursor = 'crosshair';

    return () => {
      map.off('click', onClick);
      map.getCanvas().style.cursor = '';
    };
  });

  // Marker bei jeder Änderung neu aufbauen; bei wenigen Spieler*innen reicht das
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const markers: Marker[] = [];
    for (const player of players) {
      if (!player.position) continue;
      const variant = player.id === playerId ? 'own' : 'other';
      markers.push(
        new Marker({ element: createMarkerElement(player.name, variant) }).setLngLat(player.position).addTo(map),
      );
    }
    if (hidingSpot) {
      markers.push(
        new Marker({ element: createMarkerElement('Dein Versteck', 'hiding-spot') }).setLngLat(hidingSpot).addTo(map),
      );
    }

    return () => markers.forEach((marker) => marker.remove());
  }, [players, playerId, hidingSpot]);

  // Endet die Versteckphase, während man gerade ein Versteck platziert, den Setz-Modus beenden
  useEffect(() => {
    if (status !== 'hiding') setPlacing((current) => (current === 'hidingSpot' ? null : current));
  }, [status]);

  const togglePlacing = (target: PlacementTarget) => {
    setError(null);
    setPlacing((current) => (current === target ? null : target));
  };

  return (
    <div className="game">
      <div ref={containerRef} className="game-map" />

      <div className="map-controls">
        <p className="map-controls-phase">{phaseText(status, players, hidingSpot)}</p>
        {placing && <p className="map-controls-hint">Tippe auf die Karte, um {PLACEMENT_LABELS[placing]} zu setzen.</p>}
        {error && <p className="error">{error}</p>}
        <div className="map-controls-buttons">
          {status === 'hiding' && (
            <button
              type="button"
              className={placing === 'hidingSpot' ? '' : 'secondary'}
              disabled={hidingSpot !== null}
              onClick={() => togglePlacing('hidingSpot')}
            >
              {hidingSpot ? 'Versteck gesetzt' : 'Versteck setzen'}
            </button>
          )}
          <button
            type="button"
            className={placing === 'position' ? '' : 'secondary'}
            onClick={() => togglePlacing('position')}
          >
            Position setzen
          </button>
        </div>
      </div>
    </div>
  );
}
