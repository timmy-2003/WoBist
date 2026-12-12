import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
import { isInVienna } from '../lib/vienna.ts';

// Aufbau: Leben in der Kopfzeile (GameMap), Hinweis oben mittig (geführte Schritte, Punktauswahl), Toolbar mit einem Icon pro Suchtyp
// (Phone rechts unten, Laptop unten mittig) und ein kleines Fenster über der Toolbar für Formular,
// Antworten und Meldungen.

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
  /** Zeitpunkt der Antwort (ms), für Limits wie beim Radar; fehlt bei Einträgen aus älteren Versionen */
  askedAt?: number;
}

interface Message {
  text: string;
  /** success nur bei einem Treffer; ein Fehltipp ist kein Erfolg und wird neutral angezeigt */
  tone: 'success' | 'info' | 'error';
}

/** Was das Fenster über der Toolbar zeigt: ein Frage-Formular oder alle Antworten */
type Panel = QuestionType | 'history';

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
/** Kartenpunkt des noch nicht bestätigten Verstecks */
const HIDING_SPOT_PREVIEW = 'hiding-spot-preview';
/** Gleiche Meldung wie im Backend (lobby/lobbies.ts) */
const OUTSIDE_VIENNA = 'Dein Versteck muss in Wien liegen.';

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

/** Sekunden, bis ein Fragentyp mit Limit wieder geht; 0, wenn er jetzt geht */
function cooldownSeconds(type: QuestionType, asked: AskedQuestion[], now: number): number {
  const { limit } = questionUis[type];
  if (!limit) return 0;
  const recent = asked
    .filter((entry) => entry.answer.type === type && entry.askedAt !== undefined && now - entry.askedAt < limit.windowMs)
    .map((entry) => entry.askedAt as number)
    .sort((a, b) => a - b);
  if (recent.length < limit.count) return 0;
  // Wieder frei, sobald die älteste der letzten `count` Fragen aus dem Zeitfenster fällt
  return Math.ceil((recent[recent.length - limit.count] + limit.windowMs - now) / 1000);
}

const shortLabel = (type: QuestionType) => questionUis[type].label.split(':')[0];
const questionPrompt = (type: QuestionType) => questionUis[type].label.split(':').slice(1).join(':').trim();

const toolIcons = {
  guess: (
    <>
      <circle cx="12" cy="12" r="7" />
      <circle cx="12" cy="12" r="2" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
    </>
  ),
  history: (
    <>
      <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
      <path d="M3 3v5h5M12 7v5l3 2" />
    </>
  ),
};

interface ToolButtonProps {
  icon: ReactNode;
  label: string;
  pressed: boolean;
  disabled?: boolean;
  /** Kleine Zahl oben rechts, z. B. Wartezeit oder Anzahl Antworten */
  badge?: string;
  title?: string;
  onClick: () => void;
}

function ToolButton({ icon, label, pressed, disabled, badge, title, onClick }: ToolButtonProps) {
  return (
    <button type="button" className="game-tool" aria-pressed={pressed} disabled={disabled} title={title ?? label} onClick={onClick}>
      <svg viewBox="0 0 24 24" aria-hidden="true">{icon}</svg>
      <span className="game-tool-label">{label}</span>
      {badge && <span className="game-tool-badge">{badge}</span>}
    </button>
  );
}

interface GuideProps {
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
}

