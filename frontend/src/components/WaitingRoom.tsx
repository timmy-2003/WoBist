import { useState } from 'react';
import type { LobbyState } from '../../../shared/socket-events.ts';

interface WaitingRoomProps {
  lobby: LobbyState;
  playerId: string;
  /** Liefert eine Fehlermeldung oder null bei Erfolg */
  onStart: () => Promise<string | null>;
  onLeave: () => void;
}

export default function WaitingRoom({ lobby, playerId, onStart, onLeave }: WaitingRoomProps) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const handleStart = async () => {
    setPending(true);
    setError(await onStart());
    setPending(false);
  };

  return (
    <main className="screen">
      <h2>{lobby.name}</h2>
      <p className="hint">Warte auf weitere Spieler*innen oder starte das Spiel.</p>

      <ul className="player-list">
        {lobby.players.map((player) => (
          <li key={player.id}>
            {player.name}
            {player.id === playerId && <span className="hint"> (du)</span>}
          </li>
        ))}
      </ul>

      {error && <p className="error">{error}</p>}
      <button type="button" disabled={pending} onClick={handleStart}>
        Spiel starten
      </button>
      <button type="button" className="secondary" onClick={onLeave}>
        Lobby verlassen
      </button>
    </main>
  );
}
