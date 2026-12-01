# ViajaJunto — Frontend

Interface web do ViajaJunto, o planejador de viagens colaborativo — sozinho, com
amigos ou em família. Consome a API do backend deste repositório sem alterá-la.

React 18 + TypeScript + Vite, TanStack Query, React Router e `react-globe.gl`.

## Como rodar

1. Suba o backend (na raiz do repositório), como descrito no README principal:

   ```powershell
   docker compose up -d --build
   ```

   Se a porta 5432 já estiver ocupada na sua máquina, escolha outra só para o banco:
   `$env:POSTGRES_PORT = "5434"; docker compose up -d`.

2. Rode o frontend:

   ```powershell
   cd frontend
   npm install
   npm run dev
   ```

3. Abra <http://localhost:3000>. Em desenvolvimento, a tela de login tem um botão que
   preenche a conta de demonstração do seed (`criador.demo@example.com` / `DemoViaja123!`).

A porta 3000 é fixa porque o backend gera os links de convite (`/convite?token=…`) e
de redefinição de senha (`/redefinir-senha?token=…`) apontando para ela. Os emails
caem no Mailpit, em <http://localhost:8025>.

| Script | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento com proxy para a API |
| `npm run build` | Checagem de tipos + build de produção em `dist/` |
| `npm run preview` | Serve o build de produção, também com o proxy |
| `npm run typecheck` | Só a checagem de tipos |

### Dados da demonstração

O seed do backend deixa a Ana com 24 viagens genéricas. Para a apresentação, rode uma
vez, na raiz do repositório e com o `docker compose` no ar:

```powershell
node frontend/demo/preparar-demo.mjs
```

O script não altera o backend: importa destinos e atividades novos pelo importador de
catálogo do próprio backend (`frontend/demo/catalogo-demo.json`, via `docker compose
exec`) e monta tudo pela API pública, aceitando os convites pelo link real do Mailpit.
Pode ser executado de novo: apaga as viagens da Ana e recria.

| Viagem da Ana | Situação | Quem vai |
| --- | --- | --- |
| Natal em família em Nova York (20–28 dez 2026) | confirmada | Bruno (editor), Carla (visualizadora) |
| Eurotrip de primavera — Lisboa, Paris, Amsterdã e Roma | planejando | sozinha |
| Roadtrip pela costa leste dos EUA — Boston a Miami | planejando | Diego (editor), Bruno (visualizador) |
| Primavera no Japão — Tóquio e Kyoto | concluída | Bruno (editor), Diego (visualizador) |
| Cancún em família | concluída | Bruno (editor), Carla (visualizadora) |
| Carnaval em Florianópolis | concluída | Diego (editor), Carla (visualizadora) |
| Fim de semana em Buenos Aires | concluída | Carla (editora) |

As viagens concluídas têm atividades realizadas e avaliações publicadas, então o ranking
e os países visitados (Argentina, Brasil, Japão e México) já aparecem preenchidos. Todas
as contas usam a senha `DemoViaja123!`; Elisa (`vazio.demo`) e Felipe (`descartavel.demo`)
não são tocados.

### Avaliações do Tripadvisor

