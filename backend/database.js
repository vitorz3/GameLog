import { DatabaseSync } from 'node:sqlite';

// abre o sqlite no arquivo indicado ou em memoria durante os testes
export function openDiary(filename) {
  const db = new DatabaseSync(filename);
  // cria a tabela se necessario e garante um registro por jogo
  db.exec(`CREATE TABLE IF NOT EXISTS registros (
    game_id TEXT PRIMARY KEY,
    status TEXT NOT NULL CHECK (status IN ('', 'want', 'playing', 'finished')),
    rating REAL CHECK (rating BETWEEN 1 AND 5 AND round(rating, 2) = rating),
    review TEXT NOT NULL CHECK (length(review) <= 800),
    CHECK (status <> '' OR rating IS NOT NULL OR trim(review) <> '')
  ) STRICT`);

  // prepara as consultas e usa parametros para passar os valores
  const list = db.prepare('SELECT game_id AS gameId, status, rating, review FROM registros ORDER BY game_id');
  const insert = db.prepare(`INSERT INTO registros (game_id, status, rating, review)
    VALUES (?, ?, ?, ?) ON CONFLICT(game_id) DO NOTHING`);
  const update = db.prepare('UPDATE registros SET status = ?, rating = ?, review = ? WHERE game_id = ?');
  const remove = db.prepare('DELETE FROM registros WHERE game_id = ?');

  // devolve as operacoes usadas pelas rotas; nas escritas, informa quantas linhas mudaram
  return {
    list: () => list.all(),
    create: entry => insert.run(entry.gameId, entry.status, entry.rating, entry.review).changes,
    update: entry => update.run(entry.status, entry.rating, entry.review, entry.gameId).changes,
    remove: id => remove.run(id).changes,
    close: () => db.close()
  };
}
