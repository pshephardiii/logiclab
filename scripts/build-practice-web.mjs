import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { lstat, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.join(root, 'dist/practice-web');
const site = path.join(output, 'site');

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

// Shell values take precedence over Vite's env files, without modifying local settings.
execFileSync(
  'npm',
  ['run', 'build', '-w', '@logiclab/web', '--', '--outDir', site, '--emptyOutDir'],
  {
    cwd: root,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PRODUCT_EXPOSURE: 'practice-only',
      VITE_API_URL: '',
    },
    stdio: 'inherit',
  },
);

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};
const files = [];

async function inventory(directory) {
  for (const name of (await readdir(directory)).sort()) {
    const absolute = path.join(directory, name);
    const stat = await lstat(absolute);
    if (stat.isSymbolicLink()) throw new Error('Site artifacts must not contain symlinks.');
    if (stat.isDirectory()) {
      await inventory(absolute);
      continue;
    }

    const relative = path.relative(site, absolute).split(path.sep).join('/');
    if (name.startsWith('.env') || /\.(map|pem|key|p12)$/.test(name))
      throw new Error(
        'Site artifacts must not contain environment, certificate or source-map files.',
      );

    const bytes = await readFile(absolute);
    files.push({
      path: relative,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      bytes: bytes.length,
      contentType: contentTypes[path.extname(name)] ?? 'application/octet-stream',
      cacheControl: relative.startsWith('assets/')
        ? 'public,max-age=31536000,immutable'
        : 'no-cache,no-store,must-revalidate',
    });
  }
}

await inventory(site);
const releaseId = createHash('sha256').update(JSON.stringify(files)).digest('hex');
await writeFile(
  path.join(output, 'manifest.json'),
  JSON.stringify({ releaseId, productExposure: 'practice-only', apiBase: '', files }, null, 2) +
    '\n',
);
console.log(
  `Built practice-only site ${releaseId} (${files.length} files). No AWS upload performed.`,
);
