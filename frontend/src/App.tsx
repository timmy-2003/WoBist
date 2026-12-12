import { useEffect, useState } from 'react';
import type { LngLat, LobbyState, LobbySummary, Question } from '../../shared/socket-events.ts';
import GameScreen from './components/GameScreen.tsx';
import JoinLobby from './components/JoinLobby.tsx';
import LobbyList from './components/LobbyList.tsx';
import RoundResult from './components/RoundResult.tsx';
import WaitingRoom from './components/WaitingRoom.tsx';
import { socket } from './lib/socket.ts';

interface Session {
  playerId: string;
  lobby: LobbyState;
  /** Eigenes Versteck; kommt nie über `lobby:update`, daher nur hier gemerkt */
  hidingSpot: LngLat | null;
}

export default function App() {
  const [connected, setConnected] = useState(socket.connected);
  const [lobbies, setLobbies] = useState<LobbySummary[]>([]);
  const [selectedLobbyId, setSelectedLobbyId] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const onConnect = () => setConnected(true);
    const onDisconnect = () => {
      setConnected(false);
      // Der Server entfernt uns beim Trennen aus der Lobby, also zurück zum Start
      setSession(null);
      setSelectedLobbyId(null);
      setNotice('Die Verbindung zum Server wurde unterbrochen. Bitte tritt erneut einer Lobby bei.');
    };
    const onLobbyUpdate = (lobby: LobbyState) =>
      setSession((current) => {
        if (!current || current.lobby.id !== lobby.id) return current;
        // Zurück im Warteraum (neue Runde): das alte Versteck gilt nicht mehr
        const hidingSpot = lobby.status === 'waiting' ? null : current.hidingSpot;
        return { ...current, lobby, hidingSpot };
      });

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('lobbies:update', setLobbies);
    socket.on('lobby:update', onLobbyUpdate);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('lobbies:update', setLobbies);
      socket.off('lobby:update', onLobbyUpdate);
    };
  }, []);

  const joinLobby = async (lobbyId: string, playerName: string): Promise<string | null> => {
    const result = await socket.emitWithAck('lobby:join', { lobbyId, playerName });
    if (!result.ok) return result.error;

    setSession({ playerId: result.playerId, lobby: result.lobby, hidingSpot: null });
    setSelectedLobbyId(null);
    return null;
  };

  const leaveLobby = () => {
    socket.emit('lobby:leave');
    setSession(null);
  };

  const startGame = async (): Promise<string | null> => {
    const result = await socket.emitWithAck('game:start');
    return result.ok ? null : result.error;
  };

  const restartGame = async (): Promise<string | null> => {
    const result = await socket.emitWithAck('game:restart');
    return result.ok ? null : result.error;
  };

  const setPosition = async (position: LngLat): Promise<string | null> => {
    const result = await socket.emitWithAck('player:setPosition', position);
    return result.ok ? null : result.error;
  };

  const setHidingSpot = async (hidingSpot: LngLat): Promise<string | null> => {
    const result = await socket.emitWithAck('player:setHidingSpot', hidingSpot);
    if (!result.ok) return result.error;

    setSession((current) => current && { ...current, hidingSpot });
    return null;
  };

  const guess = (position: LngLat) => socket.emitWithAck('game:guess', position);

  const askQuestion = (question: Question) => socket.emitWithAck('question:ask', question);

  const selectLobby = (lobbyId: string) => {
    setNotice(null);
    setSelectedLobbyId(lobbyId);
  };

  const selectedLobby = lobbies.find((lobby) => lobby.id === selectedLobbyId);

  let content;
  if (session && session.lobby.status === 'finished') {
    content = (
      <RoundResult lobby={session.lobby} playerId={session.playerId} onRestart={restartGame} onLeave={leaveLobby} />
    );
  } else if (session && session.lobby.status !== 'waiting') {
    content = (
      <GameScreen
        lobby={session.lobby}
        playerId={session.playerId}
        hidingSpot={session.hidingSpot}
        onSetPosition={setPosition}
        onSetHidingSpot={setHidingSpot}
        onGuess={guess}
        onAsk={askQuestion}
        onLeave={leaveLobby}
      />
    );
  } else if (session) {
    content = (
      <WaitingRoom lobby={session.lobby} playerId={session.playerId} onStart={startGame} onLeave={leaveLobby} />
    );
  } else if (selectedLobby) {
    content = (
      <JoinLobby
        lobby={selectedLobby}
        onJoin={(playerName) => joinLobby(selectedLobby.id, playerName)}
        onBack={() => setSelectedLobbyId(null)}
      />
    );
  } else {
    content = <LobbyList lobbies={lobbies} connected={connected} notice={notice} onSelect={selectLobby} />;
  }

  return (
    <div className={`app${session && (session.lobby.status === 'hiding' || session.lobby.status === 'seeking') ? ' app--playing' : ''}`}>
      <header className="app-header">
        <h1><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>Wo (b)ist?</h1>
        <span className={`header-info${connected ? "" : " header-info--offline"}`} role="status">
          <span className="connection-dot" aria-hidden="true" />
          {session ? `${session.lobby.name} · ` : ''}
          {connected ? 'verbunden' : 'nicht verbunden'}
        </span>
      </header>
      {content}
    </div>
  );
}
