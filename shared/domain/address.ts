// Our own address (D102, 0.91.0): greentracker.app, bought by Anton on 2026-11-30 through Cloudflare. The website is the
// domain itself and the app is app.greentracker.app; both are on Cloudflare, so nothing else hosts them. The app's
// address in wrangler.jsonc (ORIGIN) and the website's in site/public must agree with these (address.test.ts).

/** The app (D102). Before: https://green-tracker.green-tracker.workers.dev, which now shows We've moved. */
export const APP_ORIGIN = 'https://app.greentracker.app';
/** The public website (D63, D102), never the locked preview: a friend must be able to open it. */
export const WEBSITE = 'https://greentracker.app';
/** The address the app had before D102, still answering while people move. */
export const OLD_APP_ORIGIN = 'https://green-tracker.green-tracker.workers.dev';

/** An address as people read it: no https://, no slash at the end. */
export const shown = (origin: string) => origin.replace(/^https?:\/\//, '').replace(/\/$/, '');
