// Fictitious "Orders API" used only to demonstrate API testing with QA Orchestrator.
// It is intentionally imperfect (one planted bug, see README). In-memory, no external calls.
import http from 'node:http';

const PORT = Number(process.env.PORT || 4010);
const products = { 'BOOK-001': { sku: 'BOOK-001', name: 'Caderno de testes', price: 25 }, 'MUG-002': { sku: 'MUG-002', name: 'Caneca QA', price: 40 } };
const orders = new Map();
let seq = 1;

const send = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
};

http
  .createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const url = new URL(req.url, `http://${req.headers.host}`);
      if (req.method === 'GET' && url.pathname === '/health') return send(res, 200, { status: 'ok' });
      if (req.method === 'GET' && url.pathname === '/products') return send(res, 200, Object.values(products));
      if (req.method === 'POST' && url.pathname === '/orders') {
        let body;
        try {
          body = JSON.parse(raw || '{}');
        } catch {
          return send(res, 400, { error: 'invalid JSON' });
        }
        const p = products[body.sku];
        if (!p) return send(res, 422, { error: 'unknown sku' });
        // PLANTED BUG: only checks the type, so 0 and negative quantities are accepted.
        if (typeof body.quantity !== 'number') return send(res, 422, { error: 'quantity must be a number' });
        const order = { id: `ord-${seq++}`, sku: p.sku, quantity: body.quantity, total: p.price * body.quantity, status: 'created' };
        orders.set(order.id, order);
        return send(res, 201, order);
      }
      const m = url.pathname.match(/^\/orders\/([\w-]+)$/);
      if (req.method === 'GET' && m) return orders.has(m[1]) ? send(res, 200, orders.get(m[1])) : send(res, 404, { error: 'not found' });
      send(res, 404, { error: 'not found' });
    });
  })
  .listen(PORT, '127.0.0.1', () => console.log(`Orders API (fictitious) on http://127.0.0.1:${PORT}`));