function Guide({ title, children, actions }: GuideProps) {
  return (
    <div className="game-guide" role="status">
      <strong>{title}</strong>
      {children && <p>{children}</p>}
      {actions && <div className="game-guide-actions">{actions}</div>}
    </div>
  );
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
  const [guessing, setGuessing] = useState(false);
  // Vorschau des Verstecks vor dem Bestätigen; ein Versteck lässt sich danach nicht mehr ändern
  const [pendingHidingSpot, setPendingHidingSpot] = useState<LngLat | null>(null);
  const [questionPick, setQuestionPick] = useState<QuestionPick | null>(null);
  // Die Auswahl wird asynchron fortgesetzt; der Ref hält immer den aktuellen Stand
  const questionPickRef = useRef<QuestionPick | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const askedStorageKey = `${ASKED_KEY_PREFIX}${lobby.gameId}`;
  const [asked, setAsked] = useState<AskedQuestion[]>(() => loadAsked(askedStorageKey));
  const questionInFlight = useRef(false);
  const nextQuestionNumber = useRef(Math.max(0, ...asked.map((entry) => entry.number)) + 1);
  const [questionPending, setQuestionPending] = useState(false);
  const [activeQuestion, setActiveQuestion] = useState<number | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  // Die neueste Antwort steht über der Toolbar, bis man sie schließt
  const [showLatest, setShowLatest] = useState(false);
  // Vorschau des offenen Formulars, z. B. der gewählte Ort vor dem Fragen
  const [questionPreview, setQuestionPreview] = useState<AnswerMapLayers | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => saveAsked(askedStorageKey, asked), [askedStorageKey, asked]);

  const me = lobby.players.find((player) => player.id === playerId);
  const others = lobby.players.filter((player) => player.id !== playerId && !player.eliminated);
  // Antworten von vor einem Ausscheiden können sich auf ein Versteck beziehen, das nicht mehr im Spiel ist
  const isStale = (entry: AskedQuestion) => entry.hidingSpotCount > others.length;

  // Geführte Schritte: zuerst das Versteck, dann die eigene Such-Position, jeweils sofort aktiv
  const setupStep: 'hidingSpot' | 'position' | null =
    !me || me.eliminated ? null
      : lobby.status === 'hiding' && !hidingSpot ? 'hidingSpot'
        : !me.position ? 'position'
          : null;
  const canSearch = lobby.status === 'seeking' && !!me && !me.eliminated && setupStep === null;

  const cooldowns = Object.fromEntries(questionTypes.map((type) => [type, cooldownSeconds(type, asked, now)])) as Record<QuestionType, number>;
  const anyCooldown = Object.values(cooldowns).some((seconds) => seconds > 0);

  // Wartezeiten sekündlich herunterzählen, nur solange es eine gibt
  useEffect(() => {
    if (!anyCooldown) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [anyCooldown]);

  const updateQuestionPick = (next: QuestionPick | null) => {
    questionPickRef.current = next;
    setQuestionPick(next);
  };

  const pickPoints = (requests: PickRequest[]): Promise<LngLat[] | null> => {
    questionPickRef.current?.resolve(null);
    setGuessing(false);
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
      // Die eigene Position verschiebt man per Drag and Drop
      points.push({ key: `player-${player.id}`, position: player.position, label: player.name, variant, draggable: variant === 'own' });
    }
    if (hidingSpot) {
      points.push({ key: 'hiding-spot', position: hidingSpot, label: 'Dein Versteck', variant: 'hiding-spot' });
    } else if (pendingHidingSpot) {
      // Bis zum Bestätigen per Tipp oder Drag and Drop verschiebbar
      points.push({ key: HIDING_SPOT_PREVIEW, position: pendingHidingSpot, label: 'Hier verstecken?', variant: 'hiding-spot', faded: true, draggable: true });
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
  }, [lobby.players, lobby.guesses, lobby.guessRadiusMeters, playerId, hidingSpot, pendingHidingSpot, asked, activeQuestion, questionPick, questionPreview, others.length]);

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
      const askedAt = Date.now();
      const entry: AskedQuestion = {
        number: nextQuestionNumber.current++,
        answer: result.answer,
        hidingSpotCount: result.hidingSpotCount,
        askedAt,
      };
      setNow(askedAt);
      setAsked((current) => [entry, ...current]);
      setActiveQuestion(entry.number);
      if (question.type !== 'thermometer') {
        setPanel((current) => current === question.type ? null : current);
      }
      setShowLatest(true);
    } catch {
      showError('Die Frage konnte nicht gesendet werden. Bitte versuche es erneut.');
    } finally {
      questionInFlight.current = false;
      setQuestionPending(false);
    }
  };

  // Der Ablauf gehört zum Werkzeug, nicht zum während der Auswahl ausgeblendeten Formular.
  const thermometerActions = useRef({ ask, pickPoints });
  thermometerActions.current = { ask, pickPoints };
  useEffect(() => {
    if (panel !== 'thermometer' || !canSearch) return;
    let active = true;
    const run = async () => {
      while (active) {
        const picked = await thermometerActions.current.pickPoints([
          { label: 'A', hint: 'Tippe auf die Karte für Punkt A.' },
          { label: 'B', hint: 'Tippe auf die Karte für Punkt B.' },
        ]);
        if (!active || !picked) return;
        await thermometerActions.current.ask({ type: 'thermometer', pointA: picked[0], pointB: picked[1] });
      }
    };
    void run();
    return () => {
      active = false;
      questionPickRef.current?.resolve(null);
      questionPickRef.current = null;
      setQuestionPick(null);
    };
  }, [panel, canSearch]);

  const beginPointMove = useCallback(() => {
    setPanel((current) => current === 'thermometer' ? null : current);
    questionPickRef.current?.resolve(null);
    questionPickRef.current = null;
    setQuestionPick(null);
    setGuessing(false);
    setMessage(null);
  }, []);

  const movePoint = async (key: string, position: LngLat): Promise<boolean> => {
    if (key === HIDING_SPOT_PREVIEW) {
      // false: Der Marker springt an seine alte Stelle zurück
      if (!isInVienna(position)) {
        showError(OUTSIDE_VIENNA);
        return false;
      }
      setMessage(null);
      setPendingHidingSpot(position);
      return true;
    }
    try {
      const error = await onSetPosition(position);
      showError(error);
      return error === null;
    } catch {
      showError('Die Position konnte nicht gespeichert werden. Bitte versuche es erneut.');
      return false;
    }
  };

  const confirmHidingSpot = async () => {
    if (!pendingHidingSpot) return;
    const error = await onSetHidingSpot(pendingHidingSpot);
    showError(error);
    if (!error) setPendingHidingSpot(null);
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

    if (setupStep === 'hidingSpot') {
      if (!isInVienna(lngLat)) {
        showError(OUTSIDE_VIENNA);
        return;
      }
      setMessage(null);
      setPendingHidingSpot(lngLat);
      return;
    }
    if (setupStep === 'position') {
      showError(await onSetPosition(lngLat));
      return;
    }
    if (guessing) {
      setGuessing(false);
      const result = await onGuess(lngLat);
      if (!result.ok) {
        showError(result.error);
        return;
      }
      setShowLatest(false);
      setMessage({ text: describeGuess(result), tone: result.foundPlayerNames.length > 0 ? 'success' : 'info' });
    }
  };

  const closeSheet = () => {
    setPanel(null);
    setMessage(null);
    setShowLatest(false);
  };

  const toggleGuessing = () => {
    cancelQuestionPick();
    closeSheet();
    setGuessing((current) => !current);
  };

  const togglePanel = (next: Panel) => {
    cancelQuestionPick();
    setGuessing(false);
    setMessage(null);
    setShowLatest(false);
    setPanel((current) => (current === next ? null : next));
  };

  // Hinweis oben mittig: immer nur der eine Schritt, der gerade dran ist
  let guide: ReactNode = null;
  if (questionPick) {
    guide = (
      <Guide
        title={`Punkt ${questionPick.picked.length + 1} von ${questionPick.requests.length}`}
        actions={<button type="button" className="secondary" onClick={() => { cancelQuestionPick(); setPanel(null); }}>Abbrechen</button>}
      >
        {questionPick.requests[questionPick.picked.length].hint}
      </Guide>
    );
  } else if (setupStep === 'hidingSpot') {
    guide = (
      <Guide
        title="Wähle ein Versteck aus"
        actions={pendingHidingSpot && <button type="button" onClick={() => void confirmHidingSpot()}>Hier verstecken</button>}
      >
        {pendingHidingSpot
          ? 'Passt der Ort? Ziehe das Versteck oder tippe woanders hin, um es zu verschieben. Nach dem Bestätigen lässt es sich nicht mehr ändern.'
          : 'Tippe auf die Karte.'}
      </Guide>
    );
  } else if (setupStep === 'position') {
    guide = (
      <Guide title="Wähle deine aktuelle Such-Position aus">
        Tippe auf die Karte. Später verschiebst du sie, indem du deinen Marker ziehst.
      </Guide>
    );
  } else if (lobby.status === 'hiding') {
    const hidden = lobby.players.filter((player) => player.hasHidingSpot).length;
    const waitingFor = lobby.players.filter((player) => !player.hasHidingSpot).map((player) => player.name);
    guide = (
      <Guide title="Warte auf die anderen">
        {hidden} von {lobby.players.length} versteckt. Noch nicht fertig: {waitingFor.join(', ')}
      </Guide>
    );
  } else if (me?.eliminated) {
    guide = (
      <Guide title="Du bist ausgeschieden">
        Du schaust jetzt zu. {others.length} {others.length === 1 ? 'Person ist' : 'Personen sind'} noch unentdeckt.
      </Guide>
    );
  } else if (guessing) {
    guide = (
      <Guide title="Tipp abgeben" actions={<button type="button" className="secondary" onClick={() => setGuessing(false)}>Abbrechen</button>}>
        Tippe auf die Karte, wo du ein Versteck vermutest.
      </Guide>
    );
  }

  const latest = asked[0];
  const answerItem = (entry: AskedQuestion) => (
    <>
      <div className="question-result-heading">
        <span className="question-number">#{entry.number}</span>
        <strong>{shortLabel(entry.answer.type)}</strong>
        {isStale(entry) && <small className="question-stale">Vor einem Ausscheiden</small>}
      </div>
      {/* Nummer und Typ stehen schon in der Überschrift: „#3 Radar: …“ → „…“ */}
      <p>{describeAnswer(entry.answer, entry.number).replace(/^#\d+\s*[^:]*:\s*/, '')}</p>
      <button
        type="button"
        className="question-map-button"
        aria-pressed={activeQuestion === entry.number}
        onClick={() => setActiveQuestion((current) => (current === entry.number ? null : entry.number))}
      >
        {activeQuestion === entry.number ? 'Auf Karte ausblenden' : 'Auf Karte zeigen'}
      </button>
    </>
  );

  // Das letzte Ergebnis bleibt unten sichtbar, während das nächste Paar gewählt wird.
  const showThermometerAnswer = panel === 'thermometer' && showLatest && latest?.answer.type === 'thermometer';
  let sheetContent: ReactNode = null;
  if (panel === 'history') {
    sheetContent = (
      <section aria-label="Deine Antworten">
        <span className="question-eyebrow">DEINE ANTWORTEN</span>
        <ol className="question-history-list">
          {asked.map((entry) => (
            <li key={entry.number} className={isStale(entry) ? 'is-stale' : ''}>{answerItem(entry)}</li>
          ))}
        </ol>
      </section>
    );
  } else if (showThermometerAnswer) {
    sheetContent = (
      <section className="question-result" aria-label="Neueste Antwort" aria-live="polite">
        {answerItem(latest)}
      </section>
    );
  } else if (panel) {
    const QuestionForm = questionUis[panel].Form;
    sheetContent = (
      <section className="question-composer" aria-label={`Frage: ${shortLabel(panel)}`}>
        <span className="question-eyebrow">{shortLabel(panel).toUpperCase()}</span>
        <p className="question-prompt">{questionPrompt(panel) || questionUis[panel].label}</p>
        <fieldset className="question-form" disabled={questionPending || questionPick !== null}>
          <legend className="question-sr-only">Frage vorbereiten</legend>
          <QuestionForm key={panel} onAsk={ask} pickPoints={pickPoints} onPreview={setQuestionPreview} position={me?.position} />
        </fieldset>
        {questionPending && <StatusMessage tone="loading">Frage wird ausgewertet …</StatusMessage>}
      </section>
    );
  } else if (showLatest && latest) {
    sheetContent = (
      <section className="question-result" aria-label="Neueste Antwort" aria-live="polite">
        {answerItem(latest)}
      </section>
    );
  }

  // Formulare während der Punktauswahl ausblenden; die Thermometer-Antwort bleibt unten.
  const showSheetContent = !questionPick || showThermometerAnswer;
  const sheetVisible = (sheetContent !== null && showSheetContent) || message !== null;

  return (
    <div className="game">
      <GameMap
        lobby={lobby}
        playerId={playerId}
        onLeave={onLeave}
        onPointMoveStart={beginPointMove}
        onPointMove={movePoint}
        points={points}
        areas={areas}
        onPick={questionPick || setupStep || guessing ? handlePick : null}
        focus={questionPreview?.points?.[0]?.position ?? null}
      />

      {guide}

      {sheetVisible && (
        <div className="game-sheet">
          <button type="button" className="game-sheet-close" aria-label="Schließen" onClick={closeSheet}>×</button>
          {message && <StatusMessage tone={message.tone}>{message.text}</StatusMessage>}
          {showSheetContent && sheetContent}
        </div>
      )}

      {canSearch && (
        <nav className="game-toolbar" aria-label="Suche">
          <ToolButton icon={toolIcons.guess} label="Tipp" pressed={guessing} onClick={toggleGuessing} />
          {questionTypes.map((type) => (
            <ToolButton
              key={type}
              icon={questionUis[type].icon}
              label={shortLabel(type)}
              pressed={panel === type}
              disabled={cooldowns[type] > 0}
              badge={cooldowns[type] > 0 ? `${cooldowns[type]}s` : undefined}
              title={cooldowns[type] > 0 ? `${shortLabel(type)} wieder in ${cooldowns[type]} s` : questionUis[type].label}
              onClick={() => togglePanel(type)}
            />
          ))}
          <ToolButton
            icon={toolIcons.history}
            label="Antworten"
            pressed={panel === 'history'}
            disabled={asked.length === 0}
            badge={asked.length > 0 ? String(asked.length) : undefined}
            onClick={() => togglePanel('history')}
          />
        </nav>
      )}
    </div>
  );
}
