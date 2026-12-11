import { useEffect, useState } from 'react';
import GameMap from './components/GameMap.tsx';

interface HealthResponse {
  status: string;
  db: string;
}

export default function App() {
  const [health, setHealth] = useState('…');

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json() as Promise<HealthResponse>)
      .then((data) => setHealth(`Backend: ${data.status}, DB: ${data.db}`))
      .catch(() => setHealth('Backend nicht erreichbar'));
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <h1>Wo (b)ist?</h1>
        <span className="health">{health}</span>
      </header>
      <GameMap />
    </div>
  );
}
