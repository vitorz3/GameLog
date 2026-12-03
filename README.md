# GameLog — diário de jogos

Quem joga vários títulos pode perder o controle do que quer começar, do que está jogando e do que já terminou. O GameLog reúne esse histórico, as notas e as resenhas em um diário pessoal.

## Executar

Instale o Node.js 24 ou superior com NPM. A versão testada foi a 24.19.0. Abra o terminal na pasta que contém este README e execute:

```sh
npm ci
npm start
```

Abra http://127.0.0.1:3000 no navegador. Para encerrar, pressione Ctrl+C. A primeira instalação baixa as dependências. As capas são locais e o servidor cria automaticamente o banco SQLite em `data/gamelog.sqlite`. Se a porta estiver ocupada, configure a variável PORT antes de iniciar.

Cada instalação tem um diário compartilhado por todos os navegadores que acessam aquele servidor local. O diário começa vazio. Os registros da versão anterior permanecem no armazenamento do navegador de origem e precisam ser cadastrados novamente para aparecer neste banco.

## Funcionalidades

- Consultar 20 jogos, navegar pelos destaques e abrir as fichas com artes locais.
- Buscar por título, filtrar por gênero e presença no diário, ordenar por título ou nota e sortear um jogo entre os resultados.
- Registrar um jogo como Quero jogar, Jogando ou Finalizado, atribuir nota e escrever resenha.
- Consultar, editar, filtrar e excluir registros em Meu Diário, com confirmação de exclusão.
- Acompanhar totais por status e média das notas. Jogos sem nota ficam fora da média.

## Como os dados circulam

1. `index.html` e `diario.html` usam HTML semântico. O CSS em `css/styles.css` adapta a grade e os diálogos à largura da tela.
2. `js/app.js` trata eventos, valida o formulário e atualiza a interface. `js/catalog.js` contém o catálogo fixo e os status. As fontes das capas estão em `assets/SOURCES.md`.
3. `js/api.js` usa Fetch e JSON. Uma operação só altera o diário exibido após a confirmação do servidor.
4. `backend/server.js` inicia o servidor Node. `backend/app.js` configura o Express, os arquivos públicos e o tratamento de erros.
5. `backend/routes.js` valida os dados e chama `backend/database.js`, que usa o módulo node:sqlite e consultas SQL parametrizadas. A chave primária game_id garante um registro por jogo.

| Método | Rota | Resultado |
| --- | --- | --- |
| POST | /api/registros | Cria e retorna o registro (201) |
| GET | /api/registros | Lista os registros (200) |
| PUT | /api/registros/:gameId | Substitui os campos do registro e retorna o resultado (200) |
| DELETE | /api/registros/:gameId | Exclui o registro e responde sem corpo (204) |

Exemplo de corpo do POST:

```json
{"gameId":"hades","status":"finished","rating":4.5,"review":"Gostei da progressão."}
```

No PUT o identificador vem da URL. Cada registro precisa de pelo menos um campo preenchido. O status aceita want, playing, finished ou vazio. A nota aceita de 1 a 5 com até duas casas ou null. O formulário converte vírgula em ponto. A resenha aceita até 800 caracteres. Erros incluem uma mensagem no campo error. Dados inválidos retornam 400, registros ausentes na edição ou exclusão retornam 404 e criação duplicada retorna 409.

## Testes e acessibilidade

Execute `npm test` para testar a API com bancos isolados. Os testes cobrem CRUD, persistência após reabrir o arquivo, duplicidade, registros inexistentes e limites dos campos.

Na avaliação em Chrome, o Lighthouse registrou 100/100 em acessibilidade nas duas páginas. O axe-core também foi executado no catálogo, no diário vazio e preenchido e na ficha aberta, sem violações detectadas nos estados testados. A pontuação automática cobre parte das diretrizes WCAG.

A verificação por teclado usou Tab, Enter, setas e Esc. Foram testados o CRUD, o retorno do foco ao fechar a ficha e a recuperação após falha no carregamento. A interface usa rótulos associados aos campos, foco visível, diálogos nativos e avisos de erro e sucesso. Foram conferidas larguras de 320, 390 e 1280 px. Na edição com conexão interrompida, o formulário preservou a resenha e permitiu repetir o envio.

Para repetir a avaliação, abra cada página no Chrome, acesse DevTools > Lighthouse, selecione Acessibilidade e gere o relatório. Teste também os diálogos pelo teclado e use a emulação de celular.

## Demonstração em dupla

**Primeira parte (cerca de 7 minutos).** Apresentem o problema, a busca, os filtros e o diário. Mostrem a adaptação ao celular, o foco pelo teclado e uma mensagem de validação. Localizem os elementos semânticos no HTML e uma regra de responsividade no CSS.

**Segunda parte (cerca de 7 minutos).** Abram Rede no DevTools e filtrem por Fetch/XHR. Cadastrem Hades como Jogando (POST), abram Meu Diário (GET), mudem para Finalizado com nota 4,5 e resenha (PUT). Recarreguem a página e confiram a média. Excluam o registro (DELETE). Mostrem o JSON e acompanhem uma operação desde o evento em app.js até o SQL, explicando a resposta e a atualização da tela.
