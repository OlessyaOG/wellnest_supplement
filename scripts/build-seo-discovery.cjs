const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const guides = require('./supplement-guides.json');
const stacks = require('./featured-stacks.json');
const root = path.resolve(__dirname, '..');
const origin = 'https://wellnestsupplement-three.vercel.app';
const libraryPath = path.join(root, 'library.html');
const source = fs.readFileSync(path.join(root, 'supplement-catalog.js'), 'utf8');
const entries = vm.runInNewContext(source + '\nbundledSupplements');
const escape = value => value.replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[character]));
const guideRoutes = new Map(Object.entries(guides).map(([slug, guide]) => [guide.name, '/supplements/' + slug]));
const cards = entries.map(entry => `        <article class="card">
          <div class="card-top"><span class="tile ${entry.color}" data-icon="${entry.icon}"></span><span class="badge ${entry.timing.toLowerCase()}">${escape(entry.timing)}</span></div>
          <h2>${escape(entry.name)}</h2>
          <p>${escape(entry.blurb)}</p>
          <div class="card-bottom"><small>${escape(entry.category)}</small> <a class="source" href="${escape(guideRoutes.get(entry.name) ?? entry.source)}">${guideRoutes.has(entry.name) ? 'Read guide' : 'Read source'} →</a></div>
          <button class="favorite-toggle favorite-placeholder" type="button" disabled><span aria-hidden="true">☆</span> Favorite</button>
        </article>`).join('\n');
const markers = /(<!-- Initial supplement catalog -->)[\s\S]*?(<!-- End initial supplement catalog -->)/;
const library = fs.readFileSync(libraryPath, 'utf8');
if (!markers.test(library)) throw new Error('Missing initial catalog markers');
fs.writeFileSync(libraryPath, library.replace(markers, `$1\n${cards}\n        $2`));

const urls = ['/', '/library.html', '/stacks', '/goal-energy.html', '/goal-muscles.html', '/goal-sleep.html', '/goal-immune.html',
  ...Object.keys(guides).map(slug => '/supplements/' + slug), ...Object.keys(stacks).map(slug => '/stacks/' + slug)];
fs.writeFileSync(path.join(root, 'sitemap.xml'), [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...urls.map(url => `  <url><loc>${origin}${url}</loc></url>`),
  '</urlset>',
  ''
].join('\n'));
