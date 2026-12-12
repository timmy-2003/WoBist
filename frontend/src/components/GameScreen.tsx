import { useMemo, useRef, useState } from 'react';
import type {
  Answer,
  GuessResult,
  LngLat,
  LobbyState,
  Question,
  QuestionResult,
  QuestionType,
} from '../../../shared/socket-events.ts';
import { answerToMap, describeAnswer, questionTypes, questionUis, type PickRequest } from '../questions/index.ts';
import GameMap, { type MapArea, type MapPoint } from './GameMap.tsx';

/** Eigene Aktionen auf der Karte; Punkte für Fragen laufen über pickPoints() */
type PickMode = 'hidingSpot' | 'position' | 'guess';

const PICK_HINTS: Record<PickMode, string> = {
  hidingSpot: 'Tippe auf die Karte, um dein Versteck zu setzen.',
  position: 'Tippe auf die Karte, um deine Position zu setzen.',
  guess: 'Tippe auf die Karte, wo du ein Versteck vermutest.',
};

/** Laufende Punktauswahl einer Frage */
interface QuestionPick {
  requests: PickRequest[];
  picked: LngLat[];
  resolve: (points: LngLat[] | null) => void;
}

/** Fragen und Antworten kennt nur die fragende Person, daher nur hier im Frontend gemerkt */
interface AskedQuestion {
  number: number;
  answer: Answer;
  /** Auf so viele Verstecke bezog sich die Antwort; sind es jetzt weniger, ist sie veraltet */
  hidingSpotCount: number;
}

interface Message {
  text: string;
  isError: boolean;
}

interface GameScreenProps {
  onLeave: () => void;
  lobby: LobbyState;
  playerId: string;
  hidingSpot: LngLat | null;
  /** Liefern eine Fehlermeldung oder null bei Erfolg */
  onSetPosition: (position: LngLat) => Promise<string | null>;
  onSetHidingSpot: (hidingSpot: LngLat) => Promise<string | null>;
  onGuess: (position: LngLat) => Promise<GuessResult>;
  onAsk: (question: Question) => Promise<QuestionResult>;
}

function describeGuess(result: Extract<GuessResult, { ok: true }>): string {
  if (result.foundPlayerNames.length > 0) {
    return `Treffer! Du hast ${result.foundPlayerNames.join(', ')} gefunden. Deine Leben sind wieder voll.`;
  }
  if (result.lives === 0) return 'Daneben. Du hast keine Leben mehr und bist ausgeschieden.';
  return `Daneben. Du hast noch ${result.lives} Leben.`;
}

