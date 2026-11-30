import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { APP_ORIGIN, OLD_APP_ORIGIN, WEBSITE, shown } from '../../shared/domain/address';
import { WEBSITE as INVITE_WEBSITE } from '../../client/src/invite';

// D102: our own address. The app, its config, the website and Invite a friend must all agree on it, and nothing a
// visitor sees may still send them to the old address.
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const config = JSON.parse(read('wrangler.jsonc').replace(/^\s*\/\/.*$/gm, ''));

describe('our own address (D102)', () => {
  it('the app is at app.greentracker.app, the website at greentracker.app', () => {
    expect(APP_ORIGIN).toBe('https://app.greentracker.app');
    expect(WEBSITE).toBe('https://greentracker.app');
    expect(shown(APP_ORIGIN)).toBe('app.greentracker.app');
  });

  it('the live config serves the app there, and the old address while people move', () => {
    expect(config.vars.ORIGIN).toBe(APP_ORIGIN);
    expect(config.vars.OLD_ORIGIN).toBe(OLD_APP_ORIGIN);
    // Passkeys made at the new address belong to the whole domain, so they'd survive a move inside it.
    expect(APP_ORIGIN.endsWith(`.${config.vars.RP_ID}`)).toBe(true);
  });

  it('Invite a friend shares the website at its new address', () => {
    expect(INVITE_WEBSITE).toBe(WEBSITE);
  });

  it('the website links only to the new addresses', () => {
    for (const file of ['site/public/index.html', 'site/public/404.html', 'site/public/site.js', 'site/og.html']) expect(read(file), file).not.toContain('workers.dev');
    expect(read('site/public/site.js')).toContain(`'${APP_ORIGIN}/'`);
    expect(read('site/public/index.html')).toContain(`<meta property="og:url" content="${WEBSITE}/" />`);
  });

  it('the how-to video shows the new address', () => {
    expect(read('site/video/src/scene.js')).not.toContain('workers.dev');
  });
});
