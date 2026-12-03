import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { openDiary } from './database.js';
import { createApp } from './app.js';

const data = join(import.meta.dirname, '..', 'data');
mkdirSync(data, { recursive: true });
const diary = openDiary(join(data, 'gamelog.sqlite'));
const port = Number(process.env.PORT || 3000);
const server = createApp(diary).listen(port, '127.0.0.1', () => {
  console.log('GameLog em http://127.0.0.1:' + server.address().port);
});
server.on('close', () => diary.close());
process.on('SIGINT', () => server.close());
