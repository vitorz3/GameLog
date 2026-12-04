// usa o catalogo fixo e as funcoes que conversam com a api
import { games, statusLabels } from './catalog.js';
import { listEntries, createEntry, updateEntry, deleteEntry } from './api.js';

// busca um elemento da pagina pelo id.
function byId(id) {
  return document.getElementById(id);
}

// encontra um jogo do catalogo pelo id.
function findGame(id) {
  for (const game of games) {
    if (game.id === id) return game;
  }
  return null;
}

// guarda em memoria os registros da api e o estado das operacoes.
let entries = {};
let busy = false;

// busca o diario no servidor e mostra uma opcao de tentar de novo se falhar
async function loadDiary() {
  const panel = byId('connection');
  const retry = byId('retry');
  byId('content').hidden = true;
  panel.hidden = false;
  retry.hidden = true;
  byId('connection-message').textContent = 'Carregando diário…';
  try {
    // organiza os registros pelo id para achar cada jogo sem percorrer a lista
    const records = await listEntries();
    entries = Object.fromEntries(records.map(entry => [entry.gameId, entry]));
    renderAll();
    panel.hidden = true;
    byId('content').hidden = false;
  } catch (error) {
    byId('connection-message').textContent = error.message;
    retry.hidden = false;
  }
}

// trava os controles enquanto a api salva ou exclui um registro
function setBusy(value) {
  busy = value;
  for (const control of document.querySelectorAll('dialog button, dialog input, dialog select, dialog textarea')) {
    control.disabled = value;
  }
  byId('pending').textContent = value ? 'Salvando…' : '';
  byId('delete-progress').textContent = value ? 'Excluindo…' : '';
}
// guarda as janelas e os dados usados para devolver o foco ao fechar
const dialog = byId('game-dialog');
const confirmDialog = byId('confirm-dialog');
const form = byId('entry-form');
let selectedGameId = null;
let focusOrigin = null;
let pendingDeleteId = null;
let toastTimer;

// cria elementos com texto simples, sem transformar a resenha em html.
function node(tag, className, content) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (content !== undefined) item.textContent = content;
  return item;
}

// monta a capa do jogo nos cards e na janela de detalhes.
function coverFor(game, compact = false) {
  const cover = node('div', compact ? 'cover cover--compact' : 'cover');
  cover.setAttribute('aria-hidden', 'true');
  const image = node('img', 'cover-image');
  image.src = game.image;
  image.alt = '';
  image.loading = 'lazy';
  image.decoding = 'async';
  // usa o titulo como alternativa quando a imagem nao carrega
  image.addEventListener('error', function () {
    image.remove();
    cover.append(node('strong', 'cover-title', game.title));
  });
  cover.append(image);
  return cover;
}

// remove acentos e diferenca entre maiusculas e minusculas na busca.
function normalizeSearch(value) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
}

// filtra os jogos e recria os cards do catalogo.
function renderCatalog() {
  // esta funcao so desenha a tela quando a grade do catalogo existe
  if (!byId('catalog-grid')) return;
  const query = normalizeSearch(byId('game-search').value.trim());
  const genre = byId('genre-filter').value;
  const collection = byId('collection-filter').value;
  const filtered = [];

  // aplica a busca, o genero e a presenca no diario antes de montar os cards
  for (const game of games) {
    const titleMatches = normalizeSearch(game.title).includes(query);
    const genreMatches = genre === '' || game.genre === genre;
    if (collection === 'saved' && !entries[game.id]) continue;
    if (collection === 'new' && entries[game.id]) continue;
    if (titleMatches && genreMatches) filtered.push(game);
  }

  // ordena os resultados e desativa o sorteio quando a lista fica vazia
  const sort = byId('sort').value;
  if (sort === 'title') filtered.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
  if (sort === 'rating') filtered.sort((a, b) => (entries[b.id]?.rating || 0) - (entries[a.id]?.rating || 0));
  byId('random-game').disabled = filtered.length === 0;
  const grid = byId('catalog-grid');
  grid.replaceChildren();

  // monta cada card e liga o botao ao id do jogo
  for (const game of filtered) {
    const card = node('article', 'game-card');
    const button = node('button', 'game-card-button');
    button.type = 'button';
    button.dataset.openGame = game.id;
    button.dataset.openSource = 'catalog';
    button.setAttribute('aria-label', `Abrir detalhes de ${game.title}`);
    const cover = coverFor(game);
    const action = entries[game.id] ? 'Editar registro' : 'Ver ficha';
    cover.append(node('span', 'cover-action', action + ' →'));
    card.append(cover);

    const info = node('div', 'game-card-info');
    const entry = entries[game.id];
    info.append(node('h3', 'game-card-title', game.title));
    info.append(node('span', 'game-genre', game.genre));
    // so mostra status e nota nos jogos que ja tem registro
    if (entry) {
      const statusClass = entry.status || 'none';
      const statusText = entry.status ? statusLabels[entry.status] : 'No diário';
      info.append(node('span', `mini-status mini-status--${statusClass}`, statusText + (entry.rating ? ' · ★ ' + entry.rating.toLocaleString('pt-BR') : '')));
    }
    card.append(info, button);
    grid.append(card);
  }

  byId('catalog-count').textContent = `${filtered.length} ${filtered.length === 1 ? 'jogo encontrado' : 'jogos encontrados'}`;
  byId('catalog-empty').hidden = filtered.length !== 0;
}

