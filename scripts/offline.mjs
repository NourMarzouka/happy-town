// Packs dist/ into one HTML file that works offline (double-click to open).
import fs from 'fs';
let html = fs.readFileSync('dist/index.html', 'utf8');
html = html.replace(/<script type="module" crossorigin src="\.\/(assets\/[^"]+\.js)"><\/script>/, (_, f) =>
  '<!--JS-->').replace(/<link rel="stylesheet" crossorigin href="\.\/(assets\/[^"]+\.css)">/, (_, f) =>
  `<style>${fs.readFileSync('dist/' + f, 'utf8')}</style>`);
// note: use functions as replacements so '$' in the code is kept as-is
const js = fs.readdirSync('dist/assets').find((f) => f.endsWith('.js'));
const code = fs.readFileSync('dist/assets/' + js, 'utf8').replace(/<\/script/g, '<\\/script');
// put the game code at the end of <body> so the page exists before it runs
html = html.replace('<!--JS-->', '').replace('</body>', () => `<script type="module">${code}</script>\n</body>`);
fs.writeFileSync('dist/happy-town-offline.html', html);
console.log('wrote dist/happy-town-offline.html', Math.round(html.length / 1024) + ' KB');
