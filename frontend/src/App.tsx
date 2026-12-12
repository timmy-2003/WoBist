import { useEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes, useNavigate, useParams } from 'react-router';
import type {
  GuessResult,
  LngLat,
  LobbyState,
  LobbySummary,
  PlayerSession,
  Question,
  QuestionResult,
} from '../../shared/socket-events.ts';
import GameScreen from './components/GameScreen.tsx';
import JoinLobby from './components/JoinLobby.tsx';
import LobbyList from './components/LobbyList.tsx';
import RoundResult from './components/RoundResult.tsx';
import StatusMessage from './components/StatusMessage.tsx';
import WaitingRoom from './components/WaitingRoom.tsx';
import { socket } from './lib/socket.ts';

// Routen:
//   /                          Lobby-Liste
//   /lobby/:lobbyId/beitreten  Name eingeben
//   /lobby/:lobbyId            Warteraum, Spiel oder Rundenergebnis, je nach eigener Sitzung
// Nach einem Neuladen holt sich die App ihre Sitzung vom Server (session:resume) und landet wieder hier.

const lobbyPath = (lobbyId: string) => `/lobby/${lobbyId}`;

function Loading({ children }: { children: string }) {
  return (
    <main className="lobby-page">
      <StatusMessage tone="loading">{children}</StatusMessage>
    </main>
  );
}

interface JoinRouteProps {
  lobbies: LobbySummary[];
  session: PlayerSession | null;
  onJoin: (lobbyId: string, playerName: string) => Promise<string | null>;
}

function JoinRoute({ lobbies, session, onJoin }: JoinRouteProps) {
  const { lobbyId = '' } = useParams();
  const navigate = useNavigate();

  if (session) return <Navigate to={lobbyPath(session.lobby.id)} replace />;
  const lobby = lobbies.find((candidate) => candidate.id === lobbyId);
  if (!lobby) return lobbies.length === 0 ? <Loading>Lobbies werden geladen …</Loading> : <Navigate to="/" replace />;

  return <JoinLobby lobby={lobby} onJoin={(playerName) => onJoin(lobby.id, playerName)} onBack={() => navigate('/')} />;
}

interface LobbyRouteProps {
  session: PlayerSession | null;
  /** Hat der Server die eigene Sitzung schon bestätigt? Vorher ist unklar, ob man in einer Lobby ist. */
  resumed: boolean;
  /** Ergebnis der letzten Runde; die Lobby selbst ist dann schon wieder im Warteraum */
  result: LobbyState | null;
  onDismissResult: () => void;
  onStart: () => Promise<string | null>;
  onLeave: () => void;
  onSetPosition: (position: LngLat) => Promise<string | null>;
  onSetHidingSpot: (hidingSpot: LngLat) => Promise<string | null>;
  onGuess: (position: LngLat) => Promise<GuessResult>;
  onAsk: (question: Question) => Promise<QuestionResult>;
}

function LobbyRoute({ session, resumed, result, onDismissResult, onStart, onLeave, ...gameActions }: LobbyRouteProps) {
  const { lobbyId = '' } = useParams();

  if (!session) {
    // Nicht (mehr) in dieser Lobby, z. B. ein geteilter Link oder zu lange offline
    return resumed ? <Navigate to={`${lobbyPath(lobbyId)}/beitreten`} replace /> : <Loading>Dein Spiel wird geladen …</Loading>;
  }
  if (session.lobby.id !== lobbyId) return <Navigate to={lobbyPath(session.lobby.id)} replace />;

  const { lobby, playerId, hidingSpot } = session;
  if (result && lobby.status === 'waiting') {
    const showWaitingRoom = async () => {
      onDismissResult();
      return null;
    };
    return <RoundResult lobby={result} playerId={playerId} onRestart={showWaitingRoom} onLeave={onLeave} />;
  }
  if (lobby.status !== 'waiting') {
    return <GameScreen lobby={lobby} playerId={playerId} hidingSpot={hidingSpot} onLeave={onLeave} {...gameActions} />;
  }
  return <WaitingRoom lobby={lobby} playerId={playerId} onStart={onStart} onLeave={onLeave} />;
}

