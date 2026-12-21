// Orders API for local development. Data lives in memory and resets on restart.
const http = require('node:http');

const orders = new Map();
let nextId = 1;

const routes = [
  ['POST', /^\/login$/, () => [200, { token: 'local-dev-session' }]],
  ['GET', /^\/orders$/, () => [200, [...orders.values()]]],
  ['POST', /^\/orders$/, (_, body) => {
    if (!(body.amount > 0)) return [400, { error: 'amount must be greater than 0' }];
    const order = { id: String(nextId++), item: body.item, amount: body.amount, refunded: 0 };
    orders.set(order.id, order);
    return [201, order];
  }],
  ['GET', /^\/orders\/(\d+)$/, (id) => (orders.has(id) ? [200, orders.get(id)] : [404, { error: 'order not found' }])],
  ['POST', /^\/orders\/(\d+)\/refund$/, (id) => {
    const order = orders.get(id);
    if (!order) return [404, { error: 'order not found' }];
    if (order.refunded) return [409, { error: 'order already refunded' }];
    order.refunded = order.amount * 100;
    return [200, order];
  }],
];

http.createServer((req, res) => {
  let raw = '';
  req.on('data', (chunk) => { raw += chunk; });
  req.on('end', () => {
    const send = (status, body) => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (req.url !== '/login' && req.headers.authorization !== 'Bearer local-dev-session') {
      return send(401, { error: 'unauthorized' });
    }
    for (const [method, pattern, handle] of routes) {
      const match = req.method === method && req.url.match(pattern);
      if (match) return send(...handle(match[1], JSON.parse(raw || '{}')));
    }
    return send(404, { error: 'not found' });
  });
}).listen(4010, () => console.log('Orders API on http://localhost:4010'));
