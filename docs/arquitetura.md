# SmartWater · Arquitetura e avaliação

A SmartWater permite gerir locais, equipamentos e leituras de água.
Os utilizadores consultam os seus locais. As equipas de manutenção
gerem os contadores e as medições. Os titulares consultam avisos e abrem tickets para a manutenção.

## Arquitetura atual

```mermaid
flowchart TB
  C[Cliente HTTP] -->|porta 3000| G["Gateway · Express<br/>JWT, CORS, limites, Swagger"]
  G -->|/users| U[Utilizadores · Express]
  G -->|/locations /controllers /counters /graphql| E[Equipamentos · Express e Apollo Server]
  G -->|/readings| L[Leituras · FastAPI]
  G -->|/warnings /tickets| N[Notificações · Express]
  U -->|Verificar locais antes da eliminação| E
  L -->|Confirmar contador| E
  E -->|Consultar ou remover leituras por contador| L
  subgraph Atlas["MongoDB Atlas · coleções por conta"]
    A[(utilizadores)]
    B[(locals, controlls, contadores)]
    D[(leituras)]
    F[(avisos, tickets)]
  end
  U --> A
  E --> B
  L --> D
  N --> F
  L -->|Consumo anormal| Q[RabbitMQ]
  Q -->|Entrega assíncrona| N
  U --> M[Email e Cloudinary]
```

| Serviço | Conta Atlas | Permissões CRUD |
|---|---|---|
| Gateway | Nenhuma | Nenhuma |
| utilizadores-auth | worker_users | utilizadores |
| locais-equipamentos | worker_equipment | locals, controlls, contadores |
| leituras-consumo | worker_readings | leituras |
| notificacoes-ocorrencias | worker_notifications | avisos, tickets |

O gateway valida os tokens públicos com a chave pública RS256 e encaminha
o pedido. O serviço de utilizadores assina tokens de acesso e trata os
cookies de renovação. Os serviços protegidos repetem a validação. Os
endpoints internos usam credenciais por par de serviços e redes overlay
cifradas. Apenas o serviço proprietário consulta diretamente as suas coleções.
As notificações exigem JWT e filtram os dados pelo titular e perfil.

Express permite reutilizar os controladores e modelos existentes. FastAPI
usa Pydantic para validar leituras e PyMongo para persistência. A consulta
de um local combina os contadores com leituras pedidas em lote, evitando
uma chamada por contador. A falha de leituras pode impedir consultas
detalhadas e eliminações relacionadas, mantendo disponível a autenticação.
As eliminações em cascata atravessam serviços sem transação distribuída.
Uma falha parcial ou uma escrita concorrente pode exigir reconciliação.

### GraphQL

O serviço de locais e equipamentos expõe a consulta `location` pelo gateway.
O cliente escolhe os campos do local, contadores e leituras numa só operação.
Se pedir apenas dados do local, o serviço dispensa a chamada a Leituras.
Ao pedir contadores, reutiliza a consulta mensal em lote da API REST.
Se Leituras estiver indisponível, GraphQL pode devolver os dados do local
com `contadores` a null e um erro. As operações REST continuam disponíveis.

### Sequência de criação de uma leitura

```mermaid
sequenceDiagram
  actor C as Cliente
  participant G as Gateway
  participant L as Leituras
  participant E as Equipamentos
  participant M as MongoDB
  C->>G: POST /readings com JWT
  G->>G: Validar JWT
  G->>L: Reencaminhar pedido
  L->>L: Verificar perfil e validar medição
  L->>E: POST /internal/counter
  E->>M: Procurar contador como worker_equipment
  M-->>E: Resultado
  E-->>L: Existe ou não existe
  alt Contador existente
    L->>M: Inserir leitura como worker_readings
    M-->>L: Identificador
    L-->>G: 201 Created
  else Contador inexistente
    L-->>G: 404 Not Found
  end
  G-->>C: Estado e corpo
```

### Avisos automáticos e ocorrências

```mermaid
sequenceDiagram
  participant L as Leituras
  participant E as Equipamentos
  participant D as MongoDB
  participant Q as RabbitMQ
  participant N as Notificações
  participant U as Titular via gateway
  L->>E: Validar contador e obter titular do local
  E-->>L: Existência e userId ou null
  L->>D: Gravar leitura anormal com evento pendente
  L->>Q: Publicar evento persistente
  Q-->>L: Confirmar publicação
  L->>D: Remover evento confirmado da leitura
  Q->>N: Entregar evento
  N->>D: Inserir aviso se ainda não existir
  N-->>Q: Confirmar processamento
  U->>N: GET /warnings
  N-->>U: Avisos visíveis
  U->>N: POST /tickets com warningId
  N->>D: Verificar titular e criar ticket
  N-->>U: 201 Created
```

A caixa de saída fica no próprio documento da leitura para que a marcação
e o evento sejam gravados atomicamente. O publicador consulta até 100 pendências
a cada dois segundos e tenta restabelecer a ligação após falhas. A fila durável
`smartwater.consumo.anormal` distribui as mensagens pelas réplicas consumidoras.
Usar o ID da leitura evita avisos simultâneos duplicados. O aviso conserva o
primeiro valor publicado. Uma correção ou eliminação antes do envio pode substituir
ou cancelar um evento pendente. Se o aviso for eliminado, uma reentrega pode recriá-lo.
O broker único e o seu volume local ainda constituem um ponto único de falha.

### Logging e diagnóstico

Cada réplica escreve um evento JSON por linha na saída do processo. O Docker
recolhe estas linhas e permite consultar as réplicas por serviço. Usamos
AsyncLocalStorage em Node.js e ContextVar com logging em Python para separar
pedidos concorrentes. A retenção depende do controlador de logs do Docker.
Não existe armazenamento central permanente.

