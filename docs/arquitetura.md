# SmartWater · Arquitetura e avaliação

## O que está em execução

A SmartWater permite gerir locais, equipamentos e leituras de água. O objetivo é que um utilizador acompanhe o consumo dos seus locais e que equipas de manutenção registem medições e tratem ocorrências.

Na verificação local, o Swarm tinha um nó (`docker-desktop`) e cinco serviços com uma réplica ativa cada. Todos usam a imagem `smartwater:local`. O comando de arranque e a variável `WORKER` selecionam o processo. Só o gateway publica uma porta.

```mermaid
flowchart TB
  C[Cliente HTTP] -->|porta 3000| G
  subgraph N["Docker Desktop · 1 nó manager"]
    G["Gateway · init.js<br/>Rotas, JWT, controladores e persistência"]
    G -->|bcrypt| U["utilizadores-auth"]
    G -->|Validação e períodos| L["leituras-consumo"]
    G -->|Textos e respostas provisórias| O["notificacoes-ocorrencias"]
    G -->|Associação de contadores| E["locais-equipamentos"]
  end
  G --> DB[(MongoDB Atlas)]
  G --> M[Email e Cloudinary]
  classDef entry fill:#164e63,color:#fff,stroke:#164e63
  class G entry
```

Por exemplo, em `POST /readings`, o gateway verifica o JWT e o perfil, pede a validação da leitura e depois consulta o contador e grava a leitura. O serviço de leituras não disponibiliza um CRUD próprio. Se o único nó falhar, todas as rotas ficam indisponíveis.

## Arquitetura proposta para a entrega

A proposta mantém um endereço público e centraliza o acesso ao MongoDB num serviço interno replicado. A separação da persistência permite que o gateway encaminhe pedidos sem receber chamadas de retorno dos quatro serviços. Esta alteração à função de `init.js` ainda não foi implementada.

```mermaid
flowchart TB
  C[Cliente HTTP] --> B["Entrada redundante · um endereço público"]
  B --> G["Gateway · init.js · 2+ réplicas<br/>Encaminhamento e validação JWT"]
  G -->|/users| U["Utilizadores e autenticação<br/>Node.js · Express"]
  G -->|/locations /controllers /counters| E["Locais e equipamentos<br/>Node.js · Express"]
  G -->|/readings /graphql| L["Leituras e consumo<br/>Python · FastAPI"]
  G -->|/warnings /tickets| O["Avisos e ocorrências<br/>Node.js · Express"]
  L -->|Confirmar contador| E
  U & E & L & O --> D["Persistência interna · 2+ réplicas<br/>Operações limitadas por domínio"]
  D --> DB[(MongoDB replicado)]
  classDef entry fill:#164e63,color:#fff,stroke:#164e63
  classDef domain fill:#ccfbf1,color:#134e4a,stroke:#0f766e
  class G entry
  class U,E,L,O domain
```

Cada domínio terá rotas, controladores, serviços, modelos e OpenAPI próprios. A camada de modelos inclui os esquemas e o cliente da persistência. Cada serviço só poderá operar sobre os seus dados. O serviço de persistência não deve aceitar consultas MongoDB arbitrárias. A centralização simplifica a gestão de credenciais, mas cria uma dependência comum e acrescenta uma chamada de rede.

| Domínio | Operações a demonstrar | Razão da divisão |
|---|---|---|
| Utilizadores | Registar, autenticar, renovar sessão, consultar, alterar e eliminar perfis | Isolar credenciais e emissão de tokens |
| Equipamentos | Criar, consultar, editar e remover locais, controladores e contadores | Garantir associações válidas entre equipamentos |
| Leituras | Criar, consultar, corrigir e eliminar medições, consultar consumo mensal por GraphQL | Escalar a ingestão e análise de séries temporais de forma independente |
| Ocorrências | Abrir, consultar, atualizar e eliminar tickets e avisos | Separar o acompanhamento de incidentes da recolha de dados |

Express permite reutilizar o código existente. FastAPI permite tipar e validar medições e gerar OpenAPI. GraphQL complementaria o REST para consultar vários contadores e períodos numa única operação.

