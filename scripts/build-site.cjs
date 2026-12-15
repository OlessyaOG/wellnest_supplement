const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');

const root = path.resolve(__dirname, '..');
const output = path.join(root, 'dist');
const favicon = '  <link rel="icon" type="image/svg+xml" href="/favicon.svg">';
const analytics = `  <script defer src="https://cloud.umami.is/script.js"
    data-website-id="da2fe4a2-4382-4270-87e2-2374e36d0abb"
    data-domains="wellnestsupplement-three.vercel.app"
    data-exclude-search="true" data-exclude-hash="true"></script>`;
const files = fs.readdirSync(root, {withFileTypes: true})
  .filter(entry => entry.isFile())
  .map(entry => entry.name)
  .sort();

const codeFiles = files.filter(file => /\.(css|js)$/.test(file));
const codeHash = createHash('sha256');
for (const file of codeFiles) {
  codeHash.update(file).update('\0').update(fs.readFileSync(path.join(root, file))).update('\0');
}
// Keep modules together so relative static and dynamic imports resolve within the same version.
const codeVersion = codeHash.digest('hex').slice(0, 20);
const urls = new Map(codeFiles.map(file => [file, `/assets/${codeVersion}/${file}`]));
for (const file of files.filter(file => /\.webp$/.test(file))) {
  const version = createHash('sha256').update(fs.readFileSync(path.join(root, file)))
    .digest('hex').slice(0, 20);
  urls.set(file, `/assets/${version}/${file}`);
}

function assetUrl(url) {
  return urls.get(url.replace(/^\//, '')) || url;
}

function writePage(file) {
  const html = fs.readFileSync(path.join(root, file), 'utf8');
  const page = html
    .replace(/(\s(?:href|src)=")([^"]+)"/g, (_, prefix, url) => `${prefix}${assetUrl(url)}"`)
    .replace(/(\ssrcset=")([^"]+)"/g, (_, prefix, sources) => {
      const candidates = sources.split(',').map(source =>
        source.trim().replace(/^\S+/, assetUrl));
      return `${prefix}${candidates.join(', ')}"`;
    })
    .replace('</head>', `${favicon}\n${analytics}\n</head>`);
  fs.writeFileSync(path.join(output, file), page);
}

fs.rmSync(output, {recursive: true, force: true});
fs.mkdirSync(output);
for (const [file, url] of urls) {
  const destination = path.join(output, url.slice(1));
  fs.mkdirSync(path.dirname(destination), {recursive: true});
  fs.copyFileSync(path.join(root, file), destination);
}
for (const file of files.filter(file => file.endsWith('.html'))) writePage(file);
for (const directory of ['stacks', 'supplements']) {
  fs.mkdirSync(path.join(output, directory));
  for (const file of fs.readdirSync(path.join(root, directory)).filter(file => file.endsWith('.html'))) {
    writePage(path.join(directory, file));
  }
}
for (const file of ['robots.txt', 'sitemap.xml', 'hero.jpg', 'favicon.svg']) {
  fs.copyFileSync(path.join(root, file), path.join(output, file));
}
fs.cpSync(path.join(root, 'social'), path.join(output, 'social'), {recursive: true});
