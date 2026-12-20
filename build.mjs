// Bundles the React app into docs/ so GitHub Pages can serve it straight from the main branch.
// Production files get a content hash in their name (app-AB12CD.js), so browsers always load the newest version.
import * as esbuild from 'esbuild';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const watch = process.argv.includes('--watch');
mkdirSync('docs', { recursive: true });
copyFileSync('public/icon.svg', 'docs/icon.svg');
copyFileSync('public/manifest.webmanifest', 'docs/manifest.webmanifest');
writeFileSync('docs/.nojekyll', '');

const options = {
  entryPoints: { app: 'src/main.jsx' },
  bundle: true,
  outdir: 'docs',
  entryNames: watch ? '[name]' : '[name]-[hash]',
  format: 'esm',
  jsx: 'automatic',
  minify: !watch,
  sourcemap: watch,
  metafile: true,
  target: ['es2020'],
  define: { 'process.env.NODE_ENV': watch ? '"development"' : '"production"' },
  logLevel: 'info',
};

function writeHtml(js, css) {
  const html = readFileSync('index.html', 'utf8').replace('./app.js', `./${js}`).replace('./app.css', `./${css}`);
  writeFileSync('docs/index.html', html);
}

if (watch) {
  writeHtml('app.js', 'app.css');
  const ctx = await esbuild.context(options);
  await ctx.watch();
  const { port } = await ctx.serve({ servedir: 'docs', port: 5173 });
  console.log(`Dev server: http://localhost:${port}`);
} else {
  // Remove bundles from earlier builds.
  for (const f of readdirSync('docs')) if (/^app(-[A-Z0-9]+)?\.(js|css|js\.map)$/.test(f)) rmSync(`docs/${f}`);
  const result = await esbuild.build(options);
  const outputs = Object.keys(result.metafile.outputs).map((p) => p.replace(/^docs\//, ''));
  writeHtml(outputs.find((f) => f.endsWith('.js')), outputs.find((f) => f.endsWith('.css')));
}
