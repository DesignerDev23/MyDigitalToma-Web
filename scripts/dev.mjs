// Starts the website (3000), the app (5173) and the admin console (5174) together.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';

const bin = (root, pkg, file) => resolve(dirname(createRequire(resolve(root, 'package.json')).resolve(`${pkg}/package.json`)), file);

const servers = [
  ['apps/web', bin('apps/web', 'next', 'dist/bin/next'), ['dev', '--port', '3000']],
  ['apps/app', bin('apps/app', 'vite', 'bin/vite.js'), []],
  ['apps/admin', bin('apps/admin', 'vite', 'bin/vite.js'), []],
].map(([cwd, script, args]) => spawn(process.execPath, [script, ...args], { cwd, stdio: 'inherit' }));

const stop = (code = 0) => {
  for (const server of servers) server.kill();
  process.exit(code);
};
for (const server of servers) server.on('exit', (code) => stop(code ?? 0));
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
