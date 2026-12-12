// Wird per --import vor jeder Testdatei geladen: Tests laufen gegen eine leere In-Memory-Datenbank.
process.env.DATABASE_PATH = ':memory:';

const { db } = await import('../src/db.ts');
const { migrate } = await import('../src/migrate.ts');
migrate(db);
