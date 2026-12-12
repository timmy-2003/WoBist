import { useState } from 'react';
import type { LobbyState } from '../../../shared/socket-events.ts';
import LobbyScene from './LobbyScene.tsx';
import StatusMessage from './StatusMessage.tsx';
import './Lobby.css';
import './RoundResult.css';

interface RoundResultProps {
  lobby: LobbyState;
  playerId: string;
  onRestart: () => Promise<string | null>;
  onLeave: () => void;
}

/** Zeigt ausschließlich die tatsächlich vorhandenen Rundendaten. */
export default function RoundResult({ lobby, playerId, onRestart, onLeave }: RoundResultProps) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const me = lobby.players.find((player) => player.id === playerId);
  const won = !!me && lobby.winnerName === me.name;
  const headline = won ? 'Du hast gewonnen!' : lobby.winnerName ? `${lobby.winnerName} gewinnt!` : 'Runde beendet.';
  const players = [...lobby.players].sort((a, b) => Number(b.name === lobby.winnerName) - Number(a.name === lobby.winnerName));
  const foundCount = lobby.guesses.reduce((count, guess) => count + guess.foundPlayerNames.length, 0);
  const myGuesses = lobby.guesses.filter((guess) => guess.playerName === me?.name);
  const myHits = myGuesses.filter((guess) => guess.foundPlayerNames.length > 0).length;

  const handleRestart = async () => {
    if (pending) return;
    setPending(true);
    setError(null);
    try { setError(await onRestart()); }
    catch { setError('Die neue Runde konnte nicht gestartet werden. Bitte versuche es erneut.'); }
    finally { setPending(false); }
  };

  return (
    <main className={`lobby-page result-page${won ? ' result-page--won' : ''}`}>
      <section className="result-hero" aria-labelledby="result-heading">
        <div className="result-hero-copy">
          <span className="result-round-tag"><span aria-hidden="true">✓</span> RUNDE ABGESCHLOSSEN</span>
          <h2 id="result-heading">{headline}</h2>
          <p>{won ? 'Dein Versteck blieb bis zum Schluss unentdeckt. Diese Runde gehört dir.' : lobby.winnerName ? 'Gut gesucht, clever versteckt. Die nächste Runde ist deine Chance.' : 'Es ist niemand mehr im Spiel. Startet gemeinsam eine neue Runde.'}</p>
          <span className="result-location">⌖ {lobby.name} · Wien</span>
        </div>
        <div className="result-art" aria-hidden="true">
          <LobbyScene />
          <div className="result-trophy">
            <svg viewBox="0 0 160 180" fill="none"><path d="M43 32H14v24c0 25 15 38 38 41m65-65h29v24c0 25-15 38-38 41" stroke="#d6a52c" strokeWidth="11" strokeLinejoin="round" /><path d="M39 18h82v53c0 30-17 45-41 45S39 101 39 71V18Z" fill="#ffd75f" /><path d="M39 18h41v98c-24 0-41-15-41-45V18Z" fill="#edb93d" /><path d="M49 28h62L80 96 49 28Z" fill="#ffe895" /><path d="M71 112h18v30H71z" fill="#d5a333" /><path d="M51 140h58v12H51z" fill="#f2c952" /><path d="M40 151h80v20H40z" fill="#253b45" /><path d="m80 41 5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1 5-11Z" fill="#fff7d1" /><path d="m20 13-9-8m128 8 10-8M80 5V0" stroke="#c6ec26" strokeWidth="6" strokeLinecap="round" /></svg>
          </div>
        </div>
      </section>

      <section className="result-overview" aria-label="Rundenübersicht">
        <div><span className="result-stat-icon" aria-hidden="true">♟</span><div><strong>{lobby.players.length}</strong><span>Mitspielende</span></div></div>
        <div><span className="result-stat-icon" aria-hidden="true">⌖</span><div><strong>{lobby.guesses.length}</strong><span>Abgegebene Tipps</span></div></div>
        <div><span className="result-stat-icon" aria-hidden="true">✓</span><div><strong>{foundCount}</strong><span>Gefundene Verstecke</span></div></div>
      </section>

      <div className="result-grid">
        <section className="result-card" aria-labelledby="result-players-heading">
          <div className="lobby-section-heading"><div><span className="lobby-eyebrow">ZUSAMMEN GESPIELT</span><h3 id="result-players-heading">So ist die Runde ausgegangen</h3></div></div>
          <ul className="result-players">{players.map((player, index) => {
            const winner = player.name === lobby.winnerName;
            return <li key={player.id} className={winner ? 'result-player--winner' : ''}>
              <span className={`map-avatar map-avatar--${index % 4}`}>{player.name.slice(0, 1).toUpperCase()}</span>
              <div><strong>{player.name}{player.id === playerId && <small>Du</small>}</strong><span>{winner ? 'Bis zuletzt unentdeckt' : player.eliminated ? 'Ausgeschieden' : 'Runde beendet'}</span></div>
              <span className={`result-player-status${winner ? ' result-player-status--winner' : ''}`}>{winner ? '♛ Gewonnen' : 'Gespielt'}</span>
            </li>;
          })}</ul>
        </section>

        <section className="result-card result-next" aria-labelledby="result-next-heading">
          <span className="lobby-eyebrow">DEIN NÄCHSTES ABENTEUER</span>
          <h3 id="result-next-heading">Noch eine Runde?</h3>
          <p>Neue Verstecke, neue Chancen. Ihr bleibt zusammen in der Lobby und könnt direkt wieder loslegen.</p>
          <div className="result-personal"><span>Deine Tipps <strong>{myGuesses.length}</strong></span><span>Davon erfolgreich <strong>{myHits}</strong></span></div>
          {error && <StatusMessage tone="error">{error}</StatusMessage>}
          <button type="button" className="result-primary" disabled={pending} onClick={handleRestart}>{pending ? 'Neue Runde wird vorbereitet …' : '↻ Neue Runde'}</button>
          <button type="button" className="secondary" disabled={pending} onClick={onLeave}>Lobby verlassen</button>
          <small className="result-reset-note">Verstecke, Leben und Tipps werden für die neue Runde zurückgesetzt.</small>
        </section>
      </div>
    </main>
  );
}
