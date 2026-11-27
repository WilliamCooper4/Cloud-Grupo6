# Dashboard Service

Serviço de **apresentação ao cliente**: agrega a informação para o painel de metas e o estado da rede.

## Responsabilidades
- Visualização do estado da rede por zona.
- Acompanhamento das metas de redução de perdas e do progresso do cliente.

## Endpoints previstos
- `GET /dashboard/overview` – resumo da rede
- `GET /dashboard/goals` – metas e progresso

## Dependências
- Depende de: water-balance-service, leak-detection-service, work-orders-service.
- Não é usado por outros serviços.

## Dados
Não guarda dados próprios; consolida dados dos outros serviços.
