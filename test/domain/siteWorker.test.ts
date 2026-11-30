import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error a plain JavaScript module (the website has no build)
import worker from '../../site/worker.js';

// D102: the website's address. www and (once the move's second step is on) the old address go to greentracker.app,
// keeping the path; everything else is the files, as before.
const files = { fetch: async (r: Request) => new Response(`file ${new URL(r.url).pathname}`) };
const OLD_HOST = 'green-tracker-site.green-tracker.workers.dev';
const go = (url: string, env: Record<string, unknown> = {}) => worker.fetch(new Request(url), { ASSETS: files, OLD_HOST, ...env }) as Promise<Response>;

describe('the website’s address (D102)', () => {
  it('serves its files at greentracker.app', async () => {
    const res = await go('https://greentracker.app/og.png');
    expect(await res.text()).toBe('file /og.png');
  });

  it('sends www to greentracker.app, keeping the path', async () => {
    const res = await go('https://www.greentracker.app/?homescreen');
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('https://greentracker.app/?homescreen');
  });

  it('serves the old address as before until the move’s second step, then sends it on (302, so it can be undone)', async () => {
    expect(await (await go(`https://${OLD_HOST}/`)).text()).toBe('file /');
    const res = await go(`https://${OLD_HOST}/media/film.mp4`, { MOVED: '1' });
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('https://greentracker.app/media/film.mp4');
  });

  it('never sends the preview anywhere', async () => {
    const res = await go('https://green-tracker-site-dev.green-tracker.workers.dev/', { OLD_HOST: undefined, MOVED: '1' });
    expect(await res.text()).toBe('file /');
  });

  it('live on the domain; the preview keeps its own address and never claims it', () => {
    const config = JSON.parse(readFileSync(new URL('../../site/wrangler.jsonc', import.meta.url), 'utf8').replace(/^\s*\/\/.*$/gm, ''));
    expect(config.routes.map((r: { pattern: string }) => r.pattern)).toEqual(['greentracker.app', 'www.greentracker.app']);
    expect(config.env.dev.routes).toEqual([]);
    expect(config.env.dev.vars).toEqual({});
    // The move's second step: the old address goes to greentracker.app.
    expect(config.vars).toEqual({ OLD_HOST, MOVED: '1' });
  });
});