// transforma uma nota em texto para o diario.
function ratingText(rating) {
  if (rating === null) return 'Sem nota';
  return `${rating.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} / 5`;
}

// mostra somente os jogos que o usuario registrou no diario.
function renderDiary() {
  if (!byId('diary-list')) return;
  // separa os jogos registrados e ordena pelo titulo
  const allEntries = [];
  for (const game of games) {
    if (entries[game.id]) allEntries.push(game);
  }
  allEntries.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));

  // aplica o filtro escolhido, incluindo a opcao sem status
  const statusFilter = byId('diary-filter').value;
  const filtered = [];
  for (const game of allEntries) {
    const status = entries[game.id].status;
    if (!statusFilter || statusFilter === status || (statusFilter === 'none' && !status)) {
      filtered.push(game);
    }
  }

  const list = byId('diary-list');
  list.replaceChildren();

  // monta a linha com capa, status, nota e resenha
  for (const game of filtered) {
    const entry = entries[game.id];
    const row = node('article', 'diary-item');
    row.append(coverFor(game, true));
    const body = node('div', 'diary-item-body');
    const details = node('div', 'diary-item-details');
    details.append(node('span', 'diary-item-genre', game.genre), node('h2', 'diary-item-title', game.title));
    const facts = node('div', 'diary-item-facts');
    const statusClass = entry.status || 'none';
    const statusText = entry.status ? statusLabels[entry.status] : 'Sem status';
    facts.append(node('span', `status-pill status-pill--${statusClass}`, statusText));
    facts.append(node('span', 'rating-pill', `★ ${ratingText(entry.rating)}`));
    details.append(facts);
    body.append(details);
    const reviewClass = entry.review ? 'diary-review' : 'diary-review diary-review--empty';
    const reviewText = entry.review || 'Nenhuma resenha escrita.';
    const review = node('p', reviewClass, reviewText);
    body.append(review);
    // guarda o id nos botoes para editar ou excluir o jogo certo
    const actions = node('div', 'diary-item-actions');
    const edit = node('button', 'edit-button', 'Editar registro');
    edit.type = 'button';
    edit.dataset.openGame = game.id;
    edit.dataset.openSource = 'diary';
    edit.setAttribute('aria-label', `Editar registro de ${game.title}`);
    const remove = node('button', 'remove-button', 'Excluir');
    remove.type = 'button';
    remove.dataset.deleteGame = game.id;
    remove.setAttribute('aria-label', `Excluir registro de ${game.title}`);
    actions.append(edit, remove);
    body.append(actions);
    row.append(body);
    list.append(row);
  }

  // mostra uma mensagem diferente para diario vazio e filtro sem resultados
  const empty = byId('diary-empty');
  empty.hidden = filtered.length !== 0;
  if (allEntries.length === 0) {
    byId('diary-empty-title').textContent = 'Seu diário está esperando';
    byId('diary-empty-description').textContent = 'Escolha um jogo no catálogo para registrar seu primeiro capítulo.';
    byId('diary-empty-link').hidden = false;
  } else if (filtered.length === 0) {
    byId('diary-empty-title').textContent = 'Nenhum registro neste filtro';
    byId('diary-empty-description').textContent = 'Escolha outro status para ver seus jogos registrados.';
    byId('diary-empty-link').hidden = true;
  }

  byId('diary-heading-count').textContent = `(${allEntries.length})`;
}

