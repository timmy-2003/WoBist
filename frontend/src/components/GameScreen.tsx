import { useMemo, useState } from 'react';
import type {
  Answer,
  GuessResult,
  LngLat,
  LobbyState,
  Question,
  QuestionResult,
  RadarRadius,
} from '../../../shared/socket-events.ts';
import { formatDistance } from '../lib/geo.ts';
import GameMap, { type MapArea, type MapPoint } from './GameMap.tsx';

const RADAR_RADII: RadarRadius[] = [500, 1000, 2000, 5000];

type PickMode = 'hidingSpot' | 'position' | 'guess' | 'thermometerA' | 'thermometerB';

const PICK_HINTS: Record<PickMode, string> = {
  hidingSpot: 'Tippe auf die Karte, um dein Versteck zu setzen.',
  position: 'Tippe auf die Karte, um deine Position zu setzen.',
  guess: 'Tippe auf die Karte, wo du ein Versteck vermutest.',
  thermometerA: 'Tippe auf die Karte für Punkt A.',
  thermometerB: 'Tippe auf die Karte für Punkt B.',
};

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
  lobby: LobbyState;
  playerId: string;
  hidingSpot: LngLat | null;
  /** Liefern eine Fehlermeldung oder null bei Erfolg */
  onSetPosition: (position: LngLat) => Promise<string | null>;
  onSetHidingSpot: (hidingSpot: LngLat) => Promise<string | null>;
  onGuess: (position: LngLat) => Promise<GuessResult>;
  onAsk: (question: Question) => Promise<QuestionResult>;
  onLeave: () => void;
}

function describeAnswer({ number, answer }: AskedQuestion): string {
  if (answer.type === 'radar') {
    const result = answer.within ? 'Ein Versteck ist' : 'Kein Versteck ist';
    return `#${number} Radar: ${result} innerhalb von ${formatDistance(answer.radiusMeters)}.`;
  }
  const [nearer, farther] = answer.closer === 'A' ? ['A', 'B'] : ['B', 'A'];
  return `#${number} Thermometer: Das nächste Versteck liegt näher an ${nearer}${number} als an ${farther}${number}.`;
}

function describeGuess(result: Extract<GuessResult, { ok: true }>): string {
  if (result.foundPlayerNames.length > 0) {
    return `Treffer! Du hast ${result.foundPlayerNames.join(', ')} gefunden. Deine Leben sind wieder voll.`;
  }
  if (result.lives === 0) return 'Daneben. Du hast keine Leben mehr und bist ausgeschieden.';
  return `Daneben. Du hast noch ${result.lives} Leben.`;
}

