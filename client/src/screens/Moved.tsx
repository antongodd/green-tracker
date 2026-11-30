// We've moved (D102). The old address shows this every time it's opened, once the move's second step is on: a Home
// Screen icon always opens the address it was made with, and a website can't change it, so this is how someone on the
// old icon finds the new one. Anton's pick A of the mockups: everything on one screen. Setting a new password is only
// offered, never asked for (Anton: "just make sure its shown as an option and explain why").
import { useState } from 'preact/hooks';
import { shown } from '../../../shared/domain/address';
import { LeafGlass } from '../icons';
import { navigate } from '../router';
import { passkeysSupported, signIn } from '../passkey';
import { useSession } from '../session';
import { Step } from './Install';

const PREVIEW_KEY = 'gt.moved.preview';

/**
 * GT Dev only: `?moved` shows this screen (the dev site never moves), until Close the preview. Kept for the tab, so the
 * password screen and back keep it.
 */
export function movedPreview(dev: boolean): boolean {
  if (!dev) return false;
  try {
    if (new URLSearchParams(location.search).has('moved')) sessionStorage.setItem(PREVIEW_KEY, '1');
    return sessionStorage.getItem(PREVIEW_KEY) === '1';
  } catch {
    return new URLSearchParams(location.search).has('moved');
  }
}
function closePreview() {
  try {
    sessionStorage.removeItem(PREVIEW_KEY);
  } catch {
    // Storage off: the preview was this page's only.
  }
  location.replace('/');
}

export function Moved({ to, preview }: { to: string; preview?: boolean }) {
  const { me, refresh } = useSession();
  const [copy, setCopy] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [faceId, setFaceId] = useState<'idle' | 'busy' | 'failed'>('idle');
  const signedIn = !!me.user;

  async function copyAddress() {
    try {
      await navigator.clipboard.writeText(to);
      setCopy('copied');
    } catch {
      setCopy('failed'); // the address is on screen to hold and copy
    }
  }

  async function signInWithFaceId() {
    setFaceId('busy');
    try {
      await signIn();
      await refresh();
      setFaceId('idle');
    } catch {
      setFaceId('failed');
    }
  }

  return (
    <main class="fullscreen install moved">
      <div class="brand">
        <LeafGlass class="brand-mark" />
        <p class="inst-name">Green Tracker</p>
        {me.site === 'dev' && (
          <b class="dev-badge" aria-label="Dev site">
            DEV
          </b>
        )}
      </div>
      <h1>We’ve moved</h1>
      <p class="lead">Green Tracker has a new address. Your products, photos, posts and friends are all there, just as you left them.</p>
      <div class="inst-card moved-address">
        <p class="inst-url">{shown(to)}</p>
        <button class="btn primary" onClick={copyAddress}>
          {copy === 'copied' ? 'Copied. Now open Safari' : 'Copy the new address'}
        </button>
        <p class="lead small" role="status">
          {copy === 'failed' ? 'Couldn’t copy it. Hold the address above, then tap Copy.' : ''}
        </p>
      </div>
      <ol class="inst-steps" aria-label="How to move">
        <Step n={1} title="Open Safari and paste the address." />
        <Step n={2} title="It shows you how to add it to your Home Screen." />
        <Step n={3} title="Sign in with your email and password, then turn Face ID back on in Settings." />
        <Step n={4} title="Delete this old icon." />
      </ol>
      <div class="inst-space" />
      {signedIn ? (
        <div class="moved-password">
          <p class="lead small">
            <b>Not sure of your password?</b> You’ll need it to sign in at the new address. While you’re still signed in here, you can set a new one.
          </p>
          <button class="btn secondary" onClick={() => navigate('/more/password')}>
            Set a new password
          </button>
        </div>
      ) : (
        passkeysSupported() && (
          <div class="moved-password">
            <p class="lead small">
              <b>Forgotten your password?</b> You’ll need it at the new address. Sign in here with Face ID first, and you can set a new one.
            </p>
            <button class="btn secondary" onClick={signInWithFaceId} disabled={faceId === 'busy'}>
              Sign in with Face ID
            </button>
            <p class="lead small" role="status">
              {faceId === 'failed' ? 'Face ID didn’t sign you in here. You can still sign in at the new address with your email and password.' : ''}
            </p>
          </div>
        )
      )}
      {preview && (
        <button class="btn text inst-skip" onClick={closePreview}>
          Close the preview
        </button>
      )}
    </main>
  );
}
