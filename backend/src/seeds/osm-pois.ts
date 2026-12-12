import type { DatabaseSync } from 'node:sqlite';
import type { OverpassElement, OverpassResponse } from './overpass.ts';

export type PoiGroup = 'sight' | 'historic' | 'school' | 'food';

export type OsmPoiRow = {
  osmType: OverpassElement['type'];
  osmId: number;
  category: string;
  categoryGroup: PoiGroup;
  name: string;
  brand: string | null;
  tags: Record<string, string>;
  lat: number;
  lng: number;
};

// Reihenfolge = Priorität, wenn ein Objekt mehrere passende Tags hat.
// Muss zu data/overpass/wien-pois.overpassql passen.
const CATEGORY_RULES: { key: string; values: ReadonlySet<string>; group: PoiGroup }[] = [
  { key: 'tourism', values: new Set(['attraction', 'museum', 'viewpoint']), group: 'sight' },
  {
    key: 'historic',
    values: new Set(['monument', 'castle', 'palace', 'ruins', 'archaeological_site']),
    group: 'historic',
  },
  { key: 'amenity', values: new Set(['school']), group: 'school' },
  {
    key: 'amenity',
    values: new Set(['restaurant', 'fast_food', 'cafe', 'bar', 'pub', 'biergarten', 'food_court', 'ice_cream']),
    group: 'food',
  },
];

// Bildet ein Overpass-Element auf eine POI-Zeile ab.
// null, wenn Name, Koordinaten oder eine passende Kategorie fehlen.
export function mapOsmElement(el: OverpassElement): OsmPoiRow | null {
  const tags = el.tags ?? {};
  const name = tags.name?.trim();
  if (!name) return null;

  const lat = el.lat ?? el.center?.lat;
  const lng = el.lon ?? el.center?.lon;
  if (lat === undefined || lng === undefined) return null;

  const rule = CATEGORY_RULES.find((r) => r.values.has(tags[r.key] ?? ''));
  if (!rule) return null;

  return {
    osmType: el.type,
    osmId: el.id,
    category: tags[rule.key],
    categoryGroup: rule.group,
    name,
    brand: tags.brand?.trim() || null,
    tags,
    lat,
    lng,
  };
}

export type LoadSummary = { byGroup: Record<PoiGroup, number>; skipped: number; deleted: number };

// Schreibt alle POIs aus einem Overpass-Ergebnis in die Tabelle pois (Upsert über osm_type + osm_id)
// und löscht OSM-POIs, die nicht mehr im Ergebnis vorkommen. Zeilen anderer Quellen bleiben unberührt.
// Öffnet keine eigene Transaktion: Der Aufrufer (Seed-Runner) hält sie.
export function loadOsmPois(db: DatabaseSync, data: OverpassResponse): LoadSummary {
  const summary: LoadSummary = { byGroup: { sight: 0, historic: 0, school: 0, food: 0 }, skipped: 0, deleted: 0 };

  db.exec(`
    CREATE TEMP TABLE IF NOT EXISTS osm_import_keys (osm_type TEXT NOT NULL, osm_id INTEGER NOT NULL);
    DELETE FROM osm_import_keys;
  `);
  const rememberKey = db.prepare('INSERT INTO osm_import_keys (osm_type, osm_id) VALUES (?, ?)');
  const upsert = db.prepare(`
    INSERT INTO pois (source, osm_type, osm_id, category, category_group, name, brand, tags, lat, lng)
    VALUES ('osm', ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (osm_type, osm_id) DO UPDATE SET
      category       = excluded.category,
      category_group = excluded.category_group,
      name           = excluded.name,
      brand          = excluded.brand,
      tags           = excluded.tags,
      lat            = excluded.lat,
      lng            = excluded.lng,
      imported_at    = datetime('now')
  `);

  for (const el of data.elements) {
    const row = mapOsmElement(el);
    if (!row) {
      summary.skipped++;
      continue;
    }
    upsert.run(
      row.osmType,
      row.osmId,
      row.category,
      row.categoryGroup,
      row.name,
      row.brand,
      JSON.stringify(row.tags),
      row.lat,
      row.lng,
    );
    rememberKey.run(row.osmType, row.osmId);
    summary.byGroup[row.categoryGroup]++;
  }

  // Schutz vor kaputten Downloads oder einer geänderten Query (z. B. `out ids;`):
  // ohne einen einzigen verwertbaren POI würde das Löschen unten alle OSM-POIs entfernen.
  const imported = Object.values(summary.byGroup).reduce((sum, n) => sum + n, 0);
  if (imported === 0) {
    throw new Error('Overpass-Ergebnis enthält keine Elemente, die als POI taugen');
  }

  const { changes } = db
    .prepare(
      `DELETE FROM pois
       WHERE source = 'osm' AND (osm_type, osm_id) NOT IN (SELECT osm_type, osm_id FROM osm_import_keys)`,
    )
    .run();
  summary.deleted = Number(changes);
  db.exec('DELETE FROM osm_import_keys');

  return summary;
}
