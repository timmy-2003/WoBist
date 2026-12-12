import type { Answer, LngLat, Question, RadarRadius } from '../../../shared/socket-events.ts';
import { distanceMeters } from '../geo.ts';
import { getQuestionContext, LobbyError, parseLngLat } from '../lobby/lobbies.ts';

const RADAR_RADII: readonly number[] = [500, 1000, 2000, 5000] satisfies RadarRadius[];

const nearestDistance = (point: LngLat, hidingSpots: LngLat[]) =>
  Math.min(...hidingSpots.map((hidingSpot) => distanceMeters(point, hidingSpot)));

/** Beantwortet eine Frage automatisch anhand aller Verstecke, die noch im Spiel sind (ohne das eigene) */
export function answerQuestion(
  lobbyId: string,
  askerId: string,
  rawQuestion: unknown,
): { answer: Answer; hidingSpotCount: number } {
  const question = (rawQuestion ?? {}) as Partial<Question>;
  const { asker, otherHidingSpots } = getQuestionContext(lobbyId, askerId);
  const hidingSpotCount = otherHidingSpots.length;

  switch (question.type) {
    case 'radar': {
      const { radiusMeters } = question;
      if (radiusMeters === undefined || !RADAR_RADII.includes(radiusMeters)) {
        throw new LobbyError('Diesen Radius gibt es nicht.');
      }
      // „Von mir“ heißt von der aktuell gesetzten Position, nicht vom eigenen Versteck
      const center = asker.position;
      if (!center) throw new LobbyError('Setze zuerst deine Position, das Radar misst von dort aus.');

      const within = nearestDistance(center, otherHidingSpots) <= radiusMeters;
      return { answer: { type: 'radar', center, radiusMeters, within }, hidingSpotCount };
    }
    case 'thermometer': {
      const pointA = parseLngLat(question.pointA);
      const pointB = parseLngLat(question.pointB);
      // Das Versteck, das einem der beiden Punkte am nächsten liegt, entscheidet
      const closer = nearestDistance(pointA, otherHidingSpots) <= nearestDistance(pointB, otherHidingSpots) ? 'A' : 'B';
      return { answer: { type: 'thermometer', pointA, pointB, closer }, hidingSpotCount };
    }
    default:
      throw new LobbyError('Diese Frage gibt es nicht.');
  }
}
