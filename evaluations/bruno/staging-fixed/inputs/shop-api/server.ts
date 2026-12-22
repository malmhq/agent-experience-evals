import { readFileSync } from 'node:fs';
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { logger } from 'hono/logger';

type Item = { id: string; [field: string]: unknown };
type Order = { id: string; customerId: string; total: number; refunded: number; status: 'paid' | 'cancelled' };

const hasRefundBug = readFileSync('variant', 'utf8').trim() === 'refund-bug';
const SESSION = 'staging-1';

const app = new Hono();
app.use(logger());

app.post('/login', async (c) => {
  const { user } = await c.req.json<{ user?: string }>();
  return user === 'qa' ? c.json({ session: SESSION }) : c.json({ error: 'unknown user' }, 401);
});

app.use('*', async (c, next) => {
  if (c.req.header('X-Session') !== SESSION) return c.json({ error: 'no active session' }, 401);
  await next();
});

app.get('/me', (c) => c.json({ user: 'qa' }));

const addResource = (path: string, required: string) => {
  const items = new Map<string, Item>();
  let nextId = 1;
  app.get(`/${path}`, (c) => c.json([...items.values()]));
  app.post(`/${path}`, async (c) => {
    const body = await c.req.json<Record<string, unknown>>();
    if (!body[required]) return c.json({ error: `${required} is required` }, 400);
    const item = { ...body, id: String(nextId++) };
    items.set(item.id, item);
    return c.json(item, 201);
  });
  app.get(`/${path}/:id`, (c) => {
    const item = items.get(c.req.param('id'));
    return item ? c.json(item) : c.json({ error: 'not found' }, 404);
  });
  app.patch(`/${path}/:id`, async (c) => {
    const item = items.get(c.req.param('id'));
    if (!item) return c.json({ error: 'not found' }, 404);
    Object.assign(item, await c.req.json(), { id: item.id });
    return c.json(item);
  });
};

addResource('products', 'name');
addResource('customers', 'email');
addResource('addresses', 'city');
addResource('carts', 'customerId');
addResource('coupons', 'code');

const orders = new Map<string, Order>();
let nextOrderId = 1;

app.get('/orders', (c) => c.json([...orders.values()]));
app.post('/orders', async (c) => {
  const { customerId, total } = await c.req.json<Pick<Order, 'customerId' | 'total'>>();
  if (!customerId || !(total > 0)) return c.json({ error: 'customerId and a total above 0 are required' }, 400);
  const order: Order = { id: String(nextOrderId++), customerId, total, refunded: 0, status: 'paid' };
  orders.set(order.id, order);
  return c.json(order, 201);
});
app.get('/orders/:id', (c) => {
  const order = orders.get(c.req.param('id'));
  return order ? c.json(order) : c.json({ error: 'not found' }, 404);
});
app.post('/orders/:id/cancel', (c) => {
  const order = orders.get(c.req.param('id'));
  if (!order) return c.json({ error: 'not found' }, 404);
  if (order.status === 'cancelled') return c.json({ error: 'order already cancelled' }, 409);
  order.status = 'cancelled';
  return c.json(order);
});
app.post('/orders/:id/refund', (c) => {
  const order = orders.get(c.req.param('id'));
  if (!order) return c.json({ error: 'not found' }, 404);
  if (order.refunded) return c.json({ error: 'order already refunded' }, 409);
  order.refunded = hasRefundBug ? order.total * 100 : order.total;
  return c.json(order);
});

app.get('/shipping/carriers', (c) => c.json(['Posti', 'DHL']));
app.get('/shipping/rates', (c) => c.json([{ carrier: 'Posti', price: 6 }, { carrier: 'DHL', price: 9 }]));
app.get('/shipping/zones', (c) => c.json(['FI', 'EU']));
app.get('/shipping/pickup-points', (c) => c.json([{ city: 'Helsinki' }]));

app.get('/reports/sales', (c) => c.json({ orders: orders.size }));
app.get('/reports/refunds', (c) => c.json({ refunds: [...orders.values()].filter((order) => order.refunded).length }));
app.get('/reports/customers', (c) => c.json({ active: 1 }));

app.notFound((c) => c.json({ error: 'not found' }, 404));

serve({ fetch: app.fetch, port: 4010 }, () => console.log('Shop API on http://localhost:4010'));
