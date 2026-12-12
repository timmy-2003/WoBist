import type { PoiRadius } from '../../../shared/questions.ts';
import { nearestDistanceMeters } from '../geo.ts';
import { getPoi, summarizePoi } from '../geodata/index.ts';
import { LobbyError } from '../lobby/lobbies.ts';
import type { QuestionHandler } from './types.ts';

const POI_RADII: readonly number[] = [200, 500, 1000] satisfies PoiRadius[];

/** Liegt ein Versteck innerhalb des Radius um einen gewählten Ort aus der Datenbank? */
export const answerPoiRadius: QuestionHandler<'poiRadius'> = ({ poiId, radiusMeters }, { otherHidingSpots }) => {
  if (radiusMeters === undefined || !POI_RADII.includes(radiusMeters)) {
    throw new LobbyError('Diesen Radius gibt es nicht.');
  }
  const poi = Number.isInteger(poiId) ? getPoi(poiId as number) : null;
  if (!poi) throw new LobbyError('Diesen Ort gibt es nicht.');

  const within = nearestDistanceMeters(poi.position, otherHidingSpots) <= radiusMeters;
  return { type: 'poiRadius', poi: summarizePoi(poi), radiusMeters, within };
};
