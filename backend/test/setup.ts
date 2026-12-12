// Wird per --import vor jeder Testdatei geladen: Tests laufen gegen eine leere In-Memory-Datenbank.
process.env.DATABASE_PATH = ':memory:';
// Kurze Kulanzzeit nach Verbindungsabbruch, damit Tests nicht minutenlang warten
process.env.RECONNECT_GRACE_SECONDS = '0.3';

const { db } = await import('../src/db.ts');
const { migrate } = await import('../src/migrate.ts');
migrate(db);
