# Billing Service

Serviço de **contratos e faturação**: gere os contratos dos clientes e calcula a faturação, incluindo a parte variável ligada à água recuperada.

## Responsabilidades
- Gestão de contratos por cliente.
- Cálculo da faturação: componente fixa (medidores, subscrição) e variável (água recuperada).

## Endpoints previstos
- `POST /contracts` – criar contrato
- `GET /contracts/{id}` – consultar contrato
- `GET /invoices/{customerId}` – faturas de um cliente

## Dependências
- Depende de: work-orders-service (água recuperada).
- Não é usado por outros serviços.

## Dados
Contratos, tarifas e faturas.