export default function GameScreen({
  lobby,
  playerId,
  hidingSpot,
  onSetPosition,
  onSetHidingSpot,
  onGuess,
  onAsk,
  onLeave,
}: GameScreenProps) {
  const [pickMode, setPickMode] = useState<PickMode | null>(null);
  const [thermometerA, setThermometerA] = useState<LngLat | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const [asked, setAsked] = useState<AskedQuestion[]>([]);
  const [questionFormOpen, setQuestionFormOpen] = useState(false);
  const [questionType, setQuestionType] = useState<Question['type']>('radar');
  const [radarRadius, setRadarRadius] = useState<RadarRadius>(1000);

  const me = lobby.players.find((player) => player.id === playerId);
  const others = lobby.players.filter((player) => player.id !== playerId && !player.eliminated);
  // Antworten von vor einem Ausscheiden können sich auf ein Versteck beziehen, das nicht mehr im Spiel ist
  const isStale = (entry: AskedQuestion) => entry.hidingSpotCount > others.length;

  const points = useMemo(() => {
    const result: MapPoint[] = [];
    for (const player of lobby.players) {
      if (!player.position) continue;
      const variant = player.eliminated ? 'eliminated' : player.id === playerId ? 'own' : 'other';
      result.push({ key: `player-${player.id}`, position: player.position, label: player.name, variant });
    }
    if (hidingSpot) {
      result.push({ key: 'hiding-spot', position: hidingSpot, label: 'Dein Versteck', variant: 'hiding-spot' });
    }
    lobby.guesses.forEach((guess, index) => {
      const hit = guess.foundPlayerNames.length > 0;
      result.push({
        key: `guess-${index}`,
        position: guess.position,
        label: hit ? `${guess.playerName} fand ${guess.foundPlayerNames.join(', ')}` : `Tipp ${guess.playerName}`,
        variant: hit ? 'guess-hit' : 'guess-miss',
      });
    });
    for (const entry of asked) {
      const { number, answer } = entry;
      if (answer.type !== 'thermometer') continue;
      const variantFor = (point: 'A' | 'B') => (answer.closer === point ? 'thermometer-closer' : 'thermometer');
      const faded = isStale(entry);
      result.push(
        { key: `q${number}-a`, position: answer.pointA, label: `A${number}`, variant: variantFor('A'), faded },
        { key: `q${number}-b`, position: answer.pointB, label: `B${number}`, variant: variantFor('B'), faded },
      );
    }
    if (thermometerA) {
      result.push({ key: 'pending-a', position: thermometerA, label: 'A', variant: 'thermometer' });
    }
    return result;
  }, [lobby.players, lobby.guesses, playerId, hidingSpot, asked, thermometerA, others.length]);

  const areas = useMemo(() => {
    const result: MapArea[] = lobby.guesses
      .filter((guess) => guess.foundPlayerNames.length === 0)
      .map((guess) => ({ center: guess.position, radiusMeters: lobby.guessRadiusMeters, variant: 'miss' }));
    for (const entry of asked) {
      const { answer } = entry;
      if (answer.type !== 'radar') continue;
      result.push({
        center: answer.center,
        radiusMeters: answer.radiusMeters,
        variant: answer.within ? 'radar-within' : 'radar-outside',
        faded: isStale(entry),
      });
    }
    return result;
  }, [lobby.guesses, lobby.guessRadiusMeters, asked, others.length]);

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
    setMessage({ text: describeAnswer(entry), isError: false });
  };

  const handlePick = async (lngLat: LngLat) => {
    const mode = pickMode;
    setPickMode(mode === 'thermometerA' ? 'thermometerB' : null);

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
      case 'thermometerA':
        setThermometerA(lngLat);
        break;
      case 'thermometerB':
        setThermometerA(null);
        if (thermometerA) await ask({ type: 'thermometer', pointA: thermometerA, pointB: lngLat });
        break;
    }
  };

  const togglePickMode = (mode: PickMode) => {
    setMessage(null);
    setThermometerA(null);
    setPickMode((current) => (current === mode ? null : mode));
  };

  const askQuestion = () => {
    setMessage(null);
    if (questionType === 'thermometer') {
      setThermometerA(null);
      setPickMode('thermometerA');
      return;
    }
    void ask({ type: 'radar', radiusMeters: radarRadius });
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
  } else if (lobby.status === 'finished') {
    controls = (
      <>
        <strong>Spiel vorbei</strong>
        <p className="map-controls-hint">
          {lobby.winnerName ? `${lobby.winnerName} hat gewonnen!` : 'Niemand ist übrig geblieben.'}
        </p>
        <button type="button" onClick={onLeave}>
          Zurück zur Übersicht
        </button>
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
              onChange={(event) => setQuestionType(event.target.value as Question['type'])}
            >
              <option value="radar">Radar: Ist ein Versteck in meiner Nähe?</option>
              <option value="thermometer">Thermometer: Welcher Punkt hat das nächste Versteck?</option>
            </select>
            {questionType === 'radar' && (
              <select
                value={radarRadius}
                onChange={(event) => setRadarRadius(Number(event.target.value) as RadarRadius)}
              >
                {RADAR_RADII.map((radius) => (
                  <option key={radius} value={radius}>
                    innerhalb von {formatDistance(radius)} um meine Position
                  </option>
                ))}
              </select>
            )}
            <button type="button" onClick={askQuestion}>
              {questionType === 'radar' ? 'Fragen' : 'Punkte A und B wählen'}
            </button>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="game">
      <GameMap points={points} areas={areas} onPick={pickMode ? handlePick : null} />

      <div className="map-controls">
        {controls}
        {pickMode && <p className="map-controls-hint">{PICK_HINTS[pickMode]}</p>}
        {message && <p className={message.isError ? 'error' : 'map-controls-hint'}>{message.text}</p>}
        {asked.length > 0 && (
          <ul className="answer-list">
            {asked.map((entry) => (
              <li key={entry.number} className={isStale(entry) ? 'stale' : undefined}>
                {describeAnswer(entry)}
                {isStale(entry) && ' (vor einem Ausscheiden)'}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
