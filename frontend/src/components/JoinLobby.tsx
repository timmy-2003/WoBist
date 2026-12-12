import { useState, type FormEvent } from 'react';
import type { LobbySummary } from '../../../shared/socket-events.ts';

interface JoinLobbyProps {
  lobby: LobbySummary;
  /** Liefert eine Fehlermeldung oder null bei Erfolg */
  onJoin: (playerName: string) => Promise<string | null>;
  onBack: () => void;
}

export default function JoinLobby({ lobby, onJoin, onBack }: JoinLobbyProps) {
  const [playerName, setPlayerName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(await onJoin(playerName));
    setPending(false);
  };

  return (
    <main className="screen">
      <h2>{lobby.name}</h2>
      <form className="join-form" onSubmit={handleSubmit}>
        <label htmlFor="player-name">Dein Spielername</label>
        <input
          id="player-name"
          value={playerName}
          onChange={(event) => setPlayerName(event.target.value)}
          maxLength={20}
          autoFocus
          autoComplete="nickname"
        />
        {error && <p className="error">{error}</p>}
        <button type="submit" disabled={pending || !playerName.trim()}>
          Beitreten
        </button>
        <button type="button" className="secondary" onClick={onBack}>
          Zurück
        </button>
      </form>
    </main>
  );
}
