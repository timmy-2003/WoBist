import type { ComponentType, ReactNode } from 'react';
import type { AnswerOf, LngLat, Question, QuestionType } from '../../../shared/socket-events.ts';
import type { MapArea, MapPoint } from '../components/GameMap.tsx';

/** Ein Punkt, den die Frage auf der Karte abfragt, z. B. Punkt A beim Thermometer */
export interface PickRequest {
  /** Kurze Beschriftung des Markers, solange die Frage läuft */
  label: string;
  /** Anleitung über der Karte */
  hint: string;
}

export interface QuestionFormProps {
  /** Aktuelle Suchposition, z. B. als Mittelpunkt der Radarvorschau */
  position?: LngLat | null;
  /** Schickt die Frage an den Server; Antwort und Fehler zeigt GameScreen an */
  onAsk: (question: Question) => Promise<void>;
  /** Lässt nacheinander Punkte auf der Karte wählen; null, wenn abgebrochen */
  pickPoints: (requests: PickRequest[]) => Promise<LngLat[] | null>;
  /**
   * Zeigt vor dem Fragen etwas auf der Karte, z. B. einen gewählten Ort; null entfernt es.
   * Die Karte fliegt zum ersten Punkt. Beim Schließen des Formulars wird die Vorschau entfernt.
   */
  onPreview: (layers: AnswerMapLayers | null) => void;
}

/** Was auf der Karte zu einer Antwort gezeigt wird */
export interface AnswerMapLayers {
  points?: MapPoint[];
  areas?: MapArea[];
}

/** Alles, was das Frontend zu einem Fragentyp wissen muss */
export interface QuestionUi<T extends QuestionType> {
  type: T;
  /** „Kurzname: Frage“; der Kurzname steht in der Toolbar */
  label: string;
  /** SVG-Inhalt (viewBox 0 0 24 24, Linien) für den Button in der Toolbar */
  icon: ReactNode;
  /** Optional: höchstens `count` Fragen pro `windowMs`; muss zur Prüfung im Backend passen */
  limit?: { count: number; windowMs: number };
  /** Eingabe der Parameter, inklusive Button zum Fragen */
  Form: ComponentType<QuestionFormProps>;
  /** Antwort als Satz; `number` ist die laufende Nummer der Frage (#1, #2, …) */
  describe: (answer: AnswerOf<T>, number: number) => string;
  /** Optional: Darstellung auf der Karte; `faded`, wenn die Antwort veraltet ist */
  toMap?: (answer: AnswerOf<T>, number: number, faded: boolean) => AnswerMapLayers;
}

export type QuestionUis = { [T in QuestionType]: QuestionUi<T> };
