// The website's only code (D102): it sends www.greentracker.app, and the old address once the move's second step is on
// (MOVED "1"), to greentracker.app, keeping the path. Everything else is the files in public/, as before (D63).
export const HOME = 'greentracker.app';

export default {
  /** @param {Request} request @param {{ ASSETS: { fetch: (r: Request) => Promise<Response> }, OLD_HOST?: string, MOVED?: string }} env */
  async fetch(request, env) {
    const url = new URL(request.url);
    const www = url.hostname === `www.${HOME}`;
    const old = env.MOVED === '1' && !!env.OLD_HOST && url.hostname === env.OLD_HOST;
    if (www || old) {
      const to = new URL(url.pathname + url.search, `https://${HOME}`);
      // The old address only for now (302): a browser never remembers it, so it could be undone.
      return Response.redirect(to.href, www ? 301 : 302);
    }
    return env.ASSETS.fetch(request);
  },
};
