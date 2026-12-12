import type { RadarRadius } from '../../../shared/questions.ts';
import { nearestDistanceMeters } from '../geo.ts';
import { LobbyError } from '../lobby/lobbies.ts';
import type { QuestionHandler } from './types.ts';

const RADAR_RADII: readonly number[] = [250, 500, 1000, 2000, 5000] satisfies RadarRadius[];

/** Liegt ein Versteck innerhalb des Radius um meine aktuelle Position? */
export const answerRadar: QuestionHandler<'radar'> = ({ radiusMeters }, { asker, otherHidingSpots }) => {
  if (radiusMeters === undefined || !RADAR_RADII.includes(radiusMeters)) {
    throw new LobbyError('Diesen Radius gibt es nicht.');
  }
  // „Von mir“ heißt von der aktuell gesetzten Position, nicht vom eigenen Versteck
  const center = asker.position;
  if (!center) throw new LobbyError('Setze zuerst deine Position, das Radar misst von dort aus.');

  const within = nearestDistanceMeters(center, otherHidingSpots) <= radiusMeters;
  return { type: 'radar', center, radiusMeters, within };
};
