import { build } from 'esbuild';
await build({
  entryPoints: ['src/motion.jsx'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  outfile: 'dist/assets/motion.js',
  legalComments: 'eof',
  define: {'process.env.NODE_ENV': '"production"'},
});
console.log('Framer Motion bundle ready.');
await build({
  entryPoints: ['src/gallery-chat.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  outfile: 'dist/assets/gallery-chat.js',
  legalComments: 'eof',
});
console.log('Browser-local gallery guide ready.');
await build({
  entryPoints: ['src/mobile-app.js','src/app-install.js','src/gallery-viewer.js','src/art-transitions.js','src/hero-video.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['es2020'],
  outdir: 'dist/assets',
  legalComments: 'eof',
});
console.log('Mobile gallery shell ready.');
