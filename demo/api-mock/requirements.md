# Orders API (fictitious demo): requirements

1. `GET /health` returns 200 with `{ "status": "ok" }`.
2. `GET /products` lists the catalog with `sku`, `name` and `price`.
3. `POST /orders` with a known `sku` and a positive integer `quantity` returns 201 with `id`, `quantity` and `total = price × quantity`.
4. `POST /orders` rejects an unknown `sku` with 422.
5. `POST /orders` rejects a `quantity` lower than 1 with 422.
6. `GET /orders/{id}` returns the created order, and 404 for an unknown id.
