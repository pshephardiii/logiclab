import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { isBuiltin } from 'node:module';
import { mkdir, readFile, rename, rm, utimes, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.join(root, 'dist/practice-api');
const lambda = path.join(output, 'lambda');

// Clean only this build's dedicated output, never the application or other artifacts.
await rm(output, { recursive: true, force: true });
await mkdir(lambda, { recursive: true });

const result = await build({
  absWorkingDir: root,
  entryPoints: ['services/api/src/lambda.ts'],
  outfile: path.join(lambda, 'index.js'),
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'cjs',
  metafile: true,
  sourcemap: false,
  legalComments: 'eof',
  logLevel: 'warning',
});

// A deployable package cannot depend on workspace symlinks or full-product services.
const forbidden = Object.keys(result.metafile.inputs).filter((input) =>
  /^(tools\/db\/|services\/api\/src\/(persistence\/|integrations\/|routes\/(auth|demo|billing|classroom|assignment|problem|studentWork)\/))|node_modules\/(?:@mikro-orm\/|@aws-sdk\/)/.test(
    input,
  ),
);
if (forbidden.length)
  throw new Error(`Practice artifact includes full-product code: ${forbidden.join(', ')}`);

for (const built of Object.values(result.metafile.outputs)) {
  for (const imported of built.imports) {
    if (imported.external && !isBuiltin(imported.path))
      throw new Error(`Practice artifact has an unpackaged dependency: ${imported.path}`);
  }
}

// Stable timestamps and no extra ZIP metadata keep repeated builds reproducible.
const timestamp = new Date('2000-01-01T00:00:00Z');
await utimes(path.join(lambda, 'index.js'), timestamp, timestamp);
const temporaryZip = path.join(output, 'practice-api.zip');
execFileSync('zip', ['-X', '-q', '-j', temporaryZip, 'index.js'], { cwd: lambda });
const zip = await readFile(temporaryZip);
const sha256 = createHash('sha256').update(zip).digest('hex');
const artifact = `practice-api-${sha256}.zip`;
await rename(temporaryZip, path.join(output, artifact));
await writeFile(
  path.join(output, 'bundle-meta.json'),
  JSON.stringify(result.metafile, null, 2) + '\n',
);
await writeFile(
  path.join(output, 'manifest.json'),
  JSON.stringify(
    {
      artifact,
      sha256,
      bytes: zip.length,
      handler: 'index.handler',
      runtime: 'nodejs24.x',
      productExposure: 'practice-only',
    },
    null,
    2,
  ) + '\n',
);
console.log(`Built ${artifact} (${zip.length} bytes). No AWS upload or deployment performed.`);
