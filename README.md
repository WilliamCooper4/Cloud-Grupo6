# SmartWater · Cloud Grupo 6

Aplicação de gestão de consumos de água do Grupo 6 da ESMAD, 2026/27.
O gateway expõe a API REST, GraphQL e Swagger na porta 3000.

## 1. Preparar o ambiente

Os comandos seguintes usam PowerShell. Para executar em Docker Swarm,
instalar Git, Node.js 24 ou superior com npm e Docker com suporte para
contentores Linux. O Docker Desktop inclui o Compose usado nos testes.
O Python é instalado na imagem de Leituras. O MongoDB é externo à stack.

```powershell
git clone https://github.com/WilliamCooper4/Cloud-Grupo6.git
Set-Location Cloud-Grupo6
node --version
npm --version
docker version
docker info --format '{{.OSType}} / {{.Swarm.LocalNodeState}}'
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Se já tens o repositório, começa na raiz e omite o clone e a mudança de pasta.
Confirma que o Docker apresenta cliente e servidor e que o tipo é `linux`.
Reserva a porta 3000. No Windows, se a execução de `npm.ps1` estiver
bloqueada, usa `npm.cmd` nos comandos.

## 2. Configurar o MongoDB e o ficheiro .env

Cria uma base de dados de teste, por exemplo `smartwater`. Cria as coleções
abaixo antes do primeiro arranque e atribui a cada conta as permissões
`find`, `insert`, `update` e `remove` nas coleções indicadas.
Os nomes das contas são definidos em [scripts/config.js](scripts/config.js).

| Conta MongoDB | Coleções | Variável no .env |
|---|---|---|
| worker_users | utilizadores | DB_PASSWORD_USERS |
| worker_equipment | locals, controlls, contadores | DB_PASSWORD_EQUIPMENT |
| worker_readings | leituras | DB_PASSWORD_READINGS |
| worker_notifications | avisos, tickets | DB_PASSWORD_NOTIFICATIONS |

Edita a cópia local de [.env.example](.env.example). Não publiques `.env`
nem `.runtime`, onde os scripts guardam chaves e configurações.

- Substitui `DB_URI` pelo URI do cluster sem utilizador nem palavra-passe.
  Usa o `authSource` das contas. No Atlas, permite o acesso dos IPs de saída
  dos nós. Dentro de um contentor, `localhost` aponta para o próprio contentor.
- Define `DB_NAME` e as quatro palavras-passe distintas da tabela.
  Se uma senha incluir `#`, coloca o valor entre aspas no ficheiro.
- Gera um segredo para `JWT_REFRESH_SECRET` com o comando abaixo e copia
  o resultado para o ficheiro. A chave de assinatura RS256 é gerada automaticamente.
- Para registar utilizadores, define `EMAIL_SERVICE`, `EMAIL_USER` e `EMAIL_PASS`
  com um serviço suportado pelo Nodemailer e credenciais de envio válidas.
  Para usar imagens de perfil, configura também `C_CLOUD_NAME`, `C_API_KEY`
  e `C_API_SECRET` do Cloudinary.
- Mantém `CONSUMPTION_LIMIT=100` para a demonstração. O Swarm configura
  o RabbitMQ automaticamente. `AMQP_URL` só é lido no arranque sem Swarm.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

## 3. Executar com Docker Swarm

Num único nó, se o estado do Swarm for `inactive`, executa
`docker swarm init` uma vez. Se já estiver ativo, usa o manager existente.
O comando de deploy atualiza a stack `smartwater` se ela já existir e
reaplica as réplicas declaradas em `stack.yml`. Não o executes sobre uma
instalação que pretendas manter inalterada.

```powershell
npm run deploy:local
docker stack services smartwater
docker stack ps smartwater --no-trunc
```

O script usa os módulos nativos do Node.js. As imagens instalam as dependências
com `npm ci` e `pip`. O deploy constrói cinco imagens, cria seis Docker Secrets
e inicia o gateway, os quatro serviços e o RabbitMQ. Aguarda que as réplicas
ativas coincidam com as desejadas nos seis serviços. Preserva
`.runtime/signing.pem` entre deploys e `.runtime/rabbit-password` enquanto
reutilizares o volume do RabbitMQ. As credenciais internas mudam a cada
deploy e podem ocorrer falhas transitórias durante a atualização.

### Vários nós

Junta os workers ao Swarm. No manager, autentica-te num registo com
permissão de escrita e define o prefixo na sessão PowerShell, sem barra final.
Substitui o exemplo pelo teu registo. Este comando publica as imagens.

```powershell
docker login registry.example.org
$env:SMARTWATER_REGISTRY = "registry.example.org/grupo6"
npm run deploy
docker stack services smartwater
```

### Confirmar o arranque

```powershell
curl.exe -fsS http://localhost:3000/health
(Invoke-RestMethod http://localhost:3000/docs/openapi.json).info.title
docker service logs --tail 30 smartwater_utilizadores-auth
```

