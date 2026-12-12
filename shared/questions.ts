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

export type RadarRadius = 250 | 500 | 1000 | 2000 | 5000;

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
// Ort im Umkreis (POI aus der Datenbank)
// ---------------------------------------------------------------------------

/** Gruppen der POIs in der Datenbank: OSM (backend/src/seeds/osm-pois.ts) und Haltestellen (wiener-linien-stations.ts) */
export type PoiGroup = 'sight' | 'historic' | 'school' | 'food' | 'transport';

/** Ein POI, wie ihn Suche und Antworten ans Frontend schicken */
export interface PoiSummary {
  id: number;
  name: string;
  /** z. B. 'museum', 'cafe', 'school' */
  category: string;
  categoryGroup: PoiGroup;
  /** Aus OSM `addr:street`, unterscheidet gleichnamige Orte; fehlt bei etwa einem Drittel und bei Haltestellen */
  street: string | null;
  /** Linien einer Haltestelle, z. B. ['U1', 'U3', '1A']; leer bei allen anderen Orten */
  lines: string[];
  position: LngLat;
}

export type PoiRadius = 200 | 500 | 1000;

/** Liegt ein Versteck innerhalb des Radius um einen gewählten Ort? */
export interface PoiRadiusQuestion {
  type: 'poiRadius';
  poiId: number;
  radiusMeters: PoiRadius;
}

export interface PoiRadiusAnswer {
  type: 'poiRadius';
  poi: PoiSummary;
  radiusMeters: PoiRadius;
  within: boolean;
}

// ---------------------------------------------------------------------------
// Unions: neue Fragentypen hier je eine Zeile ergänzen
// ---------------------------------------------------------------------------

/** Fragen gelten für alle Verstecke, die noch im Spiel sind (ohne das eigene), und werden vom Server beantwortet */
export type Question =
  | RadarQuestion
  | ThermometerQuestion
  | PoiRadiusQuestion;

export type Answer =
  | RadarAnswer
  | ThermometerAnswer
  | PoiRadiusAnswer;

export type QuestionType = Question['type'];

/** Antwort passend zum Fragentyp, z. B. `AnswerOf<'radar'>` */
export type AnswerOf<T extends QuestionType> = Extract<Answer, { type: T }>;
export type QuestionOf<T extends QuestionType> = Extract<Question, { type: T }>;
