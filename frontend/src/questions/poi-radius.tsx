import { useEffect, useState } from 'react';
import type { PoiGroup, PoiRadius, PoiSummary } from '../../../shared/questions.ts';
import { formatDistance } from '../lib/geo.ts';
import type { QuestionFormProps, QuestionUi } from './types.ts';
import './poi-radius.css';

const POI_RADII: PoiRadius[] = [200, 500, 1000];
const MIN_QUERY_LENGTH = 2;
const SEARCH_DELAY_MS = 250;

const GROUP_LABELS: Record<PoiGroup | 'all', string> = {
  all: 'Alle Orte',
  sight: 'Sehenswürdigkeiten',
  historic: 'Historische Orte',
  school: 'Schulen',
  food: 'Gastronomie',
  transport: 'Haltestellen',
};

// Kategorien aus backend/src/seeds/osm-pois.ts und wiener-linien-stations.ts
const CATEGORY_LABELS: Record<string, string> = {
  attraction: 'Attraktion',
  museum: 'Museum',
  viewpoint: 'Aussichtspunkt',
  monument: 'Denkmal',
  castle: 'Schloss/Palais',
  palace: 'Palast',
  ruins: 'Ruine',
  archaeological_site: 'Ausgrabung',
  school: 'Schule',
  restaurant: 'Restaurant',
  fast_food: 'Fast Food',
  cafe: 'Café',
  bar: 'Bar',
  pub: 'Pub',
  biergarten: 'Biergarten',
  food_court: 'Food Court',
  ice_cream: 'Eis',
  subway: 'U-Bahn',
  tram: 'Straßenbahn',
  bus: 'Bus',
  night_bus: 'Nachtbus',
  demand_bus: 'Rufbus',
};

const MAX_LINES_SHOWN = 5;

/** U-Bahn zuerst, Nachtlinien zuletzt; sonst bleibt die Reihenfolge aus den Daten */
const lineRank = (line: string) => (/^U\d/.test(line) ? 0 : /^N\d/.test(line) ? 2 : 1);

/** Linien einer Haltestelle, bei großen Knoten gekürzt, z. B. „U1, U2, U4, 1, 2 …“ */
function formatLines(lines: string[]): string | null {
  if (lines.length === 0) return null;
  const sorted = [...lines].sort((a, b) => lineRank(a) - lineRank(b));
  const shown = sorted.slice(0, MAX_LINES_SHOWN).join(', ');
  return lines.length > MAX_LINES_SHOWN ? `${shown} …` : shown;
}

/** Kategorie und Straße bzw. Linien, damit man gleichnamige Orte unterscheiden kann */
const poiDetails = (poi: PoiSummary) =>
  [CATEGORY_LABELS[poi.category] ?? poi.category, poi.street, formatLines(poi.lines)].filter(Boolean).join(' · ');

type SearchState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'done'; query: string; results: PoiSummary[] }
  | { status: 'error' };

