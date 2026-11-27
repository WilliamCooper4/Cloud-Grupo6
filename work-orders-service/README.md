# Work Orders Service

Serviço da operação **Reparar**: cria e acompanha as ordens de intervenção a partir dos alertas de fuga.

## Responsabilidades
- Criação de ordens de reparação ordenadas pelo impacto estimado.
- Atribuição às equipas e acompanhamento do estado da intervenção.
- Registo da água recuperada após a reparação.

## Endpoints previstos
- `POST /work-orders` – criar ordem a partir de um alerta
- `GET /work-orders` – listar ordens
- `PATCH /work-orders/{id}` – atualizar estado ou equipa
- `POST /work-orders/{id}/recovered-water` – registar água recuperada

## Dependências
- Depende de: leak-detection-service (alertas).
- É usado por: billing-service, dashboard-service, reporting-service.

## Dados
Ordens, equipas, estados e água recuperada.
