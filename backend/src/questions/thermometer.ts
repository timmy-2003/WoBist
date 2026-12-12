import { nearestDistanceMeters } from '../geo.ts';
import { parseLngLat } from '../lobby/lobbies.ts';
import type { QuestionHandler } from './types.ts';

/** Liegt das nächstgelegene Versteck näher an Punkt A oder an Punkt B? */
export const answerThermometer: QuestionHandler<'thermometer'> = (question, { otherHidingSpots }) => {
  const pointA = parseLngLat(question.pointA);
  const pointB = parseLngLat(question.pointB);
  // Das Versteck, das einem der beiden Punkte am nächsten liegt, entscheidet
  const closer =
    nearestDistanceMeters(pointA, otherHidingSpots) <= nearestDistanceMeters(pointB, otherHidingSpots) ? 'A' : 'B';
  return { type: 'thermometer', pointA, pointB, closer };
};
