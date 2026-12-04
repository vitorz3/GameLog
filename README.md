# GameLog

O GameLog é um diário pessoal de jogos. Explore o catálogo, organize o que você quer jogar, acompanhe seu progresso e guarde notas e resenhas dos jogos que já experimentou.

## Funcionalidades

- Catálogo com 20 jogos, fichas e destaques que alternam automaticamente.
- Busca por título, filtros por gênero e presença no diário, ordenação por título ou nota e sorteio entre os resultados.
- Diário com os status **Quero jogar**, **Jogando** e **Finalizado**.
- Cadastro, edição e exclusão de registros com notas de 1 a 5 e resenhas de até 800 caracteres.
- Filtro por status, contagem de registros e média das notas atribuídas.
- Interface responsiva com navegação por teclado.

## Tecnologias

| Parte | Tecnologias |
| --- | --- |
| Interface | HTML, CSS e JavaScript |
| Comunicação | Fetch API e JSON |
| Servidor | Node.js e Express |
| Banco de dados | SQLite, acessado pelo módulo `node:sqlite` |
| Dependências e testes | npm e `node:test` |

## Instalação e execução

Você precisa do **Node.js 24 ou superior** com npm. Baixe ou clone a branch `AV3` e abra o terminal na pasta que contém o `package.json`.

```sh
npm ci
npm start
```

Se o PowerShell bloquear o script do npm, use estes comandos.

```powershell
npm.cmd ci
npm.cmd start
```

Abra [http://127.0.0.1:3000](http://127.0.0.1:3000) no navegador. Para encerrar o servidor, pressione **Ctrl+C** no terminal. Se precisar usar outra porta, defina a variável de ambiente `PORT` antes de iniciar.

## Como usar

1. No **Catálogo**, procure um jogo e abra a ficha.
2. Preencha pelo menos um campo entre status, nota e resenha. A nota pode ter até duas casas decimais, como `4,5`. Clique em **Salvar registro**.
3. Abra **Meu Diário** para consultar seus jogos, filtrar por status e ver as estatísticas.
4. Use **Editar registro** para atualizar os dados ou **Excluir** para remover o jogo do diário.

Na primeira execução, o GameLog cria o banco local em `data/gamelog.sqlite`. Os registros ficam nesse arquivo e permanecem disponíveis depois de fechar o navegador ou reiniciar o servidor.

## API

| Método | Rota | Operação |
| --- | --- | --- |
| `GET` | `/api/registros` | Lista os registros |
| `POST` | `/api/registros` | Cria um registro |
| `PUT` | `/api/registros/:gameId` | Atualiza um registro |
| `DELETE` | `/api/registros/:gameId` | Exclui um registro |

## Testes

Execute `npm test` (ou `npm.cmd test` no PowerShell) para verificar as operações da API, a persistência dos registros e a validação dos dados.

## Créditos

As fontes das capas e imagens estão em [`assets/SOURCES.md`](assets/SOURCES.md).
