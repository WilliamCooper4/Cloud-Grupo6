# Cloud-Grupo6
Projeto de Programação na ESMAD pela grupo 6 em 26/27

[Ver a arquitetura atual, a proposta para a entrega e a avaliação das 22 alíneas](docs/arquitetura.md)

## Swagger UI e OpenAPI

Com o gateway ativo, abrir [Swagger UI](http://localhost:3000/docs/) ou
[OpenAPI em JSON](http://localhost:3000/docs/openapi.json). Há vistas por domínio
para [utilizadores](http://localhost:3000/docs/users/),
[leituras](http://localhost:3000/docs/readings/),
[equipamentos](http://localhost:3000/docs/equipment/) e
[notificações](http://localhost:3000/docs/notifications/).
Cada vista disponibiliza o respetivo `openapi.json`. A documentação abrange
as rotas públicas do gateway. Avisos e tickets têm respostas provisórias.

Em `POST /users/login`, selecionar **Try it out**, introduzir as credenciais
de teste e executar. Em **Authorize**, colar apenas o valor de `accessToken`.
O navegador gere o cookie de renovação. Os pedidos podem modificar dados reais.

O `swagger-jsdoc` lê as anotações `@openapi` de `routes/*.js` no arranque.
Ao alterar uma rota, atualizar a anotação e os esquemas em `docs/components.js`.
Executar `npm test` para comparar os caminhos e métodos com os routers Express.
Em Docker, reconstruir a imagem e atualizar o gateway.

## Docker Swarm

O gateway (`init.js`) corre num manager. É o único serviço que publica uma
porta (3000), recebe o segredo com o conteúdo de `.env` e acede ao MongoDB.
Mantém as rotas HTTP, autorização, JWT, operações de persistência, envio SMTP
e uploads para Cloudinary. O Swarm gere o agendamento e as réplicas.

Os quatro serviços usam a mesma imagem e um processo Express por réplica.
Cada um comunica com o gateway numa rede overlay cifrada distinta, na porta
interna 4000. O gateway delega apenas as tarefas abaixo. Operações simples
como eliminar uma leitura continuam inteiramente no gateway.

| Serviço | Tarefas |
|---|---|
| utilizadores-auth | Gerar e comparar hashes bcrypt |
| leituras-consumo | Validar leituras e calcular o intervalo mensal UTC |
| notificacoes-ocorrencias | Preparar textos de email e responder a avisos e tickets |
| locais-equipamentos | Preparar dados de locais e controladores e validar associações de contadores |

Avisos e tickets ainda não persistem dados. As rotas de tickets antes sem
resposta devolvem 501. Se um worker estiver indisponível, o gateway devolve
503 nas operações que dependem dele.

### Configuração

Preencher o ficheiro local `.env` antes do deploy. Não o incluir no Git.

- MongoDB usa `DB_USER`, `DB_PASSWORD` e `DB_NAME`. Os servidores Atlas
  continuam definidos em `models/db.config.js`. O código atual ignora `DB_HOST`.
- JWT precisa de `SECRET` e `JWT_REFRESH_SECRET` distintos.
- Email usa `EMAIL_SERVICE`, `EMAIL_USER` e `EMAIL_PASS`.
- Imagens usam `C_CLOUD_NAME`, `C_API_KEY` e `C_API_SECRET`.

O Swarm cria o segredo a partir de `.env`. Para alterar os valores depois
do deploy, usar um novo nome de segredo e atualizar a referência no gateway.

### Teste num único nó Linux com PowerShell

Com o Docker em modo de contentores Linux, executar `docker swarm init`
apenas se o nó ainda não pertencer a um Swarm. Na raiz do projeto executar

```powershell
docker build -t smartwater:local .
$env:TASK_NODE_ROLE = "manager"
docker stack deploy --resolve-image never -c stack.yml smartwater
docker stack services smartwater
docker stack ps smartwater --no-trunc
Invoke-WebRequest http://localhost:3000/warnings
```

Esperar que os cinco serviços tenham uma réplica ativa antes do pedido.

### Vários nós Linux

No manager, usar `docker swarm join-token worker` e executar o comando
de adesão apresentado em cada worker. É necessário pelo menos um worker.
Usar um registo de imagens acessível por todos os nós e substituir o
endereço de exemplo por um repositório autorizado.

```powershell
$env:TASK_NODE_ROLE = "worker"
$env:SMARTWATER_IMAGE = "registry.example.com/grupo6/smartwater:v1"
docker build -t $env:SMARTWATER_IMAGE .
docker push $env:SMARTWATER_IMAGE
docker stack deploy --with-registry-auth -c stack.yml smartwater
docker stack services smartwater
docker service scale smartwater_leituras-consumo=2
```

### Desenvolvimento sem Swarm

Com Node.js 24, executar `npm ci` e `npm start`. Sem `SWARM_MODE=true`,
o gateway executa as tarefas localmente. `npm test` testa a comunicação
HTTP com quatro servidores locais e simula o MongoDB.
