import type { DatabaseSync } from 'node:sqlite';

// Eine Haltestelle aus database/seeds/wiener-linien-haltestellen.json
export type WienerLinienStop = {
  haltestelle: string;
  lat: number;
  lng: number;
  /** DIVA-Nummer der Wiener Linien, eindeutig pro Haltestelle */
  diva: string;
  linien: string[];
  /** z. B. 'ptMetro', 'ptTram', 'ptBusCity', 'ptBusNight', 'ptRufBus', 'ptTramWLB' */
  verkehrsmittel: string[];
};

export type StationCategory = 'subway' | 'tram' | 'bus' | 'night_bus' | 'demand_bus';

// Reihenfolge = Priorität: Eine Haltestelle mit U-Bahn und Bus bekommt die Kategorie 'subway'.
// Alle Verkehrsmittel und Linien bleiben in tags erhalten.
const CATEGORY_RULES: { modes: ReadonlySet<string>; category: StationCategory }[] = [
  { modes: new Set(['ptMetro']), category: 'subway' },
  { modes: new Set(['ptTram', 'ptTramWLB']), category: 'tram' },
  { modes: new Set(['ptBusCity']), category: 'bus' },
  { modes: new Set(['ptBusNight']), category: 'night_bus' },
  { modes: new Set(['ptRufBus']), category: 'demand_bus' },
];

export type StationPoiRow = {
  externalId: string;
  category: StationCategory;
  name: string;
  tags: Record<string, string>;
  lat: number;
  lng: number;
};

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string');

// Bildet eine Haltestelle auf eine POI-Zeile ab.
// null, wenn Name, DIVA-Nummer, Koordinaten oder ein bekanntes Verkehrsmittel fehlen.
export function mapStop(stop: Partial<WienerLinienStop>): StationPoiRow | null {
  const name = typeof stop.haltestelle === 'string' ? stop.haltestelle.trim() : '';
  const diva = typeof stop.diva === 'string' ? stop.diva.trim() : '';
  if (!name || !diva) return null;
  if (!Number.isFinite(stop.lat) || !Number.isFinite(stop.lng)) return null;

  const modes = isStringArray(stop.verkehrsmittel) ? stop.verkehrsmittel : [];
  const lines = isStringArray(stop.linien) ? stop.linien : [];
  const rule = CATEGORY_RULES.find((r) => modes.some((mode) => r.modes.has(mode)));
  if (!rule) return null;

  return {
    externalId: diva,
    category: rule.category,
    name,
    // Listen wie in OSM mit ';' getrennt, damit tags überall Record<string, string> bleibt
    tags: { lines: lines.join(';'), modes: modes.join(';') },
    lat: stop.lat!,
    lng: stop.lng!,
  };
}

export type StationLoadSummary = { byCategory: Record<StationCategory, number>; skipped: number; deleted: number };

// Schreibt alle Haltestellen in die Tabelle pois (source 'wiener_linien', Upsert über source + external_id)
// und löscht Haltestellen, die nicht mehr in der Datei stehen. Zeilen anderer Quellen bleiben unberührt.
// Öffnet keine eigene Transaktion: Der Aufrufer (Seed-Runner) hält sie.
export function loadWienerLinienStations(db: DatabaseSync, data: unknown): StationLoadSummary {
  if (!Array.isArray(data)) throw new Error('Haltestellen-Datei ist kein JSON-Array');

  const summary: StationLoadSummary = {
    byCategory: { subway: 0, tram: 0, bus: 0, night_bus: 0, demand_bus: 0 },
    skipped: 0,
    deleted: 0,
  };

  db.exec(`
    CREATE TEMP TABLE IF NOT EXISTS station_import_keys (external_id TEXT PRIMARY KEY);
    DELETE FROM station_import_keys;
  `);
  const rememberKey = db.prepare('INSERT OR IGNORE INTO station_import_keys (external_id) VALUES (?)');
  const upsert = db.prepare(`
    INSERT INTO pois (source, external_id, category, category_group, name, tags, lat, lng)
    VALUES ('wiener_linien', ?, ?, 'transport', ?, ?, ?, ?)
    ON CONFLICT (source, external_id) DO UPDATE SET
      category       = excluded.category,
      category_group = excluded.category_group,
      name           = excluded.name,
      tags           = excluded.tags,
      lat            = excluded.lat,
      lng            = excluded.lng,
      imported_at    = datetime('now')
  `);

  for (const stop of data as Partial<WienerLinienStop>[]) {
    const row = stop && typeof stop === 'object' ? mapStop(stop) : null;
    if (!row) {
      summary.skipped++;
      continue;
    }
    upsert.run(row.externalId, row.category, row.name, JSON.stringify(row.tags), row.lat, row.lng);
    rememberKey.run(row.externalId);
    summary.byCategory[row.category]++;
  }

  // Schutz vor einer kaputten Datei: ohne eine einzige verwertbare Haltestelle
  // würde das Löschen unten alle Haltestellen entfernen.
  const imported = Object.values(summary.byCategory).reduce((sum, n) => sum + n, 0);
  if (imported === 0) {
    throw new Error('Haltestellen-Datei enthält keine verwertbaren Haltestellen');
  }

  const { changes } = db
    .prepare(
      `DELETE FROM pois
       WHERE source = 'wiener_linien' AND external_id NOT IN (SELECT external_id FROM station_import_keys)`,
    )
    .run();
  summary.deleted = Number(changes);
  db.exec('DELETE FROM station_import_keys');

  return summary;
}
