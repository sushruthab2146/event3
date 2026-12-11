import path from 'node:path';
import { initDatabase } from './src/db.js';
import { seedDatabaseIfEmpty } from './src/seed.js';
import { createAppServer } from './src/app.js';

const PORT = Number(process.env.PORT || 3000);
const DB_PATH = process.env.DB_PATH || path.join(process.cwd(), 'data', 'eventflow.db');

const db = initDatabase(DB_PATH);
seedDatabaseIfEmpty(db);

const server = createAppServer(db);
server.listen(PORT, () => {
  console.log(`EventFlow server running at http://localhost:${PORT}`);
});