export default function GameScreen({
  onLeave,
  lobby,
  playerId,
  hidingSpot,
  onSetPosition,
  onSetHidingSpot,
  onGuess,
  onAsk,
}: GameScreenProps) {
  const [pickMode, setPickMode] = useState<PickMode | null>(null);
  const [questionPick, setQuestionPick] = useState<QuestionPick | null>(null);
  // Die Auswahl wird asynchron fortgesetzt; der Ref hält immer den aktuellen Stand
  const questionPickRef = useRef<QuestionPick | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [asked, setAsked] = useState<AskedQuestion[]>([]);
  const [questionFormOpen, setQuestionFormOpen] = useState(false);
  const [questionType, setQuestionType] = useState<QuestionType>(questionTypes[0]);

  const me = lobby.players.find((player) => player.id === playerId);
  const others = lobby.players.filter((player) => player.id !== playerId && !player.eliminated);
  // Antworten von vor einem Ausscheiden können sich auf ein Versteck beziehen, das nicht mehr im Spiel ist
  const isStale = (entry: AskedQuestion) => entry.hidingSpotCount > others.length;

  const updateQuestionPick = (next: QuestionPick | null) => {
    questionPickRef.current = next;
    setQuestionPick(next);
  };

  const pickPoints = (requests: PickRequest[]): Promise<LngLat[] | null> => {
    questionPickRef.current?.resolve(null);
    setPickMode(null);
    setMessage(null);
    return new Promise((resolve) => updateQuestionPick({ requests, picked: [], resolve }));
  };

  const cancelQuestionPick = () => {
    questionPickRef.current?.resolve(null);
    updateQuestionPick(null);
  };

  const { points, areas } = useMemo(() => {
    const points: MapPoint[] = [];
    const areas: MapArea[] = [];
    for (const player of lobby.players) {
      if (!player.position) continue;
      const variant = player.eliminated ? 'eliminated' : player.id === playerId ? 'own' : 'other';
      points.push({ key: `player-${player.id}`, position: player.position, label: player.name, variant });
    }
    if (hidingSpot) {
      points.push({ key: 'hiding-spot', position: hidingSpot, label: 'Dein Versteck', variant: 'hiding-spot' });
    }
    lobby.guesses.forEach((guess, index) => {
      const hit = guess.foundPlayerNames.length > 0;
      points.push({
        key: `guess-${index}`,
        position: guess.position,
        label: hit ? `${guess.playerName} fand ${guess.foundPlayerNames.join(', ')}` : `Tipp ${guess.playerName}`,
        variant: hit ? 'guess-hit' : 'guess-miss',
      });
      if (!hit) areas.push({ center: guess.position, radiusMeters: lobby.guessRadiusMeters, variant: 'miss' });
    });
    for (const entry of asked) {
      const layers = answerToMap(entry.answer, entry.number, isStale(entry));
      points.push(...(layers.points ?? []));
      areas.push(...(layers.areas ?? []));
    }
    questionPick?.picked.forEach((position, index) => {
      points.push({ key: `pick-${index}`, position, label: questionPick.requests[index].label, variant: 'thermometer' });
    });
    return { points, areas };
    // isStale hängt nur von others.length ab
  }, [lobby.players, lobby.guesses, lobby.guessRadiusMeters, playerId, hidingSpot, asked, questionPick, others.length]);

  const showError = (error: string | null) => setMessage(error ? { text: error, isError: true } : null);

  const ask = async (question: Question) => {
    const result = await onAsk(question);
    if (!result.ok) {
      showError(result.error);
      return;
    }
    const entry: AskedQuestion = {
      number: asked.length + 1,
      answer: result.answer,
      hidingSpotCount: result.hidingSpotCount,
    };
    setAsked((current) => [entry, ...current]);
    setMessage({ text: describeAnswer(entry.answer, entry.number), isError: false });
  };

  const handlePick = async (lngLat: LngLat) => {
    const current = questionPickRef.current;
    if (current) {
      const picked = [...current.picked, lngLat];
      if (picked.length < current.requests.length) {
        updateQuestionPick({ ...current, picked });
      } else {
        updateQuestionPick(null);
        current.resolve(picked);
      }
      return;
    }

    const mode = pickMode;
    setPickMode(null);
    switch (mode) {
      case 'hidingSpot':
        showError(await onSetHidingSpot(lngLat));
        break;
      case 'position':
        showError(await onSetPosition(lngLat));
        break;
      case 'guess': {
        const result = await onGuess(lngLat);
        setMessage(result.ok ? { text: describeGuess(result), isError: false } : { text: result.error, isError: true });
        break;
      }
    }
  };

  const togglePickMode = (mode: PickMode) => {
    setMessage(null);
    cancelQuestionPick();
    setPickMode((current) => (current === mode ? null : mode));
  };

  const pickButton = (mode: PickMode, label: string, disabled = false) => (
    <button
      type="button"
      className={pickMode === mode ? '' : 'secondary'}
      disabled={disabled}
      onClick={() => togglePickMode(mode)}
    >
      {label}
    </button>
  );

  const QuestionForm = questionUis[questionType].Form;

  let controls;
  if (lobby.status === 'hiding') {
    const waitingFor = lobby.players.filter((player) => !player.hasHidingSpot).map((player) => player.name);
    controls = (
      <>
        <strong>Versteckphase</strong>
        <p className="map-controls-hint">
          {hidingSpot
            ? `Warte auf: ${waitingFor.join(', ')}`
            : 'Setze dein Versteck. Danach kannst du es nicht mehr ändern.'}
        </p>
        <div className="map-controls-buttons">
          {pickButton('hidingSpot', hidingSpot ? 'Versteck gesetzt' : 'Versteck setzen', hidingSpot !== null)}
          {pickButton('position', 'Position setzen')}
        </div>
      </>
    );
  } else if (me?.eliminated) {
    controls = (
      <>
        <strong>Du bist ausgeschieden</strong>
        <p className="map-controls-hint">Du kannst weiter zusehen, bis das Spiel vorbei ist.</p>
      </>
    );
  } else {
    controls = (
      <>
        <div className="map-controls-status">
          <strong>Suchphase</strong>
          <span className="lives" aria-label={`${me?.lives ?? 0} Leben`}>
            {'♥'.repeat(me?.lives ?? 0)}
          </span>
        </div>
        <p className="map-controls-hint">Noch versteckt: {others.map((player) => player.name).join(', ')}</p>
        <div className="map-controls-buttons">
          {pickButton('position', 'Position')}
          {pickButton('guess', 'Tipp abgeben')}
          <button
            type="button"
            className={questionFormOpen ? '' : 'secondary'}
            onClick={() => setQuestionFormOpen((open) => !open)}
          >
            Frage
          </button>
        </div>
        {questionFormOpen && (
          <div className="question-form">
            <select
              value={questionType}
              onChange={(event) => {
                cancelQuestionPick();
                setQuestionType(event.target.value as QuestionType);
              }}
            >
              {questionTypes.map((type) => (
                <option key={type} value={type}>
                  {questionUis[type].label}
                </option>
              ))}
            </select>
            {/* key: Formular-Zustand beim Wechsel des Fragentyps zurücksetzen */}
            <QuestionForm key={questionType} onAsk={ask} pickPoints={pickPoints} />
          </div>
        )}
      </>
    );
  }

  const pickHint = questionPick ? questionPick.requests[questionPick.picked.length].hint : pickMode && PICK_HINTS[pickMode];

  return (
    <div className="game">
      <GameMap lobby={lobby} playerId={playerId} onLeave={onLeave} points={points} areas={areas} onPick={pickMode || questionPick ? handlePick : null} />

      <div className="map-controls">
        {controls}
        {pickHint && <p className="map-controls-hint">{pickHint}</p>}
        {message && <p className={message.isError ? 'error' : 'map-controls-hint'}>{message.text}</p>}
        {asked.length > 0 && (
          <ul className="answer-list">
            {asked.map((entry) => (
              <li key={entry.number} className={isStale(entry) ? 'stale' : undefined}>
                {describeAnswer(entry.answer, entry.number)}
                {isStale(entry) && ' (vor einem Ausscheiden)'}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
