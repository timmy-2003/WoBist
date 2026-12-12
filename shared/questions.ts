// Fragentypen: Frage (Client → Server) und Antwort (Server → fragende Person).
// Nur Typen: Die Imports werden beim Ausführen entfernt.
//
// Neuen Fragentyp anlegen:
//   1. Hier je ein Interface für Frage und Antwort und beide Unions um eine Zeile erweitern.
//   2. Backend: backend/src/questions/<typ>.ts und in backend/src/questions/index.ts eintragen.
//   3. Frontend: frontend/src/questions/<typ>.tsx und in frontend/src/questions/index.ts eintragen.

import type { LngLat } from './socket-events.ts';

// ---------------------------------------------------------------------------
// Radar (nur Koordinaten)
// ---------------------------------------------------------------------------

export type RadarRadius = 500 | 1000 | 2000 | 5000;

/** Liegt ein Versteck innerhalb des Radius um meine aktuelle Position? */
export interface RadarQuestion {
  type: 'radar';
  radiusMeters: RadarRadius;
}

export interface RadarAnswer {
  type: 'radar';
  center: LngLat;
  radiusMeters: RadarRadius;
  within: boolean;
}

// ---------------------------------------------------------------------------
// Thermometer (nur Koordinaten)
// ---------------------------------------------------------------------------

/** Liegt das nächstgelegene Versteck näher an Punkt A oder an Punkt B? */
export interface ThermometerQuestion {
  type: 'thermometer';
  pointA: LngLat;
  pointB: LngLat;
}

export interface ThermometerAnswer {
  type: 'thermometer';
  pointA: LngLat;
  pointB: LngLat;
  closer: 'A' | 'B';
}

// ---------------------------------------------------------------------------
// Unions: neue Fragentypen hier je eine Zeile ergänzen
// ---------------------------------------------------------------------------

/** Fragen gelten für alle Verstecke, die noch im Spiel sind (ohne das eigene), und werden vom Server beantwortet */
export type Question =
  | RadarQuestion
  | ThermometerQuestion;

export type Answer =
  | RadarAnswer
  | ThermometerAnswer;

export type QuestionType = Question['type'];

/** Antwort passend zum Fragentyp, z. B. `AnswerOf<'radar'>` */
export type AnswerOf<T extends QuestionType> = Extract<Answer, { type: T }>;
export type QuestionOf<T extends QuestionType> = Extract<Question, { type: T }>;