function PoiRadiusForm({ onAsk, onPreview }: QuestionFormProps) {
  const [group, setGroup] = useState<PoiGroup | 'all'>('all');
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState<SearchState>({ status: 'idle' });
  const [selected, setSelected] = useState<PoiSummary | null>(null);
  const [radius, setRadius] = useState<PoiRadius>(500);

  // Erst nach einer kurzen Tipp-Pause suchen; veraltete Anfragen werden abgebrochen
  useEffect(() => {
    const trimmed = query.trim();
    // Gerade einen Vorschlag gewählt: Sein Name steht jetzt im Feld, die Liste bleibt wie sie ist
    if (selected && trimmed === selected.name) return;
    if (trimmed.length < MIN_QUERY_LENGTH) {
      setSearch({ status: 'idle' });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearch({ status: 'loading' });
      try {
        const params = new URLSearchParams({ q: trimmed });
        if (group !== 'all') params.set('group', group);
        const response = await fetch(`/api/pois?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        setSearch({ status: 'done', query: trimmed, results: (await response.json()) as PoiSummary[] });
      } catch {
        if (!controller.signal.aborted) setSearch({ status: 'error' });
      }
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
    // Nur auf Eingaben reagieren; `selected` allein löst keine Suche aus
  }, [query, group]);

  // Den gewählten Ort samt Umkreis schon vor dem Fragen auf der Karte zeigen
  useEffect(() => {
    onPreview(
      selected && {
        points: [{ key: 'poi-preview', position: selected.position, label: selected.name, variant: 'poi' }],
        areas: [{ center: selected.position, radiusMeters: radius, variant: 'preview' }],
      },
    );
  }, [selected, radius, onPreview]);
  useEffect(() => () => onPreview(null), [onPreview]);

  return (
    <>
      <label htmlFor="poi-group">Art des Ortes</label>
      <select id="poi-group" value={group} onChange={(event) => setGroup(event.target.value as PoiGroup | 'all')}>
        {Object.entries(GROUP_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>

      <label htmlFor="poi-search">Ort suchen</label>
      <input
        id="poi-search"
        className="poi-search"
        type="search"
        value={query}
        placeholder="z. B. Café Central"
        autoComplete="off"
        onChange={(event) => setQuery(event.target.value)}
      />
      {search.status === 'loading' && <p className="question-explanation">Suche …</p>}
      {search.status === 'error' && <p className="question-explanation">Die Suche hat nicht geklappt. Bitte versuche es erneut.</p>}
      {search.status === 'done' && search.results.length === 0 && (
        <p className="question-explanation">Keine Orte zu „{search.query}“ gefunden.</p>
      )}
      {search.status === 'done' && search.results.length > 0 && (
        <ul className="poi-results" aria-label="Suchergebnisse">
          {search.results.map((poi) => (
            <li key={poi.id}>
              <button
                type="button"
                className={selected?.id === poi.id ? 'is-selected' : ''}
                aria-pressed={selected?.id === poi.id}
                onClick={() => {
                  setSelected(poi);
                  setQuery(poi.name);
                }}
              >
                <strong>{poi.name}</strong>
                <small>{poiDetails(poi)}</small>
              </button>
            </li>
          ))}
        </ul>
      )}

      <label htmlFor="poi-radius">Umkreis um den Ort</label>
      <select id="poi-radius" value={radius} onChange={(event) => setRadius(Number(event.target.value) as PoiRadius)}>
        {POI_RADII.map((option) => (
          <option key={option} value={option}>
            {formatDistance(option)}
          </option>
        ))}
      </select>

      <button
        type="button"
        disabled={!selected}
        onClick={() => selected && void onAsk({ type: 'poiRadius', poiId: selected.id, radiusMeters: radius })}
      >
        {selected ? `Frage zu „${selected.name}“ senden →` : 'Zuerst einen Ort wählen'}
      </button>
    </>
  );
}

export const poiRadiusUi: QuestionUi<'poiRadius'> = {
  type: 'poiRadius',
  label: 'Ort: Ist ein Versteck in der Nähe eines Ortes?',
  icon: (
    <>
      <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.5" />
    </>
  ),
  Form: PoiRadiusForm,
  describe: (answer, number) => {
    const detail = answer.poi.street ?? formatLines(answer.poi.lines);
    const place = detail ? `${answer.poi.name} (${detail})` : answer.poi.name;
    const result = answer.within ? 'Ein Versteck ist' : 'Kein Versteck ist';
    return `#${number} Ort: ${result} innerhalb von ${formatDistance(answer.radiusMeters)} um ${place}.`;
  },
  toMap: (answer, number, faded) => ({
    points: [{ key: `q${number}-poi`, position: answer.poi.position, label: answer.poi.name, variant: 'poi', faded }],
    areas: [
      {
        center: answer.poi.position,
        radiusMeters: answer.radiusMeters,
        variant: answer.within ? 'radar-within' : 'radar-outside',
        faded,
      },
    ],
  }),
};
