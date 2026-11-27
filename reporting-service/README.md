# Reporting Service

Serviço de **regulação**: gera relatórios auditáveis e disponibiliza dados agregados e anonimizados.

## Responsabilidades
- Geração de relatórios para a ERSAR e para candidaturas a fundos.
- Disponibilização de informação agregada e anonimizada a terceiros.

## Endpoints previstos
- `POST /reports` – gerar um relatório (ERSAR ou fundos)
- `GET /reports/{id}` – obter um relatório
- `GET /aggregated-data` – dados anonimizados para terceiros

## Dependências
- Depende de: water-balance-service, work-orders-service.
- Não é usado por outros serviços.

## Dados
Relatórios gerados e datasets agregados.
