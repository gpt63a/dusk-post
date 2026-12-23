// A small, dependency-free publisher. Only the checked-in game assets are read.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'dist');
const read = name => readFileSync(join(root, name), 'utf8').trimEnd();
mkdirSync(output, { recursive: true });
const license = read('LICENSE');
const icon = 'data:image/svg+xml;base64,' + Buffer.from(read('art/mail.svg')).toString('base64');
const game = read('index.html')
  .replace('<html lang="zh-CN">', `<html lang="zh-CN">\n<!--\n${license}\n-->`)
  .replace('art/mail.svg', icon)
  .replace('<link rel="stylesheet" href="src/game.css">', () => `<style>\n${read('src/game.css')}\n  </style>`)
  .replace(/<script src="(src\/[\w-]+\.js)"><\/script>/g, (_, path) =>
    `<script>\n/* ${path} */\n${read(path).replaceAll('</script>', '<\\/script>')}\n  </script>`);
if(/<script src=|<link rel="stylesheet"/.test(game)) throw Error('External file left in bundle');
const offline = game.replace('href="./LICENSE" target="_blank" rel="noopener"',
  `href="data:text/plain;charset=utf-8,${encodeURIComponent(license)}" download="LICENSE.txt"`);
writeFileSync(join(output, 'Dusk-Post.html'), offline+'\n');
console.log('Built dist/Dusk-Post.html (single offline file)');
if (process.argv.includes('--site')) {
  const folder = join(output, 'site');
  mkdirSync(folder, { recursive: true });
  const clean = execFileSync('git', ['status', '--porcelain', '--untracked-files=no'], {cwd:root, encoding:'utf8'});
  if (clean) throw Error('Commit all tracked changes before building a public snapshot.');
  // Never publish arbitrary working-directory contents, Git data or local settings.
  const files = ['.gitattributes','.gitignore','.nojekyll','LICENSE','README.md','index.html',
    'art/cover.png','art/mail.svg','src/audio.js','src/game.css','src/game.js','src/flight.js',
    'src/islands.js','src/lettering.js','src/pixel.js','src/sprites.js','src/world.js',
    'tests/audio.test.cjs','tests/flight.test.cjs','tests/browser.py','tools/build.mjs'];
  const sourceFiles = files.filter(path => path !== '.gitattributes' && path !== '.gitignore' && path !== '.nojekyll');
  execFileSync('git', ['archive', '--format=zip', '--prefix=dusk-post/', '-o',
    join(folder, 'Dusk-Post-source.zip'), 'HEAD','--', ...sourceFiles], {cwd:root});
  const site = game.replace('href="./LICENSE" target="_blank" rel="noopener">开源许可 · MIT',
    'href="./Dusk-Post-source.zip" download>下载开源代码 · MIT');
  writeFileSync(join(folder,'index.html'),site+'\n');
  writeFileSync(join(folder,'LICENSE.txt'),license+'\n');
  console.log('Built dist/site/ (public game and MIT source)');
}
