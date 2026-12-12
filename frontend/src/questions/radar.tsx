import { useEffect, useState } from 'react';
import type { RadarRadius } from '../../../shared/socket-events.ts';
import { formatDistance } from '../lib/geo.ts';
import type { QuestionFormProps, QuestionUi } from './types.ts';

const RADAR_RADII: RadarRadius[] = [250, 500, 1000];

function RadarForm({ onAsk, onPreview, position }: QuestionFormProps) {
  const [radius, setRadius] = useState<RadarRadius>(500);
  useEffect(() => {
    onPreview(position ? { areas: [{ center: position, radiusMeters: radius, variant: 'preview' }] } : null);
  }, [position, radius, onPreview]);
  useEffect(() => () => onPreview(null), [onPreview]);

  return (
    <>
      <label htmlFor="radar-radius">Suchradius um deine Position</label>
      <select id="radar-radius" value={radius} onChange={(event) => setRadius(Number(event.target.value) as RadarRadius)}>
        {RADAR_RADII.map((option) => (
          <option key={option} value={option}>
            {formatDistance(option)}
          </option>
        ))}
      </select>
      <p className="question-explanation">Der Kreis zeigt deinen Suchbereich um den eigenen Marker. Ziehe ihn, um die Suchposition zu ändern.</p>
      <button type="button" disabled={!position} onClick={() => void onAsk({ type: 'radar', radiusMeters: radius })}>
        Frage senden →
      </button>
    </>
  );
}

export const radarUi: QuestionUi<'radar'> = {
  type: 'radar',
  label: 'Radar: Ist ein Versteck in meiner Nähe?',
  icon: (
    <>
      <circle cx="12" cy="12" r="2" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="10" />
    </>
  ),
  // Wie RADAR_LIMIT und RADAR_WINDOW_MS in backend/src/questions/radar.ts
  limit: { count: 2, windowMs: 60_000 },
  Form: RadarForm,
  describe: (answer, number) =>
    `#${number} Radar: ${answer.within ? 'Ein Versteck ist' : 'Kein Versteck ist'} innerhalb von ${formatDistance(answer.radiusMeters)}.`,
  toMap: (answer, _number, faded) => ({
    areas: [
      {
        center: answer.center,
        radiusMeters: answer.radiusMeters,
        variant: answer.within ? 'radar-within' : 'radar-outside',
        faded,
      },
    ],
  }),
};
