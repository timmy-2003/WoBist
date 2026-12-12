import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  Answer,
  GuessResult,
  LngLat,
  LobbyState,
  Question,
  QuestionResult,
  QuestionType,
} from '../../../shared/socket-events.ts';
import { answerToMap, describeAnswer, questionTypes, questionUis, type AnswerMapLayers, type PickRequest } from '../questions/index.ts';
import './GameScreen.css';
import StatusMessage from './StatusMessage.tsx';
import GameMap, { type MapArea, type MapPoint } from './GameMap.tsx';

/** Eigene Aktionen auf der Karte; Punkte für Fragen laufen über pickPoints() */
type PickMode = 'hidingSpot' | 'position' | 'guess';

const PICK_HINTS: Record<PickMode, string> = {
  hidingSpot: 'Tippe auf die Karte, um dein Versteck zu setzen.',
  position: 'Tippe auf die Karte, um deine aktuelle Position zu setzen.',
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
  /** success nur bei einem Treffer; ein Fehltipp ist kein Erfolg und wird neutral angezeigt */
  tone: 'success' | 'info' | 'error';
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

const ASKED_KEY_PREFIX = 'wobist:asked:';

/** Antworten dieser Runde aus dem sessionStorage, damit sie ein Neuladen überstehen */
function loadAsked(storageKey: string): AskedQuestion[] {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey) ?? '[]') as AskedQuestion[];
  } catch {
    return [];
  }
}