export default function App() {
  const navigate = useNavigate();
  const [connected, setConnected] = useState(socket.connected);
  const [lobbies, setLobbies] = useState<LobbySummary[]>([]);
  const [session, setSession] = useState<PlayerSession | null>(null);
  const [resumed, setResumed] = useState(false);
  const [result, setResult] = useState<LobbyState | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // Für den Verbindungs-Handler, der nur einmal registriert wird
  const sessionRef = useRef(session);
  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    // Bei jedem (Wieder-)Verbinden: Ist man noch in einer Lobby? Der Server erkennt die Person am Token.
    const resume = async () => {
      setConnected(true);
      const response = await socket.emitWithAck('session:resume');
      if (response.ok) {
        if (sessionRef.current && !response.session) {
          setNotice('Du warst zu lange offline und bist nicht mehr in der Lobby. Bitte tritt erneut bei.');
        }
        setSession(response.session);
      }
      setResumed(true);
    };
    // Kurze Abbrüche überbrückt socket.io selbst; die Sitzung bleibt, bis der Server etwas anderes sagt
    const onDisconnect = () => setConnected(false);
    const onLobbyUpdate = (lobby: LobbyState) => {
      // Eine neue Runde hat begonnen: das alte Ergebnis ist erledigt
      if (lobby.status !== 'waiting') setResult(null);
      setSession((current) => {
        if (!current || current.lobby.id !== lobby.id) return current;
        // Zurück im Warteraum (neue Runde): das alte Versteck gilt nicht mehr
        const hidingSpot = lobby.status === 'waiting' ? null : current.hidingSpot;
        return { ...current, lobby, hidingSpot };
      });
    };

    socket.on('connect', resume);
    socket.on('disconnect', onDisconnect);
    socket.on('lobbies:update', setLobbies);
    socket.on('lobby:update', onLobbyUpdate);
    socket.on('game:finished', setResult);
    if (socket.connected) void resume();

    return () => {
      socket.off('connect', resume);
      socket.off('disconnect', onDisconnect);
      socket.off('lobbies:update', setLobbies);
      socket.off('lobby:update', onLobbyUpdate);
      socket.off('game:finished', setResult);
    };
  }, []);

  const joinLobby = async (lobbyId: string, playerName: string): Promise<string | null> => {
    const response = await socket.emitWithAck('lobby:join', { lobbyId, playerName });
    if (!response.ok) return response.error;

    setSession({ playerId: response.playerId, lobby: response.lobby, hidingSpot: null });
    setResult(null);
    setNotice(null);
    navigate(lobbyPath(lobbyId));
    return null;
  };

  const leaveLobby = () => {
    socket.emit('lobby:leave');
    setSession(null);
    setResult(null);
    navigate('/');
  };

  const startGame = async (): Promise<string | null> => {
    const response = await socket.emitWithAck('game:start');
    return response.ok ? null : response.error;
  };

  const setPosition = async (position: LngLat): Promise<string | null> => {
    const response = await socket.emitWithAck('player:setPosition', position);
    return response.ok ? null : response.error;
  };

  const setHidingSpot = async (hidingSpot: LngLat): Promise<string | null> => {
    const response = await socket.emitWithAck('player:setHidingSpot', hidingSpot);
    if (!response.ok) return response.error;

    setSession((current) => current && { ...current, hidingSpot });
    return null;
  };

  const guess = (position: LngLat) => socket.emitWithAck('game:guess', position);

  const askQuestion = (question: Question) => socket.emitWithAck('question:ask', question);

  const selectLobby = (lobbyId: string) => {
    setNotice(null);
    navigate(`${lobbyPath(lobbyId)}/beitreten`);
  };

  const playing = !!session && (session.lobby.status === 'hiding' || session.lobby.status === 'seeking');

  return (
    <div className={`app${playing ? ' app--playing' : ''}`}>
      <header className="app-header">
        <h1><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></svg>Wo (b)ist?</h1>
      </header>
      {!connected && session && (
        <div className="connection-lost" role="status">Verbindung unterbrochen, wird wiederhergestellt …</div>
      )}
      <Routes>
        <Route
          path="/"
          element={
            session ? (
              <Navigate to={lobbyPath(session.lobby.id)} replace />
            ) : (
              <LobbyList lobbies={lobbies} connected={connected} notice={notice} onSelect={selectLobby} />
            )
          }
        />
        <Route path="/lobby/:lobbyId/beitreten" element={<JoinRoute lobbies={lobbies} session={session} onJoin={joinLobby} />} />
        <Route
          path="/lobby/:lobbyId"
          element={
            <LobbyRoute
              session={session}
              resumed={resumed}
              result={result}
              onDismissResult={() => setResult(null)}
              onStart={startGame}
              onLeave={leaveLobby}
              onSetPosition={setPosition}
              onSetHidingSpot={setHidingSpot}
              onGuess={guess}
              onAsk={askQuestion}
            />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
