import { useState } from 'react';
import type { LobbyState } from '../../../shared/socket-events.ts';

interface RoundResultProps {
  lobby: LobbyState;
  playerId: string;
  /** Liefert eine Fehlermeldung oder null bei Erfolg */
  onRestart: () => Promise<string | null>;
  onLeave: () => void;
}

export default function RoundResult({ lobby, playerId, onRestart, onLeave }: RoundResultProps) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const winner = lobby.players.find((player) => player.id === lobby.winnerId);
  const headline = !winner
    ? 'Die Runde ist vorbei.'
    : winner.id === playerId
      ? 'Du hast gewonnen!'
      : `${winner.name} hat gewonnen!`;

  const handleRestart = async () => {
    setPending(true);
    setError(await onRestart());
    setPending(false);
  };

  return (
    <main className="screen">
      <h2>{headline}</h2>
      <p className="hint">Als letzte Person unentdeckt geblieben.</p>

      <ul className="player-list">
        {lobby.players.map((player) => (
          <li key={player.id} className={player.eliminated ? 'player--eliminated' : ''}>
            {player.name}
            {player.id === playerId && <span className="hint"> (du)</span>}
            {player.id === lobby.winnerId && <span className="hint"> · gewonnen</span>}
            {player.eliminated && <span className="hint"> · gefunden</span>}
          </li>
        ))}
      </ul>

      {error && <p className="error">{error}</p>}
      <button type="button" disabled={pending} onClick={handleRestart}>
        Neue Runde
      </button>
      <button type="button" className="secondary" onClick={onLeave}>
        Lobby verlassen
      </button>
    </main>
  );
}
