import './Lobby.css';
import StatusMessage from './StatusMessage.tsx';
import { useState } from 'react';
import type { LobbyState } from '../../../shared/socket-events.ts';
import LobbyScene from './LobbyScene.tsx';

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
  // Muss zu MIN_PLAYERS_TO_START in backend/src/lobby/lobbies.ts passen
  const enoughPlayers = lobby.players.length >= 2;

  const handleStart = async () => {
    if (pending) return;
    setPending(true);
    setError(null);
    try { setError(await onStart()); }
    catch { setError('Das Spiel konnte nicht gestartet werden. Bitte versuche es erneut.'); }
    finally { setPending(false); }
  };

  return (
    <main className="lobby-page lobby-detail-page">
      <section className="lobby-detail-intro"><span className="lobby-eyebrow">DAS TEAM KOMMT ZUSAMMEN</span><h2>Fast bereit.<br />Gut versteckt?</h2><p>Gleich wird Wien zum Spielfeld. Nach dem Start wählt ihr eure geheimen Verstecke.</p><LobbyScene /></section>
      <section className="lobby-form-card">
      <div className="lobby-section-heading"><span className="lobby-eyebrow">DEINE LOBBY</span><span className="lobby-count">{lobby.players.length} dabei</span></div>
      <h2>{lobby.name}</h2>
      <p className="hint">Warte auf weitere Spieler*innen oder starte das Spiel.</p>

      <ul className="lobby-player-list">
        {lobby.players.map((player, index) => (
          <li key={player.id} className={player.id === playerId ? 'is-self' : ''}>
            <span className={`map-avatar map-avatar--${index % 4}`}>{player.name.slice(0, 1).toUpperCase()}</span>
            <strong>{player.name}</strong>
            {player.id === playerId && <span className="lobby-you">Du</span>}
          </li>
        ))}
      </ul>

      {error && <StatusMessage tone="error">{error}</StatusMessage>}
      {!enoughPlayers && <StatusMessage>Zum Starten braucht es mindestens 2 Spieler*innen. Teile die Lobby mit jemandem.</StatusMessage>}
      <button type="button" disabled={pending || !enoughPlayers} onClick={handleStart}>
        {pending ? 'Spiel startet …' : '▶ Spiel starten'}
      </button>
      <button type="button" className="secondary" disabled={pending} onClick={onLeave}>
        Lobby verlassen
      </button>
      </section>
    </main>
  );
}
