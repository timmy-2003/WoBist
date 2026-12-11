import { useEffect, useRef } from 'react';
import { Map as MapLibreMap, NavigationControl, type LngLatLike } from 'maplibre-gl';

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
