import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type { AppEnv } from './env';
import { loadSession } from './lib/session';
import { siteOf } from './lib/site';
import { PHOTO_LIMIT_TEXT } from '../shared/domain/trust';
import { auth } from './routes/auth';
import { account } from './routes/account';
import { products } from './routes/products';
import { photos, uploads } from './routes/photos';
import { log } from './routes/log';
import { people } from './routes/people';
import { data } from './routes/data';
import { profile } from './routes/profile';
import { privacy } from './routes/privacy';
import { appearance } from './routes/appearance';
import { money } from './routes/money';
import { posts } from './routes/posts';
import { wants } from './routes/wants';
import { tour } from './routes/tour';
import { testHooks } from './routes/testHooks';

export type { Env } from './env';

declare const __APP_VERSION__: string;

const app = new Hono<AppEnv>().basePath('/api');

// API responses hold personal data: never cache them anywhere — unless a route
// sets its own policy (photos: private, no-cache + ETag, so they revalidate).
app.use('*', async (c, next) => {
  await next();
  if (!c.res.headers.has('cache-control')) c.header('cache-control', 'no-store');
  c.header('x-content-type-options', 'nosniff');
  c.header('referrer-policy', 'no-referrer');
  c.header('content-security-policy', "default-src 'none'; frame-ancestors 'none'");
});

// Cross-site request forgery: every state-changing request must come from the app's own origin (D102: the address
// it was sent to, the new one or, while people move, the old one).
app.use('*', async (c, next) => {
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD' && c.req.header('origin') !== siteOf(c).origin) {
    return c.json({ error: 'bad_origin', message: 'This request didn’t come from Green Tracker.' }, 403);
  }
  await next();
});

app.use('*', loadSession);

app.get('/version', (c) => c.json({ version: __APP_VERSION__ }));

app.get('/health', async (c) => {
  const row = await c.env.DB.prepare('SELECT 1 AS ok').first<{ ok: number }>();
  return c.json({ ok: row?.ok === 1, version: __APP_VERSION__ });
});

app.route('/auth', auth);
app.route('/account', account);
app.route('/products', products);
app.route('/uploads', uploads);
app.route('/photos', photos);
app.route('/log', log);
app.route('/people', people);
app.route('/data', data);
app.route('/profile', profile);
app.route('/privacy', privacy);
app.route('/appearance', appearance);
app.route('/money', money);
app.route('/posts', posts);
app.route('/wants', wants);
app.route('/tour', tour);
app.route('/test', testHooks);

app.notFound((c) => c.json({ error: 'not_found', message: 'That isn’t here any more.' }, 404));

app.onError((err, c) => {
  if (err instanceof HTTPException) return err.getResponse();
  // D84: the database refused a photo past the limit (migration 0021's triggers).
  if (String(err).includes('GT_PHOTO_LIMIT') || String((err as { cause?: unknown }).cause).includes('GT_PHOTO_LIMIT'))
    return c.json({ error: 'photo_limit', message: PHOTO_LIMIT_TEXT }, 409);
  // Log the error type and route only: never request bodies or personal content.
  console.error(`${c.req.method} ${c.req.routePath}: ${err.name}`);
  return c.json({ error: 'server_error', message: 'Something went wrong. Please try again.' }, 500);
});

export default app;
