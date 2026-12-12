import { useEffect, useRef } from 'react';
import { Map as MapLibreMap, NavigationControl, setWorkerUrl, type LngLatLike } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

// MapLibre 6 sucht seinen Worker neben der eigenen Datei. Vite bündelt MapLibre um,
// dort gibt es die Datei nicht und es bleibt bei einer grauen Fläche. Daher die URL explizit setzen.
setWorkerUrl(maplibreWorkerUrl);

const VIENNA_CENTER: LngLatLike = [16.3738, 48.2082];
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

export default function GameMap() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const map = new MapLibreMap({
      container: containerRef.current,
      style: MAP_STYLE,
      center: VIENNA_CENTER,
      zoom: 12,
    });
    map.addControl(new NavigationControl(), 'top-right');

    return () => map.remove();
  }, []);

  return <div ref={containerRef} className="game-map" />;
}
