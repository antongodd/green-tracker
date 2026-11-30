// Starts the Worker in workerd (wrangler dev) with a fresh local D1, for the API tests.
import { spawn, execFileSync, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestProject } from 'vitest/node';
import type { Server } from 'node:http';
// @ts-expect-error a plain JavaScript module shared with the browser tests' server
import { startFxStub } from '../fxStub.mjs';

const root = new URL('../..', import.meta.url).pathname;
const config = join(root, 'test/api/wrangler.test.jsonc');
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', NO_COLOR: '1' };

let children: ChildProcess[] = [];
let dirs: string[] = [];

/** One Worker on a fresh local D1/R2; `vars` override the config's. */
async function start(vars: Record<string, string> | ((port: number) => Record<string, string>) = {}, ip = '127.0.0.1'): Promise<{ base: string; persist: string; port: number }> {
  const persist = mkdtempSync(join(tmpdir(), 'gt-api-'));
  dirs.push(persist);
  execFileSync('npx', ['wrangler', 'd1', 'migrations', 'apply', 'green-tracker', '--local', '--persist-to', persist, '--config', config], {
    cwd: root,
    env,
    stdio: 'pipe',
  });
  const port = 18_000 + Math.floor(Math.random() * 2000);
  const varArgs = Object.entries(typeof vars === 'function' ? vars(port) : vars).flatMap(([k, v]) => ['--var', `${k}:${v}`]);
  const child = spawn('npx', ['wrangler', 'dev', '--config', config, '--port', String(port), '--ip', ip, '--persist-to', persist, '--log-level', 'error', ...varArgs], {
    cwd: root,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: true,
  });
  children.push(child);
  let output = '';
  child.stdout?.on('data', (d) => (output += d));
  child.stderr?.on('data', (d) => (output += d));

  const base = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 60_000;
  for (;;) {
    try {
      const res = await fetch(`${base}/api/health`);
      if (res.ok) break;
    } catch {}
    if (Date.now() > deadline) throw new Error(`wrangler dev did not start:\n${output}`);
    await new Promise((r) => setTimeout(r, 250));
  }
  return { base, persist, port };
}

let fxServer: Server | undefined;

export async function setup(project: TestProject) {
  // D66: exchange rates come from a stand-in (the real service is never asked by the tests).
  const fx = (await startFxStub()) as { server: Server; url: string };
  fxServer = fx.server;
  const main = await start({ FX_URL: fx.url, TEST_HOOKS: '1' });
  project.provide('apiBase', main.base);
  project.provide('persistDir', main.persist);
  project.provide('fxBase', fx.url);
  // D102: a second Worker that has moved: 127.0.0.2 is its old address (We've moved on), 127.0.0.1 its new one. Both
  // reach the same server, as the live site's two addresses reach one Worker.
  const moved = await start((port) => ({ FX_URL: fx.url, TEST_HOOKS: '1', OLD_ORIGIN: `http://127.0.0.2:${port}`, MOVED: '1' }), '0.0.0.0');
  project.provide('movedPort', moved.port);
}

export async function teardown() {
  for (const child of children) {
    if (child.pid) {
      try {
        process.kill(-child.pid, 'SIGTERM');
      } catch {}
    }
  }
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
  fxServer?.close();
}

declare module 'vitest' {
  export interface ProvidedContext {
    apiBase: string;
    /** Local D1 / R2 storage, for tests that check what's really stored. */
    persistDir: string;
    /** D66: the stand-in rate service (GET /calls counts its rate requests). */
    fxBase: string;
    /** D102: the moved Worker's port: http://127.0.0.2:<port> is its old address, http://127.0.0.1:<port> its new one. */
    movedPort: number;
  }
}
