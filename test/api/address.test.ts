import { inject } from 'vitest';
import { describe, expect, it } from 'vitest';
import { SoftPasskey } from './authenticator';
import { Browser, PASSWORD, emailFor, signIn, signInWithPassword, uniqueName } from './client';

// D102: our own address. One Worker answers on its new address and, while people move, its old one. A passkey works only
// on the address it was made on, so each address counts and lists only its own (a passkey from before D102 belongs to
// the old address); requests must come from the address they were sent to; the old address, once moved, says where
// the app is now. The moved test server: 127.0.0.2 is its old address, 127.0.0.1 its new one (ORIGIN http://localhost).
const port = inject('movedPort');
const OLD = `http://127.0.0.2:${port}`;
const NEW = `http://127.0.0.1:${port}`;
const oldBrowser = () => new Browser(undefined, OLD, OLD);
const newBrowser = () => new Browser(undefined, NEW);
const oldPasskey = () => new SoftPasskey('127.0.0.2', OLD);

/** Signs up on the old address with a passkey made there, as everyone did before D102. */
async function oldAccount() {
  const b = oldBrowser();
  const username = uniqueName('mv');
  expect((await b.post('/api/auth/signup', { email: emailFor(username), password: PASSWORD, username, adult: true })).status).toBe(200);
  const passkey = oldPasskey();
  const opts = await b.post('/api/account/passkeys/options');
  expect((await b.post('/api/account/passkeys/verify', { challengeId: opts.json.challengeId, response: await passkey.register(opts.json.options) })).status).toBe(200);
  return { b, username, passkey };
}

describe('our own address (D102)', () => {
  it('the old address says where the app has gone, signed in or not; the new one and an unmoved server never do', async () => {
    expect((await oldBrowser().get('/api/auth/me')).json.movedTo).toBe('http://localhost');
    expect((await newBrowser().get('/api/auth/me')).json.movedTo).toBeUndefined();
    expect((await new Browser().get('/api/auth/me')).json.movedTo).toBeUndefined();
    const { b } = await oldAccount();
    expect((await b.get('/api/auth/me')).json.movedTo).toBe('http://localhost');
  });

  it('only takes requests from the address they were sent to', async () => {
    const wrongOnOld = await new Browser(undefined, OLD).post('/api/auth/signin', { email: 'x@example.test', password: 'x' });
    expect(wrongOnOld.status).toBe(403);
    expect(wrongOnOld.json.error).toBe('bad_origin');
    const wrongOnNew = await new Browser(undefined, NEW, OLD).post('/api/auth/signin', { email: 'x@example.test', password: 'x' });
    expect(wrongOnNew.json.error).toBe('bad_origin');
  });

  it('Face ID from the old address works there, and shows as off at the new address until it is added there', async () => {
    const { username, passkey } = await oldAccount();
    // On the old address: Face ID signs in, and counts.
    const there = oldBrowser();
    expect((await signIn(there, passkey)).status).toBe(200);
    expect((await there.get('/api/auth/me')).json.passkeys).toBe(1);

    // At the new address: signed in with the password, no Face ID yet, and none to confirm a new password with.
    const here = newBrowser();
    expect((await signInWithPassword(here, emailFor(username))).status).toBe(200);
    expect((await here.get('/api/auth/me')).json.passkeys).toBe(0);
    expect((await here.get('/api/account/passkeys')).json.passkeys).toEqual([]);
    expect((await here.post('/api/account/password/options')).json.error).toBe('no_passkey');
    // The old passkey can't sign in here (it belongs to the old address).
    expect((await signIn(newBrowser(), passkey)).json.error).toBe('passkey_failed');

    // Turning Face ID back on at the new address: it counts here, and the old one still counts there.
    const fresh = new SoftPasskey();
    const opts = await here.post('/api/account/passkeys/options');
    expect(opts.json.options.rp.id).toBe('localhost');
    const added = await here.post('/api/account/passkeys/verify', { challengeId: opts.json.challengeId, response: await fresh.register(opts.json.options) });
    expect(added.json.passkeys).toHaveLength(1);
    expect((await signIn(newBrowser(), fresh)).status).toBe(200);
    expect((await there.get('/api/auth/me')).json.passkeys).toBe(1);
    // And the new one can't sign in on the old address.
    expect((await signIn(oldBrowser(), fresh)).json.error).toBe('passkey_failed');
  });

  it('a passkey from before D102 belongs to the old address', async () => {
    const { username, passkey } = await oldAccount();
    expect((await new Browser(undefined, NEW).post('/api/test/legacy-passkeys', { username })).status).toBe(200);
    const there = oldBrowser();
    expect((await signIn(there, passkey)).status).toBe(200);
    expect((await there.get('/api/account/passkeys')).json.passkeys).toHaveLength(1);
    const here = newBrowser();
    await signInWithPassword(here, emailFor(username));
    expect((await here.get('/api/auth/me')).json.passkeys).toBe(0);
  });

  it('on a server that never moved (the dev site), a passkey from before D102 is its own', async () => {
    const b = new Browser();
    const username = uniqueName('mv');
    await b.post('/api/auth/signup', { email: emailFor(username), password: PASSWORD, username, adult: true });
    const passkey = new SoftPasskey();
    const opts = await b.post('/api/account/passkeys/options');
    await b.post('/api/account/passkeys/verify', { challengeId: opts.json.challengeId, response: await passkey.register(opts.json.options) });
    await new Browser().post('/api/test/legacy-passkeys', { username });
    expect((await b.get('/api/auth/me')).json.passkeys).toBe(1);
    expect((await signIn(new Browser(), passkey)).status).toBe(200);
  });
});
