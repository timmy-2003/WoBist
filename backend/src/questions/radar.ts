import type { RadarRadius } from '../../../shared/questions.ts';
import { nearestDistanceMeters } from '../geo.ts';
import { LobbyError } from '../lobby/lobbies.ts';
import type { QuestionHandler } from './types.ts';

const RADAR_RADII: readonly number[] = [250, 500, 1000] satisfies RadarRadius[];

// Höchstens 2 Radar-Fragen pro Minute und Person; das Frontend zeigt dieselbe Grenze (frontend/src/questions/radar.tsx)
const RADAR_LIMIT = 2;
const RADAR_WINDOW_MS = 60_000;

/** Zeitpunkte der beantworteten Radar-Fragen pro Spieler-ID */
const radarTimes = new Map<string, number[]>();

function requireRadarAvailable(playerId: string, now: number): number[] {
  const recent = (radarTimes.get(playerId) ?? []).filter((time) => now - time < RADAR_WINDOW_MS);
  if (recent.length >= RADAR_LIMIT) {
    const seconds = Math.ceil((recent[0] + RADAR_WINDOW_MS - now) / 1000);
    throw new LobbyError(`Das Radar geht nur ${RADAR_LIMIT}-mal pro Minute. Wieder möglich in ${seconds} s.`);
  }
  return recent;
}

/** Liegt ein Versteck innerhalb des Radius um meine aktuelle Position? */
export const answerRadar: QuestionHandler<'radar'> = ({ radiusMeters }, { asker, otherHidingSpots }) => {
  if (radiusMeters === undefined || !RADAR_RADII.includes(radiusMeters)) {
    throw new LobbyError('Diesen Radius gibt es nicht.');
  }
  // „Von mir“ heißt von der aktuell gesetzten Position, nicht vom eigenen Versteck
  const center = asker.position;
  if (!center) throw new LobbyError('Setze zuerst deine Position, das Radar misst von dort aus.');

  // Erst nach allen Prüfungen zählen: Ungültige Anfragen verbrauchen kein Radar
  const now = Date.now();
  const recent = requireRadarAvailable(asker.id, now);
  radarTimes.set(asker.id, [...recent, now]);

  const within = nearestDistanceMeters(center, otherHidingSpots) <= radiusMeters;
  return { type: 'radar', center, radiusMeters, within };
};
