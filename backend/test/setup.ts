// Wird per --import vor jeder Testdatei geladen: Tests laufen gegen eine leere In-Memory-Datenbank.
process.env.DATABASE_PATH = ':memory:';

const { migrate } = await import('../src/db.ts');
migrate();
