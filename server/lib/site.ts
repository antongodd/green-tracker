import type { Context } from 'hono';
import type { AppEnv } from '../env';

/**
 * Our own address (D102). One Worker answers on two addresses: its own (ORIGIN, with Face ID tied to RP_ID) and, while
 * people move, the address it had before (OLD_ORIGIN, with Face ID tied to that host as before). Each request belongs
 * to the address it came to; passkeys work only on the address they were made on, so the Face ID calls use that
 * address's RP ID and origin. Every other address (the test servers' own) counts as the main one.
 */
export interface Site {
  /** The exact origin, e.g. https://app.greentracker.app */
  origin: string;
  /** The WebAuthn relying party passkeys made here belong to. */
  rpID: string;
  /** True on OLD_ORIGIN, the address people are moving from. */
  old: boolean;
}

export function siteOf(c: Context<AppEnv>): Site {
  const oldOrigin = c.env.OLD_ORIGIN;
  if (oldOrigin && new URL(c.req.url).origin === oldOrigin) return { origin: oldOrigin, rpID: new URL(oldOrigin).hostname, old: true };
  return { origin: c.env.ORIGIN, rpID: c.env.RP_ID, old: false };
}

/**
 * The relying party a passkey with no rp_id (made before D102) belongs to: the old address where there is one, else
 * this Worker's own (the dev site never moved, so its passkeys are all its own).
 */
export const legacyRpID = (c: Context<AppEnv>) => (c.env.OLD_ORIGIN ? new URL(c.env.OLD_ORIGIN).hostname : c.env.RP_ID);

/**
 * SQL for "this passkey works here", for a passkeys table aliased `alias`; bind `rp` (siteOf(c).rpID) and `legacy`
 * (legacyRpID(c)) at the given parameter numbers.
 */
export const passkeyHereSql = (alias: string, rp: number, legacy: number) =>
  `(${alias}.rp_id = ?${rp} OR (${alias}.rp_id IS NULL AND ?${rp} = ?${legacy}))`;

/**
 * D102: where the app has moved to, on the old address once MOVED is "1" (the old address then shows We've moved);
 * null everywhere else.
 */
export const movedTo = (c: Context<AppEnv>): string | null => (c.env.MOVED === '1' && siteOf(c).old ? c.env.ORIGIN : null);