Espera-se `OK` e `SmartWater`. O primeiro pedido só verifica o gateway.
Para confirmar o acesso aos dados, abre o [Swagger](http://localhost:3000/docs/),
regista uma conta de teste em `POST /users/register` e faz login em
`POST /users/login`. Espera-se HTTP 201 e 200, respetivamente.
Usa o `accessToken` em **Authorize** e consulta o teu perfil com
`GET /users/{id}`, substituindo o ID pelo `userId` do login.

Uma conta nova não tem perfil de manutenção. Para testar equipamentos
numa base nova, o responsável pela base de teste deve atribuir
`accessAdmin` com o valor `ADM` ou `MNT` ao documento da conta em
`utilizadores`. Volta a iniciar sessão para obter um JWT com o novo perfil.

### Demonstrar a escala

Numa instalação de teste com uma réplica inicial de Leituras, aumenta para
três, confirma a distribuição e repõe o valor inicial.

```powershell
docker service scale smartwater_leituras-consumo=3
docker service ps smartwater_leituras-consumo
docker service scale smartwater_leituras-consumo=1
```

### Diagnóstico e paragem

- Se um serviço não arrancar, consulta `docker stack ps smartwater --no-trunc`
  e `docker service logs --tail 50 smartwater_leituras-consumo`, adaptando o nome.
  Para erros de MongoDB, verifica o URI, as permissões e o acesso de rede.
- Se o registo falhar no envio de email, a conta pode já estar gravada.
  Confirma com o login antes de repetir o registo.
- Para parar a instalação de teste, usa `docker stack rm smartwater` no manager.
  Os volumes, os secrets externos e os dados MongoDB permanecem.

## Desenvolvimento sem Swarm

Como alternativa ao Swarm, inicia um RabbitMQ acessível em `AMQP_URL`.
Usa Python 3.12 e mantém livres as portas 3000 e 4101 a 4104.
Com o mesmo `.env` configurado, executa os comandos seguintes na raiz.

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
npm ci
python -m pip install -r leituras-consumo/requirements.txt
npm start
```

Usa Ctrl+C para terminar. Este modo acede ao MongoDB indicado em `.env`.

## Swagger UI e OpenAPI

Com o gateway ativo, abrir [Swagger UI](http://localhost:3000/docs/) ou
[OpenAPI em JSON](http://localhost:3000/docs/openapi.json). Há vistas por domínio
para [utilizadores](http://localhost:3000/docs/users/),
[leituras](http://localhost:3000/docs/readings/),
[equipamentos](http://localhost:3000/docs/equipment/) e
[notificações](http://localhost:3000/docs/notifications/).
Cada vista disponibiliza o respetivo `openapi.json`. A documentação abrange
as rotas públicas do gateway. Os pedidos de avisos e tickets exigem JWT.

Em `POST /users/login`, selecionar **Try it out**, introduzir as credenciais
de teste e executar. Em **Authorize**, colar apenas o valor de `accessToken`.
O navegador gere o cookie de renovação. Os pedidos podem modificar dados reais.

O swagger-jsdoc lê `*/routes/*.js` quando o gateway arranca.
Ao alterar rotas, atualizar as anotações e `docs/components.js`.
O serviço FastAPI também gera a sua própria especificação interna.

## Postman REST

Importar [SmartWater REST](docs/SmartWater-REST.postman_collection.json).
Esta versão portátil inclui as 38 operações REST públicas e `GET /health`.
Usar um ambiente sem variáveis que se sobreponham às da coleção.
Definir localmente `base_url` (por omissão `http://localhost:3000`),
`username` e `password`. Para registo, definir também `email` e usar uma
palavra-passe com pelo menos 10 caracteres. Não publicar os valores pessoais.

Enviar os pedidos individualmente numa base de teste. O registo e o login
guardam `token` e `userId`. Manter os cookies ativos para renovar a sessão.
Para demonstrar equipamentos, iniciar sessão como ADM ou MNT e criar por
ordem um controlador, um local, um contador e uma leitura. Cada criação
guarda o ID usado nas consultas e edições seguintes. Para avisos e tickets,
criar primeiro o recurso ou preencher `warningId` e `ticketId` manualmente.
Verificar os IDs antes de executar DELETE. Eliminar um local remove também
os contadores e leituras associados.

## GraphQL no serviço de locais e equipamentos

Importar [a coleção de exemplo](docs/SmartWater-GraphQL.postman_collection.json)
no Postman. Definir localmente `accessToken` com o JWT do login, sem o prefixo
Bearer, e `locationId` com o ID de um local obtido em `GET /locations`.
Também é possível usar o Swagger em Locais. O gateway recebe
`POST http://localhost:3000/graphql` com autorização Bearer e corpo JSON.

```json
{
  "query": "query Local($id: ID!, $month: Int, $year: Int) { location(id: $id, month: $month, year: $year) { nome contadores { id tipo leituras { leitura createdAt } } } }",
  "variables": { "id": "000000000000000000000001", "month": 3, "year": 2026 }
}
```

Substituir o ID de exemplo. Sem mês e ano, a consulta usa o mês anterior
em UTC. Apenas o proprietário, ADM e MNT podem consultar o local.
Verificar também `errors` no corpo de respostas HTTP 200.

## Consumos anormais, avisos e tickets

Em `.env`, definir `CONSUMPTION_LIMIT=100` ou outro número positivo.
Cada leitura é tratada como consumo do intervalo, na unidade enviada.
Um valor estritamente superior ao limite marca `Anomalo=true` no POST ou PATCH.
Para contadores cumulativos é necessário adaptar a regra ao diferencial.

Demonstração pelo Swagger com tokens válidos e um contador de um local de teste

1. Como ADM/MNT, executar `POST /readings` com `{"id_contador":"<id de 24 hexadecimais>","leitura":120}`.
2. Consultar `GET /warnings` alguns segundos depois como titular do local ou ADM/MNT.
   O aviso automático tem o mesmo `_id` da leitura. Contadores sem local direto
   ou sem titular válido produzem avisos apenas para ADM/MNT.
3. Como titular, executar `POST /tickets` com `{"warningId":"<id do aviso>","titulo":"Possível fuga","text":"Verificar contador"}`.
   A associação é opcional. O aviso tem de estar visível e pertencer ao titular do ticket.
4. Como MNT, executar `PATCH /tickets/{id}` com `{"estado":"em_tratamento"}` e depois
   `{"estado":"resolvido"}`. O estado inicial é `aberto`.

Ambos os recursos suportam GET e POST na coleção e GET, PUT, PATCH e DELETE por ID.
POST e PUT requerem `titulo` e `text`. Só ADM/MNT podem escrever avisos,
definir `visivel`, escolher `userId` na criação ou mudar o estado dos tickets.
Os restantes utilizadores gerem os seus tickets e consultam os seus avisos visíveis.
O histórico de avisos já publicados é preservado quando a leitura é corrigida ou eliminada.

## Logging no Docker Swarm

Depois de publicar as imagens atualizadas, executar em PowerShell um login
sem credenciais para gerar um aviso sem criar dados. O comando seguinte
recolhe o identificador da resposta HTTP 400 e procura-o nas duas camadas.

```powershell
$headers = curl.exe -sS -D - -o NUL -X POST http://localhost:3000/users/login -H "Content-Type: application/json" -d "{}"
$requestId = ($headers | Select-String '^X-Request-ID: (.+)$').Matches.Groups[1].Value.Trim()
if (!$requestId) { throw "Resposta sem X-Request-ID" }
docker service logs --raw --since 5m smartwater_gateway 2>&1 | Select-String -SimpleMatch $requestId
docker service logs --raw --since 5m smartwater_utilizadores-auth 2>&1 | Select-String -SimpleMatch $requestId
```

Esperam-se dois eventos `auth.denied` com nível `WARN`, o mesmo `requestId`
e durações independentes. Para acompanhar as leituras em direto, usar
`docker service logs --raw --tail 20 -f smartwater_leituras-consumo`.
Consultar a [estratégia de logging](docs/arquitetura.md#logging-e-diagnóstico).

## Testes sem escrita no Atlas

```powershell
npm ci
npm test
docker build -t smartwater-readings:test leituras-consumo
Get-Content -Raw test/readings_test.py | docker run --rm -i --network none smartwater-readings:test python -
```

Para testar a integração real entre Python, MongoDB, RabbitMQ e Node.js
numa rede isolada, com a consulta ao serviço de equipamentos simulada, executar

```powershell
docker compose -f test/alerts.compose.yml up --build --exit-code-from check --attach check --attach producer
docker compose -f test/alerts.compose.yml down -v
```

Os testes Node simulam as operações MongoDB e o serviço de leituras.
Os testes Python exercitam a API FastAPI com a coleção simulada.

## Validação numa instalação limpa

Numa cópia dos ficheiros do projeto sem dependências, chaves ou configuração
anteriores, passaram 9 testes Node.js e 4 testes Python. As cinco imagens
arrancaram numa rede Docker Compose isolada com MongoDB 7, quatro contas
restritas e RabbitMQ 4. Com uma conta ADM de teste criada diretamente na
base, foram validados o gateway, o OpenAPI, o login, a criação de controlador,
local, contador e leitura, a consulta GraphQL, o aviso assíncrono e o ticket.

A configuração de Swarm foi verificada com `docker stack config` para os dois
modos de colocação. Este ensaio não incluiu um novo deploy no Swarm, Atlas,
envio de email, Cloudinary ou o arranque nativo sem contentores.
