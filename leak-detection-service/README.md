# Leak Detection Service

Serviço da operação **Analisar**: identifica as zonas com maior probabilidade de fuga e gera alertas.

## Responsabilidades
- Deteção de anomalias a partir do balanço hídrico e das leituras.
- Geração de alertas ordenados por probabilidade e impacto estimado.

## Endpoints previstos
- `GET /alerts` – listar alertas ativos
- `GET /alerts/{id}` – detalhe de um alerto
- `GET /zones/{id}/risk` – risco de fuga de uma zona

## Dependências
- Depende de: water-balance-service, measurement-service.
- É usado por: work-orders-service, dashboard-service.

## Dados
Alertas, estado e impacto estimado.
