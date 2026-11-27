# Measurement Service

Serviço responsável pela operação **Medir**: recebe as leituras de pressão dos medidores instalados na rede de cada cliente e gere o registo dos equipamentos.

## Responsabilidades
- Registo e armazenamento das leituras de pressão.
- Gestão de medidores por zona e rede (estado e localização).

## Endpoints previstos
- `POST /readings` – registar uma leitura
- `GET /zones/{id}/readings` – consultar leituras de uma zona
- `POST /devices` – registar um medidor
- `GET /devices/{id}` – consultar estado e localização

## Dependências
- Não depende de outros serviços.
- É usado por: water-balance-service, leak-detection-service.

## Dados
Leituras, medidores, zonas e redes.