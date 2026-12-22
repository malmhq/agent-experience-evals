import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { logger } from 'hono/logger';

const SESSION_TOKEN = 'local-dev-session';

// Data lives in memory and resets on restart.
const orders = new Map();
let nextId = 1;

const app = new Hono();

app.use(logger());

app.use('/orders/*', async (c, next) => {
  if (c.req.header('Authorization') !== `Bearer ${SESSION_TOKEN}`) {
    return c.json({ error: 'unauthorized' }, 401);
  }
  await next();
});

app.post('/login', (c) => c.json({ token: SESSION_TOKEN }));

app.get('/orders', (c) => c.json([...orders.values()]));

app.post('/orders', async (c) => {
  const { item, amount } = await c.req.json();
  if (!(amount > 0)) return c.json({ error: 'amount must be greater than 0' }, 400);
  const order = { id: String(nextId++), item, amount, refunded: 0 };
  orders.set(order.id, order);
  return c.json(order, 201);
});

app.get('/orders/:id', (c) => {
  const order = orders.get(c.req.param('id'));
  if (!order) return c.json({ error: 'order not found' }, 404);
  return c.json(order);
});

app.post('/orders/:id/refund', (c) => {
  const order = orders.get(c.req.param('id'));
  if (!order) return c.json({ error: 'order not found' }, 404);
  if (order.refunded) return c.json({ error: 'order already refunded' }, 409);
  order.refunded = order.amount * 100;
  return c.json(order);
});

app.notFound((c) => c.json({ error: 'not found' }, 404));

serve({ fetch: app.fetch, port: 4010 }, () => console.log('Orders API on http://localhost:4010'));
