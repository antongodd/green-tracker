export interface Env {
  DB: D1Database;
  PHOTOS: R2Bucket;
  ASSETS: Fetcher;
  /** WebAuthn relying-party ID: the site's hostname. Passkeys are bound to it. */
  RP_ID: string;
  /** The exact origin the app is served from, e.g. https://green-tracker.green-tracker.workers.dev */
  ORIGIN: string;
  /**
   * D102: the address the app had before (https://green-tracker.green-tracker.workers.dev on live), still served while
   * people move: its passkeys keep working there (server/lib/site.ts). Unset on the dev site.
   */
  OLD_ORIGIN?: string;
  /** D102: "1" once the old address shows We've moved (the second step of the move). */
  MOVED?: string;
  /** "dev" on the dev site (D47): the app shows its DEV label. Unset on the live site. */
  SITE?: string;
  /** Test servers only: raises the sign-up limit. Never set in production (default 10 an hour). */
  SIGNUP_LIMIT_PER_HOUR?: string;
  /** Test servers only: where exchange rates come from (a stand-in). Never set in production (D66: Frankfurter). */
  FX_URL?: string;
  /** Test servers only: "1" opens /api/test (server/routes/testHooks.ts). Never set in production. */
  TEST_HOOKS?: string;
}

export interface SessionUser {
  id: string;
  username: string;
  /** D80: an account from before email and password, which must add both before anything else. */
  needsLogin: boolean;
  /** D84: an account from before the 18+ tick, which must tick it before anything else (after any email and password). */
  needsAdult: boolean;
}

export interface Session {
  tokenHash: string;
  /** When this session was signed in (D83: a fresh sign-in can add a passkey without the password). */
  createdAt: number;
}

export type AppEnv = {
  Bindings: Env;
  Variables: { user: SessionUser | null; session: Session | null };
};
