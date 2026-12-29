// Runs typecheck, lint, tests and build, and prints a short summary.
// Usage: pnpm check [typecheck lint test build] [--only=ui+web]
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { freemem } from 'node:os';
import { resolve } from 'node:path';

const roots = { ui: 'packages/ui', api: 'packages/api', web: 'apps/web', app: 'apps/app', admin: 'apps/admin' };
const args = process.argv.slice(2);
const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(/[\s,+]+/).filter(Boolean);
const unknown = only?.filter((p) => !roots[p]);
if (unknown?.length) {
  console.error(`Unknown project: ${unknown.join(', ')}`);
  process.exit(2);
}
const all = ['typecheck', 'lint', 'test', 'build'];
const wanted = args.filter((a) => !a.startsWith('--'));
const steps = wanted.length ? wanted : all;
const picked = only ?? Object.keys(roots);
const paths = only ? picked.map((p) => roots[p]) : ['.'];
mkdirSync('.cache', { recursive: true });

const require = createRequire(resolve('package.json'));
const bin = (pkg, file, from = resolve('package.json')) => resolve(createRequire(from).resolve(`${pkg}/package.json`), '..', file);
const env = { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1', NEXT_TELEMETRY_DISABLED: '1', NODE_NO_WARNINGS: '1' };
// Next.js would otherwise repeat the type check this script already runs.
if (steps.includes('typecheck')) env.MDT_SKIP_NEXT_TYPECHECK = '1';

function node(script, scriptArgs, cwd = '.') {
  return new Promise((done) => {
    const child = spawn(process.execPath, [script, ...scriptArgs], { cwd, env });
    let output = '';
    child.stdout.on('data', (d) => (output += d));
    child.stderr.on('data', (d) => (output += d));
    child.on('close', (code) => done({ code: code ?? 1, output }));
  });
}

// On a machine short of memory, overlapping heavy steps only slows everything down.
const lowMemory = freemem() < 4 * 1024 ** 3;

async function many(jobs, serial = false) {
  const results = [];
  if (serial) for (const job of jobs) results.push(await job());
  else results.push(...(await Promise.all(jobs.map((job) => job()))));
  return { code: results.some((r) => r.code) ? 1 : 0, output: results.filter((r) => r.code).map((r) => r.output).join('\n') };
}

const builds = {
  app: () => node(bin('vite', 'bin/vite.js', resolve(roots.app, 'package.json')), ['build', '--logLevel', 'warn'], roots.app),
  admin: () => node(bin('vite', 'bin/vite.js', resolve(roots.admin, 'package.json')), ['build', '--logLevel', 'warn'], roots.admin),
  web: () => node(bin('next', 'dist/bin/next', resolve(roots.web, 'package.json')), ['build'], roots.web),
};

const commands = {
  typecheck: () => many(picked.map((p) => () => node(require.resolve('typescript/bin/tsc'), ['-p', 'tsconfig.json', '--pretty', 'false'], roots[p]))),
  lint: () => node(bin('eslint', 'bin/eslint.js'), ['--cache', '--cache-location', '.cache/eslint', ...paths]),
  test: () => node(bin('vitest', 'vitest.mjs'), ['run', '--reporter=minimal', ...(only ? paths : [])]),
  build: () => many(picked.filter((p) => builds[p]).map((p) => builds[p]), lowMemory),
};

async function run(step) {
  const started = Date.now();
  const { code, output } = await commands[step]();
  const seconds = Math.round((Date.now() - started) / 1000);
  console.log(`${code === 0 ? 'ok  ' : 'FAIL'} ${step} (${seconds}s)`);
  if (code !== 0) console.log(output.trim());
  else if (step === 'test') console.log(output.split('\n').filter((l) => /Tests\s/.test(l)).join('\n'));
  return code;
}

const codes = [];
if (lowMemory) {
  const light = steps.filter((s) => s === 'typecheck' || s === 'lint');
  codes.push(...(await Promise.all(light.map(run))));
  for (const step of steps.filter((s) => !light.includes(s))) codes.push(await run(step));
} else {
  codes.push(...(await Promise.all(steps.map(run))));
}
process.exit(codes.some(Boolean) ? 1 : 0);
