// Builds one self-contained HTML file: dist/index.html (open it in any modern browser).
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const shared = { bundle: true, minify: true, write: false };
const js = (await build({
  ...shared, entryPoints: ['src/main.jsx'], format: 'iife', jsx: 'automatic', target: 'es2020',
  define: { 'process.env.NODE_ENV': '"production"' },
  nodePaths: process.env.NODE_PATH ? [process.env.NODE_PATH] : [],
})).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = (await build({ ...shared, entryPoints: ['src/styles.css'] })).outputFiles[0].text;

const fonts = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;600;700&family=Cinzel:wght@500;600&display=swap">';
const icon = `<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='12' fill='%23fff'/%3E%3Ctext x='32' y='47' font-family='Georgia,serif' font-size='44' font-weight='700' text-anchor='middle' fill='%23111'%3EK%3C/text%3E%3C/svg%3E">`;
const body = `<title>Kamil Attire</title>\n${icon}\n${fonts}\n<style>${css}</style>\n<div id="root"><div class="splash"><span class="wordmark" style="font-size:48px"><span class="wm-k">K</span><span class="wm-rest">AMIL</span></span></div></div>\n<noscript>Please enable JavaScript to use this application.</noscript>\n<script>${js}</script>`;

mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', `<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n</head>\n<body>\n${body}\n</body>\n</html>\n`);
writeFileSync('dist/artifact.html', body);
console.log(`Built dist/index.html (${(Buffer.byteLength(body) / 1024).toFixed(0)} KB)`);
