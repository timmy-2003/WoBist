import './Lobby.css';
import StatusMessage from './StatusMessage.tsx';
import type { LobbySummary } from '../../../shared/socket-events.ts';
import LobbyScene from './LobbyScene.tsx';

interface LobbyListProps {
  lobbies: LobbySummary[];
  connected: boolean;
  notice: string | null;
  /** Lobby, in der man noch ist (z. B. nach Klick aufs Logo); man bleibt drin, bis man sie verlässt */
  currentLobby: { name: string } | null;
  onReturn: () => void;
  onSelect: (lobbyId: string) => void;
}
export default function LobbyList({ lobbies, connected, notice, currentLobby, onReturn, onSelect }: LobbyListProps) {
  return (
    <main className="lobby-page">
      <section className="lobby-hero">
        <div><span className="lobby-eyebrow">DAS STADTSPIEL IN WIEN</span><h2>Deine Stadt.<br />Dein Versteck.<span className="lobby-title-line" /></h2><p>Entdecke Wien, stelle clevere Fragen und finde die anderen. Dein nächstes Abenteuer beginnt hier.</p><span className="lobby-hero-tag">Gemeinsam spielen. Wien entdecken.</span></div>
        <LobbyScene />
      </section>
      <section className="lobby-board" aria-labelledby="lobby-heading">
        <div className="lobby-section-heading"><div><span className="lobby-eyebrow">ZUSAMMEN AUF ENTDECKUNG</span><h2 id="lobby-heading">Wähle deine Lobby</h2></div></div>
        {notice && <StatusMessage>{notice}</StatusMessage>}
        {currentLobby && (
          <StatusMessage>
            Du bist noch in {currentLobby.name}.{' '}
            <button type="button" className="lobby-return" onClick={onReturn}>Zurück zur Lobby</button>
          </StatusMessage>
        )}
        {!connected && <StatusMessage tone="loading">Verbindung wird hergestellt. Die Lobbies sind gleich für dich da.</StatusMessage>}
        <ul className="lobby-grid">
          {lobbies.map((lobby, index) => {
            const running = lobby.status !== 'waiting';
            return <li key={lobby.id} className={`lobby-room-card${lobby.playerCount > 0 ? ' lobby-room-card--occupied' : ''}`}>
              <div className={`lobby-room-art lobby-room-art--${index % 3}`}><span className="lobby-room-number">0{index + 1}</span><span className="lobby-room-symbol" aria-hidden="true">{['⌖', '♧', '♜'][index % 3]}</span></div>
              <div className="lobby-room-body"><h3>{lobby.name}</h3><p>{lobby.playerCount} {lobby.playerCount === 1 ? 'Spieler*in' : 'Spieler*innen'} in der Lobby</p><button type="button" disabled={running || !connected} onClick={() => onSelect(lobby.id)}>{running ? 'Bereits gestartet' : 'Beitreten'}<span aria-hidden="true">↗</span></button></div>
            </li>;
          })}
        </ul>
        {connected && lobbies.length === 0 && <StatusMessage>Gerade ist keine Lobby verfügbar. Sobald eine bereitsteht, erscheint sie hier automatisch.</StatusMessage>}
      </section>
    </main>
  );
}