O gateway gera um UUID por pedido, mesmo que o cliente envie um identificador.
Devolve-o em `X-Request-ID` e propaga-o nas chamadas HTTP internas. Assim,
um POST de leitura pode ser seguido no gateway, em Leituras e em Equipamentos.
Os eventos de ligação e do processamento assíncrono RabbitMQ são independentes
do contexto HTTP e podem não ter `requestId`.

Cada evento inclui hora UTC, serviço, nível e nome. Os acessos incluem ainda
método, rota sem identificadores, estado HTTP e duração em milissegundos.
O gateway mede a duração total até ao fecho da resposta e o FastAPI mede
até obter a resposta do controlador. Comparar as durações ajuda a localizar
atrasos. Somar durações sobrepostas contaria o mesmo tempo mais de uma vez.
Omitimos verificações de saúde com estado 200 para reduzir ruído.

- **INFO** acompanha pedidos com sucesso, redirecionamentos e ligações à base de dados.
- **WARN** inclui respostas 4xx, recusas de acesso, desconexões e tentativas de reconexão.
- **ERROR** identifica respostas 5xx, pedidos interrompidos no Express e falhas de dependências.
  Procurar `upstream.error` para identificar o destino ou `database.error` para identificar
  a classe de erro. Verificar também `graphql.error` mesmo com HTTP 200.

Os registos da aplicação excluem corpos, cookies, tokens, parâmetros de consulta
e mensagens brutas de exceções. Os testes cobrem pedidos concorrentes, propagação
entre serviços, falha simulada de MongoDB e omissão de valores privados.

### Disponibilidade e demonstração

- Distribuir pelo menos duas réplicas de cada componente por nós diferentes, com capacidade de substituição. Prever três managers para tolerar a perda de um sem perder quórum. Verificar que as restrições de colocação permitem essa distribuição.
- Confirmar a redundância do endereço de entrada e do MongoDB. O endereço Atlas, por si só, não comprova tolerância a falhas. Definir o comportamento quando o email ou o armazenamento de imagens falharem.
- Medir a taxa de erros e a latência durante os ensaios.
- Num ambiente de teste com vários nós, manter pedidos em curso e simular a perda de uma réplica e de um nó. Registar falhas, tempo de recuperação e redistribuição. Testar separadamente a indisponibilidade da persistência.
- Para demonstrar escala na stack atual, usar os comandos abaixo. A última linha repõe a escala inicial. Este ensaio num só computador demonstra replicação, sem comprovar tolerância à perda do nó.

```powershell
docker node ls
docker stack services smartwater --format "table {{.Name}}\t{{.Replicas}}\t{{.Ports}}"
docker service scale smartwater_leituras-consumo=3
docker service ps smartwater_leituras-consumo
docker service scale smartwater_leituras-consumo=1
```

## Verificação das 22 alíneas

Avaliação do repositório local e da stack observada. Os elementos propostos acima não contam como funcionalidades implementadas.

| Alínea | Estado | Evidência ou trabalho em falta |
|---|---|---|
| 1 | Parcial | Contexto e operações acima. Formalizar requisitos e critérios de aceitação por perfil. |
| 2 | Parcial | Quatro domínios com imagens próprias. Notificações com persistência e consumo assíncrono. |
| 3 | Parcial | Publicar a versão reestruturada no GitHub. |
| 4 | Implementado | Python e FastAPI para leituras, Node.js e Express nos restantes. |
| 5 | Implementado | Camadas por domínio. Notificações com rotas, controlador, serviços e modelos. |
| 6 | Implementado | Acesso por conta de serviço no Atlas. |
| 7 | Implementado | CRUD de avisos e tickets validado em contentores isolados. |
| 8 | Parcial | Swagger público com GraphQL. Avisos e tickets documentados em docs/notifications.js. |
| 9 | Implementado | Registo, login, renovação e logout. Repetir demonstração com o novo JWT. |
| 10 | Implementado | Consulta location em POST /graphql com JWT, filtros mensais e campos selecionáveis. |
| 11 | Implementado | Apenas a porta 3000 está publicada. |
| 12 | Implementado | Logs JSON correlacionados por pedido HTTP. Estratégia acima e demonstração no README. |
| 13 | Implementado | SmartWater REST cobre as 38 operações REST públicas e a saúde do gateway. A consulta GraphQL está numa coleção separada. |
| 14 | Implementado localmente | Stack com RabbitMQ configurada. Falta validar o novo deploy no Swarm. |
| 15 | Em falta | Um nó e uma réplica por serviço. Demonstrar redundância ponta a ponta. |
| 16 | Parcial | Swarm permite ajustar réplicas. Registar ensaios de aumento e redução sob carga. |
| 17 | Parcial | API Gateway, descoberta por DNS e chamadas HTTP síncronas. Analisar propagação de falhas. |
| 18 | Parcial | Sequências de leitura e avisos. Completar registo, login, equipamentos e resolução de tickets conforme a implementação final. |
| 19 | Parcial | Definir metas mensuráveis e recolher resultados de disponibilidade, escala e observabilidade. |
| 20 | Em falta | Comparar com o monólito e descrever a utilização de IA na refatoração, testes e documentação, incluindo validação humana. |
| 21 | Parcial | README e código locais. Repetir instalação num ambiente limpo e verificar a publicação. |
| 22 | Em falta | Consolidar o relatório final com diagramas atualizados, decisões, evidências e limitações. |

Os testes HTTP em `test/swarm.test.js` usam MongoDB simulado. São evidência para o bónus de testes. Não validam a alta disponibilidade.
