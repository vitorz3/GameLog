import { Router } from 'express';
import { games, statusLabels } from '../js/catalog.js';

function validate({ gameId, status, rating, review }) {
  if (!games.some(game => game.id === gameId)) return 'Escolha um jogo do catálogo.';
  if (typeof status !== 'string' || (status && !Object.hasOwn(statusLabels, status))) {
    return 'Escolha um status válido.';
  }
  if (rating !== null && (!Number.isFinite(rating) || rating < 1 || rating > 5 ||
      Number(rating.toFixed(2)) !== rating)) {
    return 'Use uma nota de 1 a 5 com até duas casas decimais.';
  }
  if (typeof review !== 'string' || review.length > 800) return 'Escreva uma resenha de até 800 caracteres.';
  if (!status && rating === null && !review.trim()) return 'Preencha o status, a nota ou a resenha.';
}

export function diaryRoutes(diary) {
  const router = Router();
  const missing = { error: 'Registro não encontrado. Atualize a página.' };

  router.get('/', (req, res) => res.json(diary.list()));

  function readEntry(req, res, next) {
    const { gameId, status = '', rating = null, review = '' } = req.body ?? {};
    const entry = { gameId: req.params.gameId ?? gameId, status, rating, review };
    const error = validate(entry);
    if (error) return res.status(400).json({ error });
    entry.review = review.trim();
    res.locals.entry = entry;
    next();
  }

  router.post('/', readEntry, (req, res) => {
    const entry = res.locals.entry;
    if (!diary.create(entry)) {
      return res.status(409).json({ error: 'Este jogo já está no diário. Atualize a página para editar.' });
    }
    res.status(201).json(entry);
  });

  router.put('/:gameId', readEntry, (req, res) => {
    const entry = res.locals.entry;
    if (!diary.update(entry)) return res.status(404).json(missing);
    res.json(entry);
  });

  router.delete('/:gameId', (req, res) => {
    if (!diary.remove(req.params.gameId)) return res.status(404).json(missing);
    res.status(204).end();
  });

  return router;
}
