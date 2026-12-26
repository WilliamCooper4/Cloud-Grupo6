# Cloud-Grupo6
Projeto de Programação na ESMAD pela grupo 6 em 26/27

[Ver a arquitetura atual, a avaliação das 22 alíneas](docs/arquitetura.md)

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

## Configuração

Usar Node.js 24 ou superior. Criar um ficheiro local `.env` na raiz.
Apenas os scripts de preparação leem este ficheiro. Não publicar `.env`
nem a pasta `.runtime`, que contém a chave privada e configurações locais.

- Definir `DB_NAME` e, para outro cluster, `DB_URI` com os servidores e opções MongoDB, sem credenciais. O valor por omissão aponta ao Atlas do projeto.
- Criar contas com as permissões por coleção indicadas em [arquitetura](docs/arquitetura.md).
  Usar `DB_PASSWORD_USERS`, `DB_PASSWORD_EQUIPMENT`, `DB_PASSWORD_READINGS` e
  `DB_PASSWORD_NOTIFICATIONS`. Enquanto não houver uma senha individual,
  o script usa `worker_Pass`. A partilha permite que quem conheça uma senha
  tente entrar com as outras contas. Usar senhas distintas no Atlas e no ficheiro.
- Definir `JWT_REFRESH_SECRET` para renovação de sessões.
  O script gera a chave RS256 em `.runtime/signing.pem` no primeiro arranque.
  Preservar esta chave entre instalações para manter os tokens de acesso válidos.
  Os tokens antigos HS256 precisam de renovação ou novo login.
- Para registo e edição de perfis, configurar `EMAIL_SERVICE`, `EMAIL_USER`,
  `EMAIL_PASS`, `C_CLOUD_NAME`, `C_API_KEY` e `C_API_SECRET`.
- As antigas variáveis `DB_USER`, `DB_PASSWORD`, `SECRET` e `DB_HOST` não são usadas.

## Consumos anormais, avisos e tickets

Em `.env`, definir `CONSUMPTION_LIMIT=100` ou outro número positivo.
Cada leitura é tratada como consumo do intervalo, na unidade enviada.
Um valor estritamente superior ao limite marca `Anomalo=true` no POST ou PATCH.
Para contadores cumulativos é necessário adaptar a regra ao diferencial.
No Swarm, o RabbitMQ é interno. Preservar `.runtime/rabbit-password`
com o volume do broker, pois o utilizador é criado na primeira inicialização.
Para `npm start`, iniciar um RabbitMQ acessível e definir `AMQP_URL` no
`.env` (por omissão `amqp://guest:guest@127.0.0.1:5672` para um broker local).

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

## Docker Swarm

Em Docker Desktop com contentores Linux e um único nó, executar `docker swarm init`
apenas se ainda não estiver num Swarm. Na raiz do projeto executar

```powershell
npm run deploy:local
docker stack services smartwater
docker stack ps smartwater --no-trunc
Invoke-WebRequest http://localhost:3000/health
```

O script constrói cinco imagens, cria seis Docker Secrets versionados
por stdin e executa `docker stack deploy`. Aguardar 1/1 em cada serviço.
Só o gateway publica a porta 3000. O endpoint de saúde do gateway só
confirma o estado do próprio processo. Verificar os restantes serviços
com `docker ps`. Repetir o comando de deploy para aplicar alterações.
As chaves internas são renovadas em conjunto. Pode haver indisponibilidade
durante a atualização. Os segredos externos antigos permanecem no Swarm
para recuperação. Rever e retirar os que já não forem necessários.

Para vários nós Linux, adicionar workers ao Swarm, autenticar o Docker
num registo autorizado e definir `SMARTWATER_REGISTRY` com o prefixo do
registo e namespace, sem barra final. Executar `npm run deploy` no manager.
Este comando envia as imagens para esse registo. O gateway fica num manager
e os serviços de domínio nos workers. Para demonstrar escala executar

```powershell
docker service scale smartwater_leituras-consumo=3
docker service ps smartwater_leituras-consumo
docker service scale smartwater_leituras-consumo=1
```

## Desenvolvimento sem Swarm

Com a porta 3000 livre e Python 3.12 num ambiente virtual ativo, executar
`npm ci`, `python -m pip install -r leituras-consumo/requirements.txt` e
`npm start`. O gateway usa a porta 3000 e os processos internos usam
4101 a 4104 na interface local. O arranque local também usa o Atlas configurado.

## Testes sem escrita no Atlas

```powershell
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
