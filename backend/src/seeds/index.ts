import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import type { DatabaseSync } from 'node:sqlite';
import { loadOsmPois } from './osm-pois.ts';
import type { OverpassResponse } from './overpass.ts';
import { loadWienerLinienStations } from './wiener-linien-stations.ts';

const SEEDS_DIR = new URL('../../../database/seeds/', import.meta.url);

export type Seed = { file: string; load: (db: DatabaseSync, content: string) => void };

// Weitere Datenquellen (Bezirke, Parks) hier als Eintrag ergänzen.
export const SEEDS: Seed[] = [
  {
    file: 'osm-pois.json',
    load: (db, content) => {
      const { byGroup, skipped, deleted } = loadOsmPois(db, JSON.parse(content) as OverpassResponse);
      const groups = Object.entries(byGroup)
        .map(([group, count]) => `${group} ${count}`)
        .join(', ');
      console.log(`  POIs: ${groups}; übersprungen ${skipped}, gelöscht ${deleted}`);
    },
  },
  {
    // Haltestellen der Wiener Linien als pois mit source 'wiener_linien', category_group 'transport'
    file: 'wiener-linien-haltestellen.json',
    load: (db, content) => {
      const { byCategory, skipped, deleted } = loadWienerLinienStations(db, JSON.parse(content));
      const categories = Object.entries(byCategory)
        .map(([category, count]) => `${category} ${count}`)
        .join(', ');
      console.log(`  Haltestellen: ${categories}; übersprungen ${skipped}, gelöscht ${deleted}`);
    },
  },
];

// Lädt jede Seed-Datei aus database/seeds, deren Inhalt sich seit dem letzten Laden geändert hat.
// Die Prüfsumme steht in seed_runs. Läuft nach migrate() beim Backend-Start.
export function seed(db: DatabaseSync, dir: URL = SEEDS_DIR, seeds: Seed[] = SEEDS): void {
  const lastChecksum = db.prepare('SELECT checksum FROM seed_runs WHERE name = ?');
  const saveChecksum = db.prepare(`
    INSERT INTO seed_runs (name, checksum) VALUES (?, ?)
    ON CONFLICT (name) DO UPDATE SET checksum = excluded.checksum, applied_at = datetime('now')
  `);

  for (const { file, load } of seeds) {
    const url = new URL(file, dir);
    if (!existsSync(url)) {
      console.warn(`Seed-Datei fehlt, übersprungen: ${file}`);
      continue;
    }

    const content = readFileSync(url, 'utf8');
    const checksum = createHash('sha256').update(content).digest('hex');
    const previous = lastChecksum.get(file) as { checksum: string } | undefined;
    if (previous?.checksum === checksum) continue;

    db.exec('BEGIN');
    try {
      console.log(`Seed wird geladen: ${file}`);
      load(db, content);
      saveChecksum.run(file, checksum);
      db.exec('COMMIT');
      console.log(`Seed geladen: ${file}`);
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }
}
