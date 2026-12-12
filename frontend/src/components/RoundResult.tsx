import { useState } from 'react';
import type { LobbyState } from '../../../shared/socket-events.ts';

interface RoundResultProps {
  lobby: LobbyState;
  playerId: string;
  /** Liefert eine Fehlermeldung oder null bei Erfolg */
  onRestart: () => Promise<string | null>;
  onLeave: () => void;
}

/** Ergebnis nach Spielende; „Neue Runde“ bringt alle in der Lobby zurück in den Warteraum */
export default function RoundResult({ lobby, playerId, onRestart, onLeave }: RoundResultProps) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const me = lobby.players.find((player) => player.id === playerId);
  const headline = !lobby.winnerName
    ? 'Niemand ist übrig geblieben.'
    : lobby.winnerName === me?.name
      ? 'Du hast gewonnen!'
      : `${lobby.winnerName} hat gewonnen!`;

  const handleRestart = async () => {
    setPending(true);
    setError(await onRestart());
    setPending(false);
  };

  return (
    <main className="screen">
      <h2>{headline}</h2>
      <p className="hint">Gewonnen hat, wer als letzte Person unentdeckt geblieben ist.</p>

      <ul className="player-list">
        {lobby.players.map((player) => (
          <li key={player.id} className={player.eliminated ? 'player--eliminated' : undefined}>
            {player.name}
            {player.id === playerId && <span className="hint"> (du)</span>}
            {player.name === lobby.winnerName && <span className="hint"> · gewonnen</span>}
            {player.eliminated && <span className="hint"> · ausgeschieden</span>}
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