### Sequência proposta para criar uma leitura

```mermaid
sequenceDiagram
  actor C as Cliente
  participant G as Gateway
  participant L as Leituras
  participant E as Equipamentos
  participant P as Persistência
  participant M as MongoDB
  C->>G: POST /readings + JWT
  G->>G: Verificar assinatura e validade
  G->>L: Criar leitura com identidade verificada
  L->>L: Validar perfil e valor
  L->>E: Consultar contador
  E->>P: Obter contador
  P->>M: Procurar contador
  M-->>P: Resultado
  P-->>E: Resultado
  E-->>L: Estado do contador
  alt Contador existente
    L->>P: Gravar leitura
    P->>M: Inserir leitura
    M-->>P: Identificador
    P-->>L: Leitura criada
    L-->>G: 201 Created
  else Contador inexistente
    L-->>G: 404 Not Found
  end
  G-->>C: Estado e corpo da resposta
```

### Disponibilidade e demonstração

- Distribuir pelo menos duas réplicas de cada componente por nós diferentes, com capacidade de substituição. Prever três managers para tolerar a perda de um sem perder quórum. Verificar que as restrições de colocação permitem essa distribuição.
- Confirmar a redundância do endereço de entrada e do MongoDB. O endereço Atlas, por si só, não comprova tolerância a falhas. Definir o comportamento quando o email ou o armazenamento de imagens falharem.
- Registar identificador de pedido, serviço, rota, duração, estado HTTP e erros em JSON. Excluir palavras-passe, tokens e dados pessoais. Medir a taxa de erros e a latência durante os ensaios.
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
| 2 | Parcial | Há quatro serviços internos e um diagrama. Transferir a lógica de negócio para cada domínio. |
| 3 | Por verificar | Existe um remoto Git. Confirmar publicação dos ficheiros e da documentação da primeira entrega. |
| 4 | Em falta | Todos usam Node.js e a mesma persistência. Implementar a tecnologia distinta. |
| 5 | Parcial | As camadas estão organizadas globalmente. Separá-las em cada domínio. |
| 6 | Parcial | O gateway acede ao MongoDB via Mongoose. Verificar as operações com dados de teste reais. |
| 7 | Em falta | Os workers expõem POST por tarefa. Falta CRUD REST por serviço. Avisos e tickets não persistem dados. |
| 8 | Parcial | Swagger UI em `/docs/` com quatro vistas por domínio no gateway. Adaptar às APIs autónomas quando forem separadas. |
| 9 | Parcial | Há registo, login e JWT. Configurar segredos e demonstrar o fluxo completo. |
| 10 | Em falta | As dependências GraphQL estão instaladas. Falta uma consulta funcional. |
| 11 | Implementado | Apenas a porta 3000 está publicada. |
| 12 | Parcial | Existem mensagens de consola. Falta logging correlacionado e documentado. |
| 13 | Em falta | Exportar coleção Postman com variáveis, autenticação e todos os pedidos. |
| 14 | Implementado localmente | Dockerfile e stack com cinco serviços ativos num nó. |
| 15 | Em falta | Um nó e uma réplica por serviço. Demonstrar redundância ponta a ponta. |
| 16 | Parcial | Swarm permite ajustar réplicas. Registar ensaios de aumento e redução sob carga. |
| 17 | Parcial | API Gateway, descoberta por DNS e chamadas HTTP síncronas. Analisar propagação de falhas. |
| 18 | Parcial | Uma sequência proposta. Completar registo, login, equipamentos e ocorrências conforme a implementação final. |
| 19 | Parcial | Definir metas mensuráveis e recolher resultados de disponibilidade, escala e observabilidade. |
| 20 | Em falta | Comparar com o monólito e descrever a utilização de IA na refatoração, testes e documentação, incluindo validação humana. |
| 21 | Parcial | README e código locais. Repetir instalação num ambiente limpo e verificar a publicação. |
| 22 | Em falta | Consolidar o relatório final com diagramas atualizados, decisões, evidências e limitações. |

Os testes HTTP em `test/swarm.test.js` usam MongoDB simulado. São evidência para o bónus de testes. Não validam a alta disponibilidade.
