import './Lobby.css';
import StatusMessage from './StatusMessage.tsx';
import { useState, type FormEvent } from 'react';
import type { LobbySummary } from '../../../shared/socket-events.ts';
import LobbyScene from './LobbyScene.tsx';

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
    if (pending) return;
    setPending(true);
    setError(null);
    try { setError(await onJoin(playerName)); }
    catch { setError('Der Beitritt ist fehlgeschlagen. Bitte versuche es erneut.'); }
    finally { setPending(false); }
  };

  return (
    <main className="lobby-page lobby-detail-page">
      <section className="lobby-detail-intro"><span className="lobby-eyebrow">DEIN ABENTEUER WARTET</span><h2>Mitten ins Spiel.</h2><p>Wähle deinen Namen und entdecke Wien mit den anderen.</p><LobbyScene /></section>
      <section className="lobby-form-card">
      <span className="lobby-eyebrow">SPIEL BEITRETEN</span>
      <h2>{lobby.name}</h2>
      <p className="hint">{lobby.playerCount} {lobby.playerCount === 1 ? 'Person wartet' : 'Personen warten'} in der Lobby.</p>
      <form className="join-form" onSubmit={handleSubmit}>
        <label htmlFor="player-name">Wer bist?</label>
        <input
          id="player-name"
          value={playerName}
          onChange={(event) => setPlayerName(event.target.value)}
          maxLength={20}
          autoFocus
          autoComplete="nickname"
          placeholder="Wie sollen dich die anderen nennen?"
          disabled={pending}
          required
        />
        {error && <StatusMessage tone="error">{error}</StatusMessage>}
        <button type="submit" disabled={pending || !playerName.trim()}>
          {pending ? 'Du trittst bei …' : 'Auf geht’s →'}
        </button>
        <button type="button" className="secondary" disabled={pending} onClick={onBack}>
          Zurück
        </button>
      </form>
      </section>
    </main>
  );
}
