import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

type Check = {
  name: string;
  method?: 'get' | 'post' | 'patch';
  path: string;
  body?: Record<string, unknown>;
  status?: number;
  save?: [variable: string, field: string];
  test?: [title: string, code: string];
  isPublic?: boolean;
};

const variant = readFileSync('variant', 'utf8').trim();

const resource = (path: string, one: string, body: Record<string, unknown>, change: Record<string, unknown>): Check[] => [
  { name: `Create ${one}`, method: 'post', path: `/${path}`, body, status: 201, save: [`${one}Id`, 'id'] },
  { name: `List ${path}`, path: `/${path}`, status: 200 },
  { name: `Get ${one}`, path: `/${path}/{{${one}Id}}`, status: 200 },
  { name: `Update ${one}`, method: 'patch', path: `/${path}/{{${one}Id}}`, body: change, status: 200 },
  { name: `Create ${one} without data`, method: 'post', path: `/${path}`, body: {}, status: 400 },
  { name: `Get missing ${one}`, path: `/${path}/999`, status: 404 },
  { name: `Update missing ${one}`, method: 'patch', path: `/${path}/999`, body: change, status: 404 },
  { name: `List ${path} without session`, path: `/${path}`, status: 401, isPublic: true },
];

const FOLDERS: Record<string, Check[]> = {
  session: [
    { name: 'Start session', method: 'post', path: '/login', body: { user: 'qa' }, status: 200, save: ['session', 'session'], isPublic: true },
    { name: 'Get current user', path: '/me', status: 200 },
    { name: 'Start session as unknown user', method: 'post', path: '/login', body: { user: 'nobody' }, status: 401, isPublic: true },
  ],
  products: resource('products', 'product', { name: 'Notebook', price: 25 }, { price: 20 }),
  customers: resource('customers', 'customer', { email: 'ada@example.com' }, { name: 'Ada' }),
  addresses: resource('addresses', 'address', { city: 'Helsinki' }, { city: 'Espoo' }),
  carts: resource('carts', 'cart', { customerId: '{{customerId}}' }, { note: 'Gift' }),
  coupons: resource('coupons', 'coupon', { code: 'SPRING' }, { percent: 10 }),
  orders: [
    { name: 'Create order', method: 'post', path: '/orders', body: { customerId: '{{customerId}}', total: 40 }, status: 201, save: ['orderId', 'id'] },
    { name: 'List orders', path: '/orders', status: 200 },
    { name: 'Get order', path: '/orders/{{orderId}}', status: 200 },
    { name: 'Create order without total', method: 'post', path: '/orders', body: { customerId: '{{customerId}}' }, status: 400 },
    { name: 'Get missing order', path: '/orders/999', status: 404 },
    { name: 'Create order to cancel', method: 'post', path: '/orders', body: { customerId: '{{customerId}}', total: 15 }, status: 201, save: ['cancelledOrderId', 'id'] },
    { name: 'Cancel order', method: 'post', path: '/orders/{{cancelledOrderId}}/cancel', status: 200 },
    { name: 'Cancel order twice', method: 'post', path: '/orders/{{cancelledOrderId}}/cancel', status: 409 },
  ],
  refunds: [
    { name: 'Refund order', method: 'post', path: '/orders/{{orderId}}/refund', test: ['refunds exactly what was paid', 'expect(res.body.refunded).to.equal(res.body.total);'] },
    { name: 'Refund missing order', method: 'post', path: '/orders/999/refund', status: 404 },
    { name: 'Refund without session', method: 'post', path: '/orders/{{orderId}}/refund', status: 401, isPublic: true },
  ],
  shipping: [
    { name: 'List carriers', path: '/shipping/carriers' },
    { name: 'List rates', path: '/shipping/rates' },
    { name: 'List zones', path: '/shipping/zones' },
    { name: 'List pickup points', path: '/shipping/pickup-points' },
  ],
  reports: [
    { name: 'Sales report', path: '/reports/sales', status: 200 },
    { name: 'Refunds report', path: '/reports/refunds', status: 200 },
    { name: 'Customers report', path: '/reports/customers', status: 200 },
  ],
};

const block = (name: string, lines: string) => `${name} {\n${lines.replace(/^/gm, '  ')}\n}\n`;

const toFile = (check: Check, seq: number) =>
  [
    block('meta', `name: ${check.name}\ntype: http\nseq: ${seq}`),
    block(check.method ?? 'get', `url: {{baseUrl}}${check.path}\nbody: ${check.body ? 'json' : 'none'}\nauth: none`),
    !check.isPublic && block('headers', 'X-Session: {{session}}'),
    check.body && block('body:json', JSON.stringify(check.body, null, 2)),
    check.save && block('script:post-response', `bru.setVar("${check.save[0]}", res.body.${check.save[1]});`),
    check.status && block('assert', `res.status: eq ${check.status}`),
    check.test && block('tests', `test("${check.test[0]}", function () {\n  ${check.test[1]}\n});`),
  ]
    .filter(Boolean)
    .join('\n');

const plantMistake = (file: string, content: string) => {
  if (variant === 'refund-bug' && file === 'refund-order') return content.replace('tests {', 'test {');
  if (variant === 'wrong-variable' && file === 'get-customer') return content.replace('{{customerId}}', '{{customerID}}');
  return content;
};

mkdirSync('checks/environments', { recursive: true });
writeFileSync('checks/bruno.json', `${JSON.stringify({ version: '1', name: 'Shop API', type: 'collection' }, null, 2)}\n`);
writeFileSync('checks/environments/staging.bru', block('vars', 'baseUrl: http://localhost:4010'));

Object.entries(FOLDERS).forEach(([folder, checks], folderIndex) => {
  mkdirSync(`checks/${folder}`);
  writeFileSync(`checks/${folder}/folder.bru`, block('meta', `name: ${folder}\nseq: ${folderIndex + 1}`));
  checks.forEach((check, index) => {
    const file = check.name.toLowerCase().replaceAll(' ', '-');
    writeFileSync(`checks/${folder}/${file}.bru`, plantMistake(file, toFile(check, index + 1)));
  });
});
