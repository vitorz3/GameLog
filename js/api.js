// endereco usado pelas quatro operacoes do diario
const url = '/api/registros';

// monta a requisicao com limite de dez segundos
async function request(path, method, data) {
  const options = { method, signal: AbortSignal.timeout(10000) };
  // envia json apenas quando a operacao tem dados para enviar
  if (data) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(data);
  }
  let response;
  let result;
  // o 204 da exclusao vem sem corpo; as outras respostas sao lidas em json
  try {
    response = await fetch(url + path, options);
    if (response.status === 204) return;
    result = await response.json();
  } catch {
    throw new Error('Sem resposta do servidor. Confira a conexão e tente novamente.');
  }
  // mostra a mensagem de erro da api ou usa uma mensagem padrao
  if (!response.ok) throw new Error(result.error || 'Falha ao acessar o diário.');
  return result;
}

// lista todos os registros
export const listEntries = () => request('', 'GET');
// cria o primeiro registro de um jogo
export const createEntry = entry => request('', 'POST', entry);
// atualiza o registro usando o id no endereco
export const updateEntry = (id, entry) => request('/' + encodeURIComponent(id), 'PUT', entry);
// remove o registro do jogo informado
export const deleteEntry = id => request('/' + encodeURIComponent(id), 'DELETE');