function saveAsked(storageKey: string, asked: AskedQuestion[]): void {
  // Nur die aktuelle Runde behalten
  for (const key of Object.keys(sessionStorage)) {
    if (key.startsWith(ASKED_KEY_PREFIX) && key !== storageKey) sessionStorage.removeItem(key);
  }
  sessionStorage.setItem(storageKey, JSON.stringify(asked));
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
  const askedStorageKey = `${ASKED_KEY_PREFIX}${lobby.id}:${lobby.round}`;
  const [asked, setAsked] = useState<AskedQuestion[]>(() => loadAsked(askedStorageKey));
  const questionInFlight = useRef(false);
  const nextQuestionNumber = useRef(Math.max(0, ...asked.map((entry) => entry.number)) + 1);
  const [questionPending, setQuestionPending] = useState(false);
  const [activeQuestion, setActiveQuestion] = useState<number | null>(null);
  const [questionFormOpen, setQuestionFormOpen] = useState(false);
  const [questionType, setQuestionType] = useState<QuestionType>(questionTypes[0]);
  // Vorschau des offenen Formulars, z. B. der gewählte Ort vor dem Fragen
  const [questionPreview, setQuestionPreview] = useState<AnswerMapLayers | null>(null);

  useEffect(() => saveAsked(askedStorageKey, asked), [askedStorageKey, asked]);

  const me = lobby.players.find((player) => player.id === playerId);
  // Nur die erste Position wird per Tipp gesetzt, danach wird der eigene Marker gezogen
  const positionControl = me?.position
    ? <p className="map-controls-hint">Deine Position änderst du, indem du deinen Marker auf der Karte ziehst.</p>
    : null;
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
    for (const entry of asked.filter((question) => question.number === activeQuestion)) {
      const layers = answerToMap(entry.answer, entry.number, isStale(entry));
      points.push(...(layers.points ?? []));
      areas.push(...(layers.areas ?? []));
    }
    points.push(...(questionPreview?.points ?? []));
    areas.push(...(questionPreview?.areas ?? []));
    questionPick?.picked.forEach((position, index) => {
      points.push({ key: `pick-${index}`, position, label: questionPick.requests[index].label, variant: 'thermometer' });
    });
    return { points, areas };
    // isStale hängt nur von others.length ab
  }, [lobby.players, lobby.guesses, lobby.guessRadiusMeters, playerId, hidingSpot, asked, activeQuestion, questionPick, questionPreview, others.length]);

  const showError = (error: string | null) => setMessage(error ? { text: error, tone: 'error' } : null);

  const ask = async (question: Question) => {
    // Der Ref sperrt auch zwei Klicks vor dem nächsten React-Render.
    if (questionInFlight.current) return;
    questionInFlight.current = true;
    setQuestionPending(true);
    setMessage(null);
    try {
      const result = await onAsk(question);
      if (!result.ok) {
        showError(result.error);
        return;
      }
      const entry: AskedQuestion = {
        number: nextQuestionNumber.current++,
        answer: result.answer,
        hidingSpotCount: result.hidingSpotCount,
      };
      setAsked((current) => [entry, ...current]);
      setActiveQuestion(entry.number);
      setQuestionFormOpen(false);
    } catch {
      showError('Die Frage konnte nicht gesendet werden. Bitte versuche es erneut.');
    } finally {
      questionInFlight.current = false;
      setQuestionPending(false);
    }
  };

  const beginPositionMove = useCallback(() => {
    questionPickRef.current?.resolve(null);
    questionPickRef.current = null;
    setQuestionPick(null);
    setPickMode(null);
    setMessage(null);
  }, []);

  const movePosition = async (position: LngLat): Promise<boolean> => {
    try {
      const error = await onSetPosition(position);
      showError(error);
      return error === null;
    } catch {
      showError('Die Position konnte nicht gespeichert werden. Bitte versuche es erneut.');
      return false;
    }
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
        if (!result.ok) {
          showError(result.error);
          break;
        }
        setMessage({ text: describeGuess(result), tone: result.foundPlayerNames.length > 0 ? 'success' : 'info' });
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
      className={pickMode === mode ? 'is-selected' : 'secondary'}
      aria-pressed={pickMode === mode}
      disabled={disabled || questionPending || questionPick !== null}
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
        <div className="game-phase-heading"><span className="game-phase-icon" aria-hidden="true">⌂</span><div><span className="question-eyebrow">SCHRITT 1 VON 2</span><strong>Dein geheimer Ort</strong></div></div>
        <p className="map-controls-hint">
          {hidingSpot
            ? `Warte auf: ${waitingFor.join(', ')}`
            : 'Setze dein Versteck. Danach kannst du es nicht mehr ändern.'}
        </p>
        <div className="game-ready-progress"><div><span>Verstecke gewählt</span><strong>{lobby.players.filter((player) => player.hasHidingSpot).length} / {lobby.players.length}</strong></div><progress aria-label="Gewählte Verstecke" value={lobby.players.filter((player) => player.hasHidingSpot).length} max={Math.max(1, lobby.players.length)} /></div>
        <div className="map-controls-buttons">
          {pickButton('hidingSpot', hidingSpot ? 'Versteck gesetzt' : 'Versteck setzen', hidingSpot !== null)}
          {!me?.position && pickButton('position', 'Aktuelle Position setzen')}
        </div>
        {positionControl}
      </>
    );
  } else if (me?.eliminated) {
    controls = (
      <>
        <div className="game-spectator-symbol" aria-hidden="true">◎</div>
        <span className="question-eyebrow">WEITER MIT DABEI</span>
        <strong>Du schaust jetzt zu.</strong>
        <p className="map-controls-hint">Du bist ausgeschieden. Verfolge die Suche auf der Karte – in der nächsten Runde bist du wieder dabei.</p>
        <StatusMessage>{others.length} {others.length === 1 ? 'Person ist' : 'Personen sind'} noch unentdeckt.</StatusMessage>
      </>
    );
  } else {
    controls = (
      <>
        <div className="map-controls-status">
          <div className="game-phase-title"><span className="question-eyebrow">SCHRITT 2 VON 2</span><strong>Auf Spurensuche</strong></div>
          <span className="lives" aria-label={`${me?.lives ?? 0} Leben`}>
            {Array.from({ length: 3 }, (_, index) => <span key={index} aria-hidden="true" className={index < (me?.lives ?? 0) ? '' : 'life-empty'}>♥</span>)}
          </span>
        </div>
        <div className="game-opponents"><span>Noch unentdeckt</span><ul>{others.map((player) => <li key={player.id}>{player.name}</li>)}</ul></div>
        <div className="map-controls-buttons">
          {!me?.position && pickButton('position', 'Aktuelle Position setzen')}
          {pickButton('guess', 'Tipp abgeben')}
          <button
            type="button"
            className={questionFormOpen ? '' : 'secondary'}
            aria-expanded={questionFormOpen}
            aria-controls="question-composer"
            disabled={questionPending}
            onClick={() => {
              cancelQuestionPick();
              setPickMode(null);
              setQuestionFormOpen((open) => !open);
            }}
          >
            Frage stellen
          </button>
        </div>
        {positionControl}
        {questionFormOpen && !questionPick && (
          <section id="question-composer" className="question-composer" aria-label="Neue Frage">
            <span className="question-eyebrow">GRENZE DIE SUCHE EIN</span>
            <div className="question-type-tabs" aria-label="Fragentyp auswählen">
              {questionTypes.map((type) => <button key={type} type="button"
                aria-pressed={questionType === type} disabled={questionPending}
                className={questionType === type ? 'is-selected' : ''}
                onClick={() => { cancelQuestionPick(); setQuestionType(type); }}>
                {questionUis[type].label.split(':')[0]}
              </button>)}
            </div>
            <p className="question-prompt">{questionUis[questionType].label.split(':').slice(1).join(':').trim() || questionUis[questionType].label}</p>
            <fieldset className="question-form" disabled={questionPending || questionPick !== null}>
              <legend className="question-sr-only">Frage vorbereiten</legend>
              <QuestionForm key={questionType} onAsk={ask} pickPoints={pickPoints} onPreview={setQuestionPreview} />
            </fieldset>
            {questionPending && <StatusMessage tone="loading">Frage wird ausgewertet …</StatusMessage>}
          </section>
        )}
      </>
    );
  }

  const pickHint = questionPick ? questionPick.requests[questionPick.picked.length].hint : pickMode && PICK_HINTS[pickMode];

  return (
    <div className="game">
      <GameMap lobby={lobby} playerId={playerId} onLeave={onLeave} onPositionMoveStart={beginPositionMove} onPositionMove={movePosition} points={points} areas={areas} onPick={pickMode || questionPick ? handlePick : null} focus={questionPreview?.points?.[0]?.position ?? null} />

      <div className="map-controls game-action-panel" aria-label="Spielaktionen">
        {controls}
        {pickHint && <div className="question-pick-guide" role="status"><strong>{questionPick ? `Punkt ${questionPick.picked.length + 1} von ${questionPick.requests.length}` : 'Auf der Karte auswählen'}</strong><p>{pickHint}</p><button type="button" className="secondary" onClick={() => { cancelQuestionPick(); setPickMode(null); }}>Auswahl abbrechen</button></div>}
        {message && <StatusMessage tone={message.tone}>{message.text}</StatusMessage>}
        {asked[0] && (
          <section className="question-result" aria-label="Neueste Antwort" aria-live="polite">
            <div className="question-result-heading"><span className="question-eyebrow">NEUESTE ANTWORT</span><span className="question-number">#{asked[0].number}</span></div>
            <p>{describeAnswer(asked[0].answer, asked[0].number).replace(/^#\d+\s*/, '')}</p>
            {isStale(asked[0]) && <small className="question-stale">Vor einem Ausscheiden beantwortet – möglicherweise nicht mehr aktuell.</small>}
            <button type="button" className="question-map-button" aria-pressed={activeQuestion === asked[0].number} onClick={() => setActiveQuestion((current) => current === asked[0].number ? null : asked[0].number)}>{activeQuestion === asked[0].number ? 'Kartendarstellung ausblenden' : 'Auf Karte zeigen'}</button>
          </section>
        )}
        {asked.length > 1 && (
          <details className="question-history">
            <summary>Ältere Antworten <span>{asked.length - 1}</span></summary>
            <p className="question-history-hint">Wähle eine Antwort, um ihren Hinweis auf der Karte zu sehen.</p>
            <ol className="question-history-list">
              {asked.slice(1).map((entry) => <li key={entry.number} className={isStale(entry) ? 'is-stale' : ''}>
                <div><span className="question-number">#{entry.number}</span><strong>{questionUis[entry.answer.type].label.split(':')[0]}</strong>{isStale(entry) && <small>Veraltet</small>}</div>
                <p>{describeAnswer(entry.answer, entry.number).replace(/^#\d+\s*/, '')}</p>
                <button type="button" className="question-map-button" aria-pressed={activeQuestion === entry.number} onClick={() => setActiveQuestion((current) => current === entry.number ? null : entry.number)}>{activeQuestion === entry.number ? 'Kartendarstellung ausblenden' : 'Auf Karte zeigen'}</button>
              </li>)}
            </ol>
          </details>
        )}
      </div>
    </div>
  );
}
