import { Router } from 'express';
import { games, statusLabels } from '../js/catalog.js';

// confere se o jogo existe e se status, nota e resenha respeitam os limites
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

// reune as rotas do diario que usam o mesmo banco
export function diaryRoutes(diary) {
  const router = Router();
  const missing = { error: 'Registro não encontrado. Atualize a página.' };

  // lista os registros salvos em json
  router.get('/', (req, res) => res.json(diary.list()));

  // valida o corpo do cadastro ou da edicao antes de gravar
  function readEntry(req, res, next) {
    const { gameId, status = '', rating = null, review = '' } = req.body ?? {};
    // na edicao, o id da rota prevalece sobre o id do corpo
    const entry = { gameId: req.params.gameId ?? gameId, status, rating, review };
    const error = validate(entry);
    if (error) return res.status(400).json({ error });
    // limpa a resenha e entrega o registro validado ao proximo passo
    entry.review = review.trim();
    res.locals.entry = entry;
    next();
  }

  // cadastra o jogo; devolve 409 se ja existir e 201 se criar
  router.post('/', readEntry, (req, res) => {
    const entry = res.locals.entry;
    if (!diary.create(entry)) {
      return res.status(409).json({ error: 'Este jogo já está no diário. Atualize a página para editar.' });
    }
    res.status(201).json(entry);
  });

  // atualiza o registro do jogo indicado ou devolve 404
  router.put('/:gameId', readEntry, (req, res) => {
    const entry = res.locals.entry;
    if (!diary.update(entry)) return res.status(404).json(missing);
    res.json(entry);
  });

  // exclui o registro e responde 204 sem corpo se encontrar o jogo
  router.delete('/:gameId', (req, res) => {
    if (!diary.remove(req.params.gameId)) return res.status(404).json(missing);
    res.status(204).end();
  });

  return router;
}
