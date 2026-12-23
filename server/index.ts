import { DATABASE_PATH, PORT } from './config';
import { createApp } from './app';
import { openDatabase } from './db';

const db = openDatabase(DATABASE_PATH);
createApp(db).listen(PORT, (error) => {
  if (error) throw error;
  console.log(`Server running at http://localhost:${PORT}`);
});