As notas de atividades e destinos vêm da [Tripadvisor Terra API](https://docs.terra.tripadvisor.com)
(a Content API antiga foi desligada em 31/08/2026). Para ativá-las:

1. Crie uma conta em <https://www.tripadvisor.com/developers>, escolha o plano **Discover** e
   gere uma chave em “Create API Key”.
2. Crie `frontend/.env.local` (ignorado pelo git) com `TRIPADVISOR_API_KEY=<sua chave>`.
3. Reinicie o `npm run dev`.

Sem a chave, as notas simplesmente não aparecem (a interface avisa em desenvolvimento).

Como funciona: o servidor do Vite (`server/tripadvisor.ts`) faz as chamadas com a chave, que
nunca vai para o navegador. Para cada atividade do catálogo ele busca o local equivalente na
Tripadvisor (nome, país e categoria) e guarda **somente o ID** em `.cache/tripadvisor-ids.json`,
única informação que a política da Tripadvisor permite armazenar. As notas são buscadas a cada
visita, em uma única chamada em lote. A nota de um destino é a média das notas das suas
atividades, ponderada pelo número de avaliações.

Custos e limites (plano Discover): cada local devolvido é cobrado, os primeiros 1.000 são grátis
por conta e depois custam cerca de US$ 0,015 cada; a busca de IDs é limitada a 1 por segundo,
então a primeira visita a uma lista nova demora alguns segundos. A página inicial consulta ~32
atividades por visita. A exibição segue a exigência de crédito: nota, número de avaliações e
link para o Tripadvisor. Antes de publicar, inclua o logotipo oficial conforme as
[diretrizes da marca](https://tripadvisor.mediaroom.com/logo-guidelines).

### Fotos

As fotos do Unsplash usadas no globo e nas capas ficam também em `public/fotos/`, e o
componente de foto usa a cópia local quando ela existe: em algumas redes o navegador não
consegue conectar ao CDN do Unsplash. As demais fotos (Wikimedia Commons e as do seed)
são carregadas da origem, com duas novas tentativas antes de mostrar um fundo neutro.

### Por que um proxy

A API não habilita CORS. Em vez de mudar o backend, o Vite atende o frontend e repassa
`/api/*` para `http://localhost:8000` na mesma origem (veja `vite.config.ts`). Para
publicar em produção, sirva o `dist/` atrás de um proxy reverso que faça o mesmo
repasse de `/api`, ou aponte `VITE_API_URL` para a API — nesse caso o backend
precisará liberar CORS para o domínio do frontend. Variáveis em `.env.example`.

## Telas e endpoints

| Tela | Rota | Endpoints usados |
| --- | --- | --- |
| Início | `/` | `GET /catalogo/destinos`, `GET /catalogo/destinos/ranking` |
| Entrar, cadastro, senha | `/entrar`, `/cadastro`, `/recuperar-senha`, `/redefinir-senha` | `/auth/*`, `POST /usuarios`, `GET /usuarios/me` |
| Explorar | `/explorar` | `GET /catalogo/destinos`, `GET /catalogo/atividades[/{id}]` |
| Destino | `/explorar/destinos/:id` | `GET /catalogo/destinos/{id}`, `POST /viagens/{id}/destinos` |
| Nova viagem (assistente: um ou mais destinos, noites por parada, atividades, convites) | `/viagens/nova[?destino=id]` | `POST /viagens`, `POST …/destinos`, `POST …/atividades`, `POST …/convites` |
| Minhas viagens | `/viagens` | `GET/POST /viagens`, `GET /viagens/{id}/destinos`, `GET /usuarios/me/paises-visitados` |
| Viagem — Roteiro | `/viagens/:id` | `/viagens/{id}`, `/destinos`, `/destinos/ordem`, `/atividades`, `PUT …/avaliacao` |
| Viagem — Mapa | `?aba=mapa` | `GET /viagens/{id}/mapa` |
| Viagem — Orçamento | `?aba=orcamento` | `GET/PUT /viagens/{id}/orcamento` |
| Viagem — Pessoas | `?aba=pessoas` | `/viagens/{id}/membros`, `/viagens/{id}/convites` |
| Aceitar convite | `/convite?token=` | `POST /viagens/convites/aceitar` |
| Perfil | `/perfil` | `PATCH/DELETE /usuarios/me`, `PATCH /usuarios/me/senha`, países visitados |
| Notificações | barra superior | `/notificacoes`, contador com polling a cada 45 s |

As permissões seguem a matriz do backend: o organizador (criador) faz tudo; editores
alteram roteiro, atividades, orçamento e status; visualizadores acompanham e avaliam
atividades concluídas. A interface esconde o que o papel não permite, e a API continua
sendo quem decide.

## Design

- **Apple Human Interface Guidelines**: hierarquia tipográfica (SF Pro quando disponível,
  Inter como alternativa), grid de 8 pt, alvos de toque de 44 px, controles segmentados,
  sheets para tarefas curtas e modo escuro automático (ou escolhido no menu da conta).
- **Liquid Glass** (`src/styles/glass.css`): superfícies translúcidas em camadas — desfoque
  e saturação do fundo, brilho interno que acompanha o ponteiro, borda especular e
  sombras internas de espessura. Com `prefers-reduced-transparency`, viram superfícies
  sólidas; com `prefers-reduced-motion`, as animações e o giro do globo param.
- **Paleta azul e verde** (`src/styles/tokens.css`), com o degradê da marca indo de um ao
  outro, inclusive nos pontos do globo.
- **Globo**: na página inicial, os destinos do catálogo (e alguns lugares de inspiração)
  ficam marcados; conforme o globo gira, o lugar de frente para a câmera abre um cartão
  com foto. Na viagem, o globo mostra a rota entre as paradas; no perfil, os países
  visitados.
- Referências: busca em destaque (momondo), cartões com foto e legenda sobre a imagem
  (withlocals) e roteiro com várias paradas (airwander).

## Estrutura

```text
src/api/          Cliente HTTP, tipos (schemas Pydantic), endpoints, chaves de cache
                  (chaves.ts) e hooks de dados por recurso (consultas.ts)
server/           Intermediário da Tripadvisor para o servidor do Vite
src/state/        Sessão (JWT), toasts e tema
src/components/   UI base (Glass, Sheet, Field…), layout, globos e sheets reutilizáveis
src/pages/        Telas; pages/viagem/ reúne as abas da viagem
src/styles/       Tokens, base, vidro, componentes e estilos por área
src/utils/        Formatação pt-BR, rótulos, fotos de destaque e hooks
```

## Convenções de código

- **Dados**: as telas usam os hooks de `api/consultas.ts` (`useViagem`, `useRoteiro`,
  `usePapelNaViagem`, `useExcluirViagem`…) em vez de montar `useQuery` à mão.
- **Cache**: toda chave vem de `api/chaves.ts`. O que pertence a uma viagem fica sob
  `['viagem', id, …]`; depois de qualquer mudança, `useInvalidarViagem()(id)` atualiza
  roteiro, atividades, mapa, orçamento e pessoas de uma vez.
- **Permissões**: `usePapelNaViagem` segue a matriz do backend (criador, editor,
  visualizador); a interface só esconde ações, quem decide é a API.
- **Validação de conta**: `utils/validacao.ts` espelha as regras do backend (inclusive o
  limite de 72 bytes do bcrypt).
- **UI**: peças genéricas em `components/ui.tsx` (`Glass`, `Sheet`, `Field`, `AlertaErro`…);
  componentes de domínio pequenos e reutilizáveis (`NotaDaAtividade`, `CarrosselFotos`,
  `ParadaSheet`).

## Limitações conhecidas

- O tipo da viagem (Individual, Amigos, Família) é escolhido na criação, mas a API não
  tem esse campo: ele fica salvo no navegador de quem criou e não aparece para os outros.
- A foto do “Coliseu” no seed do backend aponta para uma URL que responde 404; a
  interface mostra um fundo neutro no lugar.
- As fotos de inspiração do globo vêm do Unsplash e exigem internet.
