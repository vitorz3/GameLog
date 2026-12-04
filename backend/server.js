import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { openDiary } from './database.js';
import { createApp } from './app.js';

// prepara a pasta e abre o arquivo onde ficam os registros
const data = join(import.meta.dirname, '..', 'data');
mkdirSync(data, { recursive: true });
const diary = openDiary(join(data, 'gamelog.sqlite'));
// usa a porta configurada ou 3000 e aceita conexoes locais
const port = Number(process.env.PORT || 3000);
const server = createApp(diary).listen(port, '127.0.0.1', () => {
  console.log('GameLog em http://127.0.0.1:' + server.address().port);
});
// fecha o banco junto com o servidor quando o processo recebe ctrl+c
server.on('close', () => diary.close());
process.on('SIGINT', () => server.close());
