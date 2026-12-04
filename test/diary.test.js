import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { createApp } from '../backend/app.js';
import { openDiary } from '../backend/database.js';

// inicia uma api de teste em uma porta livre com o banco informado
async function start(filename) {
  const diary = openDiary(filename);
  const server = createApp(diary).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port + '/api/registros';
  return {
    // confere o status e le o json quando a resposta tem corpo
    async request(method, path, data, expected) {
      const response = await fetch(url + path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      });
      assert.equal(response.status, expected);
      if (expected === 204) return;
      const result = await response.json();
      if (expected >= 400) assert.ok(result.error);
      return result;
    },
    // encerra o servidor antes de fechar o sqlite
    async close() {
      await new Promise(resolve => server.close(resolve));
      diary.close();
    }
  };
}

// testa o fluxo completo com um arquivo temporario
test('CRUD, duplicidade e persistência ao reabrir o banco', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'gamelog-'));
  const file = join(dir, 'teste.sqlite');
  let api = await start(file);
  t.after(async () => {
    await api.close();
    rmSync(dir, { recursive: true });
  });
  const entry = { gameId: 'hades', status: 'playing', rating: null, review: '' };
  // confere o diario vazio, o cadastro e a tentativa de duplicar o jogo
  assert.deepEqual(await api.request('GET', '', undefined, 200), []);
  assert.deepEqual(await api.request('POST', '', entry, 201), entry);
  await api.request('POST', '', entry, 409);
  const edited = { ...entry, status: 'finished', rating: 4.5, review: 'Ótimo jogo!' };
  assert.deepEqual(await api.request('PUT', '/hades', edited, 200), edited);
  // reabre o mesmo arquivo para conferir que a edicao foi gravada
  await api.close();
  api = await start(file);
  assert.deepEqual(await api.request('GET', '', undefined, 200), [edited]);
  // confere a exclusao e as respostas ao tentar usar um registro removido
  await api.request('DELETE', '/hades', undefined, 204);
  await api.request('DELETE', '/hades', undefined, 404);
  await api.request('PUT', '/hades', edited, 404);
  assert.deepEqual(await api.request('GET', '', undefined, 200), []);
});

// usa um banco em memoria para testar as regras de validacao
test('rejeita entradas inválidas e aceita os limites da nota e da resenha', async t => {
  const api = await start(':memory:');
  t.after(() => api.close());
  for (const data of [
    {}, { review: '   ' }, { status: 'inexistente' }, { gameId: 'desconhecido', rating: 4 },
    { rating: 0 }, { rating: 6 }, { rating: 4.123 }, { rating: '4' }, { review: 'a'.repeat(801) }
  ]) {
    await api.request('POST', '', { gameId: 'hades', ...data }, 400);
  }
  assert.deepEqual(await api.request('GET', '', undefined, 200), []);
  // confere os valores validos nos limites da nota e da resenha
  await api.request('POST', '', { gameId: 'hades', rating: 1, review: 'a'.repeat(800) }, 201);
  await api.request('PUT', '/hades', { rating: 5 }, 200);
});
