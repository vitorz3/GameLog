import express from 'express';
import { join } from 'node:path';
import { diaryRoutes } from './routes.js';

const root = join(import.meta.dirname, '..');

export function createApp(diary) {
  const app = express();
  app.use(express.json());
  app.use('/api/registros', diaryRoutes(diary));
  app.use('/api', (req, res) => res.status(404).json({ error: 'Rota não encontrada.' }));

  for (const folder of ['assets', 'css', 'js']) {
    app.use('/' + folder, express.static(join(root, folder)));
  }
  app.get(['/', '/index.html'], (req, res) => res.sendFile(join(root, 'index.html')));
  app.get('/diario.html', (req, res) => res.sendFile(join(root, 'diario.html')));

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido.' });
    if (error.status === 413) return res.status(413).json({ error: 'Dados muito extensos.' });
    console.error(error);
    res.status(500).json({ error: 'Falha no servidor. Tente novamente.' });
  });
  return app;
}