// atualiza o numero de registros no menu.
function renderNavCount() {
  const count = Object.keys(entries).length;
  const navCount = byId('nav-diary-count');
  navCount.textContent = count;
  navCount.setAttribute('aria-label', `${count} ${count === 1 ? 'jogo registrado' : 'jogos registrados'}`);
}

// conta os status e calcula a media das notas existentes.
function renderStats() {
  if (!byId('stat-average')) return;
  let wantCount = 0;
  let playingCount = 0;
  let finishedCount = 0;
  let ratingCount = 0;
  let ratingSum = 0;

  // ignora jogos fora do diario e conta apenas notas preenchidas
  for (const game of games) {
    const entry = entries[game.id];
    if (!entry) continue;

    if (entry.status === 'want') wantCount++;
    if (entry.status === 'playing') playingCount++;
    if (entry.status === 'finished') finishedCount++;
    if (entry.rating !== null) {
      ratingCount++;
      ratingSum += entry.rating;
    }
  }

  // atualiza os totais e so calcula a media quando existe alguma nota
  byId('stat-want').textContent = wantCount;
  byId('stat-playing').textContent = playingCount;
  byId('stat-finished').textContent = finishedCount;

  if (ratingCount === 0) {
    byId('stat-average').textContent = '—';
    byId('average-caption').textContent = 'Nenhuma nota ainda';
  } else {
    const average = ratingSum / ratingCount;
    byId('stat-average').textContent = `${average.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} / 5`;
    byId('average-caption').textContent = `${ratingCount} ${ratingCount === 1 ? 'nota atribuída' : 'notas atribuídas'}`;
  }
}

// redesenha as partes da pagina depois de salvar ou excluir.
function renderAll() {
  renderCatalog();
  renderDiary();
  renderStats();
  renderNavCount();
}

