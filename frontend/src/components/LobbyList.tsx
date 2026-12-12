import type { LobbyStatus, LobbySummary } from '../../../shared/socket-events.ts';

const STATUS_LABELS: Record<Exclude<LobbyStatus, 'waiting'>, string> = {
  hiding: 'Versteckphase',
  running: 'Spiel läuft',
  finished: 'Runde beendet',
};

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
                  {lobby.status !== 'waiting' && ` · ${STATUS_LABELS[lobby.status]}`}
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
