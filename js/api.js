const url = '/api/registros';

async function request(path, method, data) {
  const options = { method, signal: AbortSignal.timeout(10000) };
  if (data) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = JSON.stringify(data);
  }
  let response;
  let result;
  try {
    response = await fetch(url + path, options);
    if (response.status === 204) return;
    result = await response.json();
  } catch {
    throw new Error('Sem resposta do servidor. Confira a conexão e tente novamente.');
  }
  if (!response.ok) throw new Error(result.error || 'Falha ao acessar o diário.');
  return result;
}

export const listEntries = () => request('', 'GET');
export const createEntry = entry => request('', 'POST', entry);
export const updateEntry = (id, entry) => request('/' + encodeURIComponent(id), 'PUT', entry);
export const deleteEntry = id => request('/' + encodeURIComponent(id), 'DELETE');