// mostra uma mensagem curta depois de salvar ou excluir.
function showToast(message) {
  const toast = byId('toast');
  toast.textContent = message;
  toast.classList.add('toast--visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('toast--visible'), 4500);
}

// mostra um erro de preenchimento e leva o foco ate ele.
function showError(message) {
  const error = byId('form-error');
  error.textContent = message;
  error.hidden = false;
  error.focus();
}

// esconde o erro quando o formulario pode ser usado de novo.
function hideError() {
  byId('form-error').hidden = true;
  byId('form-error').textContent = '';
}

// conta os caracteres digitados na resenha.
function updateCounter() {
  byId('review-counter').textContent = `${byId('entry-review').value.length} / 800`;
}

// abre os detalhes e preenche o formulario com o registro existente.
function openGame(id, source) {
  const game = findGame(id);
  if (!game) return;
  selectedGameId = id;
  focusOrigin = { id, source };
  // usa a arte panoramica quando o jogo tem uma
  const artwork = coverFor(game);
  dialog.classList.toggle('panoramic', Boolean(game.panorama));
  if (game.panorama) artwork.querySelector('img').src = game.panorama;
  byId('dialog-cover-slot').replaceChildren(artwork);
  dialog.scrollTop = 0;
  byId('dialog-title').textContent = game.title;
  byId('dialog-meta').textContent = `${game.genre}  ·  ${game.platforms}`;
  byId('dialog-description').textContent = game.description;
  // preenche o formulario com o registro salvo ou com os campos vazios
  const entry = entries[id] || { status: '', rating: null, review: '' };
  byId('entry-status').value = entry.status;
  byId('entry-rating').value = entry.rating === null ? '' : entry.rating.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
  byId('entry-rating').removeAttribute('aria-invalid');
  syncStars();
  byId('entry-review').value = entry.review;
  byId('delete-entry').hidden = !entries[id];
  hideError();
  updateCounter();
  dialog.showModal();
  byId('dialog-close').focus();
}

// pede confirmacao antes de apagar um registro.
function requestDelete(id) {
  if (!entries[id]) return;
  pendingDeleteId = id;
  byId('confirm-game-title').textContent = findGame(id).title;
  byId('delete-error').textContent = '';
  confirmDialog.showModal();
  byId('confirm-cancel').focus();
}

// apaga o registro, salva a mudanca e atualiza a tela.
async function confirmDelete() {
  if (!pendingDeleteId || busy) return;
  const id = pendingDeleteId;
  setBusy(true);
  try {
    await deleteEntry(id);
  } catch (error) {
    byId('delete-error').textContent = error.message;
    return;
  } finally {
    setBusy(false);
  }
  // so tira o registro da tela depois que o servidor confirma
  delete entries[id];
  renderAll();
  confirmDialog.close();
  if (dialog.open) dialog.close();
  showToast('Registro excluído do diário.');
}

// aceita nota inteira ou decimal com virgula ou ponto.
function parseRating(text) {
  if (!text) return null;
  if (!/^[1-5]([.,][0-9]{1,2})?$/.test(text)) return NaN;
  const value = Number(text.replace(',', '.'));
  return value >= 1 && value <= 5 ? value : NaN;
}

// valida o formulario e salva um registro para o jogo aberto.
async function saveCurrentEntry(event) {
  // intercepta o envio do formulario para salvar pela api
  event.preventDefault();
  if (!selectedGameId || busy) return;
  hideError();
  const status = byId('entry-status').value;
  const ratingValue = byId('entry-rating').value.trim();
  const rating = parseRating(ratingValue);
  const review = byId('entry-review').value.trim();
  if (status && !Object.keys(statusLabels).includes(status)) return showError('Escolha um status válido.');
  if (Number.isNaN(rating)) {
    byId('entry-rating').setAttribute('aria-invalid', 'true');
    return showError('Digite uma nota entre 1 e 5, com até duas casas decimais. Exemplo: 4,5.');
  }
  if (review.length > 800) return showError('A resenha deve ter no máximo 800 caracteres.');
  if (!status && rating === null && !review) {
    return showError('Escolha um status, uma nota ou escreva uma resenha antes de salvar.');
  }

  // usa a rota de edicao se o jogo ja estiver no diario; caso contrario, cadastra
  const gameId = selectedGameId;
  const data = { status, rating, review };
  setBusy(true);
  try {
    entries[gameId] = entries[gameId]
      ? await updateEntry(gameId, data)
      : await createEntry({ gameId, ...data });
  } catch (error) {
    showError(error.message);
    return;
  } finally {
    setBusy(false);
  }
  // refaz a tela com o registro devolvido pelo servidor
  renderAll();
  dialog.close();
  showToast('Registro salvo no diário.');
}

// preenche a lista de generos usando os jogos do catalogo.
function populateGenres() {
  const genres = [];
  for (const game of games) {
    if (!genres.includes(game.genre)) genres.push(game.genre);
  }
  genres.sort((a, b) => a.localeCompare(b, 'pt-BR'));
  for (const genre of genres) {
    const option = node('option', '', genre);
    option.value = genre;
    byId('genre-filter').append(option);
  }
}

// prepara a pagina assim que o modulo termina de carregar.
if (byId('genre-filter')) populateGenres();
byId('retry').addEventListener('click', loadDiary);
// consulta o diario de novo quando o navegador restaura a pagina do cache
window.addEventListener('pageshow', event => {
  if (event.persisted) loadDiary();
});
// impede fechar a janela com esc durante uma operacao
for (const modal of [dialog, confirmDialog]) {
  modal.addEventListener('cancel', event => {
    if (busy) event.preventDefault();
  });
}
loadDiary();

// liga a busca e o filtro do catalogo aos campos da pagina.
if (byId('catalog-search-form')) {
  byId('catalog-search-form').addEventListener('submit', (event) => event.preventDefault());
  byId('game-search').addEventListener('input', renderCatalog);
  byId('genre-filter').addEventListener('change', renderCatalog);
  byId('clear-search').addEventListener('click', () => {
    byId('game-search').value = '';
    byId('genre-filter').value = '';
    byId('collection-filter').value = '';
    renderCatalog();
    byId('game-search').focus();
  });
}
// usa os cartoes de estatisticas como atalhos para o filtro de status
const diaryFilter = byId('diary-filter');
if (diaryFilter) {
  const shortcuts = [];
  for (const status of Object.keys(statusLabels)) {
    const total = byId('stat-' + status);
    const card = total.closest('.stat-card');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'status-filter';
    button.value = status;
    button.append(...card.childNodes);
    card.append(button);
    shortcuts.push(button);
    button.addEventListener('click', () => {
      diaryFilter.value = diaryFilter.value === status ? '' : status;
      diaryFilter.dispatchEvent(new Event('change'));
    });
  }

  // marca o atalho que corresponde ao status escolhido no filtro
  function syncFilters() {
    for (const button of shortcuts) {
      button.setAttribute('aria-pressed', String(button.value === diaryFilter.value));
    }
  }

  diaryFilter.addEventListener('change', () => {
    syncFilters();
    renderDiary();
  });
  syncFilters();
}

// identifica qual card ou botao de exclusao recebeu o clique.
document.addEventListener('click', (event) => {
  const opener = event.target.closest('[data-open-game]');
  if (opener) openGame(opener.dataset.openGame, opener.dataset.openSource);
  const deleteButton = event.target.closest('[data-delete-game]');
  if (deleteButton) requestDelete(deleteButton.dataset.deleteGame);
});

// fecha a janela de detalhes e devolve o foco ao botao usado antes.
byId('dialog-close').addEventListener('click', () => dialog.close());
dialog.addEventListener('click', (event) => {
  if (!busy && event.target === dialog) dialog.close();
});
dialog.addEventListener('close', () => {
  selectedGameId = null;
  // procura o botao equivalente caso o card tenha sido redesenhado
  if (focusOrigin) {
    const id = focusOrigin.id;
    const source = focusOrigin.source;
    let replacement = document.querySelector(`[data-open-game="${id}"][data-open-source="${source}"]`);
    if (source === 'random') replacement = byId('random-game');
    if (!replacement) replacement = document.querySelector(`#catalog-grid [data-open-game="${id}"]`);
    if (!replacement) replacement = document.querySelector('a[href*="catalogo"]');
    if (replacement) replacement.focus();
    focusOrigin = null;
  }
});

// liga os campos e botoes do formulario de registro.
byId('entry-review').addEventListener('input', updateCounter);
byId('entry-rating').addEventListener('input', () => byId('entry-rating').removeAttribute('aria-invalid'));
form.addEventListener('submit', saveCurrentEntry);
byId('delete-entry').addEventListener('click', () => {
  if (selectedGameId) requestDelete(selectedGameId);
});

// a segunda janela confirma ou cancela a exclusao do registro.
byId('confirm-cancel').addEventListener('click', () => confirmDialog.close());
byId('confirm-delete').addEventListener('click', confirmDelete);
// devolve o foco para a janela de detalhes ou para o diario
confirmDialog.addEventListener('close', () => {
  let target;
  if (dialog.open) {
    target = byId('delete-entry');
  } else {
    target = document.querySelector(`[data-delete-game="${pendingDeleteId}"]`);
    if (!target) target = byId('diary-filter');
    if (!target) target = document.querySelector('a[href*="catalogo"]');
  }
  if (target) target.focus();
  pendingDeleteId = null;
});

// as estrelas sao atalhos para as notas inteiras. o campo aceita notas decimais.
const ratingInput = byId('entry-rating');
const stars = node('div', 'rating-stars');
stars.setAttribute('role', 'group');
stars.setAttribute('aria-label', 'Avaliar com estrelas');
ratingInput.after(stars);

// preenche as estrelas inteiras ate o valor informado
function paintStars(value) {
  for (const button of stars.children) {
    const filled = Number(button.value) <= value;
    button.classList.toggle('filled', filled);
    button.textContent = filled ? '★' : '☆';
  }
}

// sincroniza as estrelas com a nota que esta no campo
function syncStars() {
  paintStars(parseRating(ratingInput.value.trim()));
}

// preve a nota ao passar o mouse e preenche o campo ao clicar
for (let score = 1; score <= 5; score++) {
  const button = node('button', '', '☆');
  button.type = 'button';
  button.value = String(score);
  button.setAttribute('aria-label', 'Dar nota ' + score + ' de 5');
  button.addEventListener('pointerenter', () => paintStars(score));
  button.addEventListener('click', () => {
    ratingInput.value = String(score);
    ratingInput.dispatchEvent(new Event('input', { bubbles: true }));
  });
  stars.append(button);
}
stars.addEventListener('pointerleave', syncStars);
ratingInput.addEventListener('input', syncStars);

// configura o carrossel apenas na pagina de catalogo
if (byId('feature-open')) {
  const featured = ['red-dead-redemption-2', 'hades', 'elden-ring'];
  let position = 0;
  const panel = document.querySelector('.feature-panel');
  const pages = document.querySelector('.feature-pages');
  const copy = panel.querySelector('.feature-copy');
  let copyAnimation;
  const artwork = [byId('feature-image')];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let timer;

  // agenda a troca em quatro segundos quando a aba esta visivel e a ficha fechada
  function scheduleRotation() {
    clearTimeout(timer);
    if (document.hidden || dialog.open) return;
    timer = setTimeout(() => {
      if (!document.hidden && !dialog.open) showFeature(1);
    }, 4000);
  }

  document.addEventListener('visibilitychange', scheduleRotation);
  dialog.addEventListener('close', scheduleRotation);
  // prepara as imagens extras e cria um indicador clicavel para cada destaque
  featured.forEach((id, index) => {
    if (index > 0) {
      const image = new Image();
      image.alt = '';
      image.src = findGame(id).panorama;
      artwork.push(image);
      panel.prepend(image);
    }
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-label', 'Mostrar ' + findGame(id).title);
    button.addEventListener('click', () => showFeature(index - position));
    pages.append(button);
  });
  // atualiza a posicao do carrossel e volta ao inicio depois do ultimo jogo
  function showFeature(offset) {
    position = (position + offset + featured.length) % featured.length;
    const game = findGame(featured[position]);
    for (const [index, button] of Array.from(pages.children).entries()) {
      button.setAttribute('aria-current', String(index === position));
    }
    // troca a arte e reduz o movimento do texto conforme a preferencia do usuario
    if (offset) {
      const direction = Math.sign(offset);
      panel.style.setProperty('--art-offset', direction * 14 + 'px');
      artwork.forEach((image, index) => image.classList.toggle('active-art', index === position));
      copyAnimation?.cancel();
      const copyFrames = reducedMotion.matches
        ? [{ opacity: .48 }, { opacity: 1 }]
        : [
          { opacity: .28, transform: 'translateX(' + direction * 20 + 'px)' },
          { opacity: 1, transform: 'translateX(0)' }
        ];
      copyAnimation = copy.animate(copyFrames, {
        duration: 700,
        easing: 'cubic-bezier(.22, 1, .36, 1)'
      });
    }
    // mostra os dados do jogo e atualiza o destino do botao da ficha
    byId('feature-title').textContent = game.title;
    byId('feature-genre').textContent = 'Em destaque · ' + game.genre;
    byId('feature-open').dataset.openGame = game.id;
    byId('feature-open').setAttribute('aria-label', 'Ver jogo: ' + game.title);
    scheduleRotation();
  }
  // liga as setas e inicia o carrossel no primeiro destaque
  byId('previous').addEventListener('click', () => showFeature(-1));
  byId('next').addEventListener('click', () => showFeature(1));
  showFeature(0);
  // atualiza os resultados quando mudam o filtro ou a ordenacao
  byId('collection-filter').addEventListener('change', renderCatalog);
  byId('sort').addEventListener('change', renderCatalog);
  // sorteia um jogo entre os cards que passaram pelos filtros
  byId('random-game').addEventListener('click', () => {
    const cards = byId('catalog-grid').querySelectorAll('button');
    const card = cards[Math.floor(Math.random() * cards.length)];
    if (card) openGame(card.dataset.openGame, 'random');
  });
}
