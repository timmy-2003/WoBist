import type { LobbySummary } from '../../../shared/socket-events.ts';

interface LobbyListProps {
  lobbies: LobbySummary[];
  connected: boolean;
  notice: string | null;
  onSelect: (lobbyId: string) => void;
}

export default function LobbyList({ lobbies, connected, notice, onSelect }: LobbyListProps) {
  return (
    <main className="screen">
      <h2>Lobby wählen</h2>
      {notice && <p className="notice">{notice}</p>}
      {!connected && <p className="hint">Verbinde mit dem Server …</p>}

      <ul className="lobby-list">
        {lobbies.map((lobby) => {
          const running = lobby.status !== 'waiting';
          return (
            <li key={lobby.id} className="lobby-card">
              <div>
                <strong>{lobby.name}</strong>
                <span className="hint">
                  {lobby.playerCount} {lobby.playerCount === 1 ? 'Spieler*in' : 'Spieler*innen'}
                  {running && ' · Spiel läuft'}
                </span>
              </div>
              <button type="button" disabled={running || !connected} onClick={() => onSelect(lobby.id)}>
                Beitreten
              </button>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
