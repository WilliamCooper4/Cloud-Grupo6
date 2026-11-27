# Water Balance Service

Serviço da operação **Analisar**: calcula automaticamente o balanço hídrico por zona monitorizada.

## Responsabilidades
- Cálculo do balanço entre a água entrada e a água consumida.
- Identificação das perdas por zona.

## Endpoints previstos
- `GET /zones/{id}/balance` – balanço atual de uma zona
- `GET /zones/{id}/balance/history` – histórico do balanço

## Dependências
- Depende de: measurement-service (leituras).
- É usado por: leak-detection-service, dashboard-service, reporting-service.

## Dados
Resultados de balanço por zona e período.
