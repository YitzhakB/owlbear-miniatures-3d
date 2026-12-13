import { cp, rm, writeFile, readFile } from 'node:fs/promises';
await rm(new URL('../docs/',import.meta.url), {recursive:true,force:true});
await cp(new URL('../dist/',import.meta.url),new URL('../docs/',import.meta.url),{recursive:true});
await writeFile(new URL('../docs/.nojekyll',import.meta.url),'');
// Owlbear resolves manifest paths against the origin, not the manifest directory.
const file = new URL('../docs/manifest.json',import.meta.url);
const manifest = JSON.parse(await readFile(file,'utf8'));
manifest.icon = '/owlbear-miniatures-3d/icon.svg';
manifest.background_url = '/owlbear-miniatures-3d/background.html';
await writeFile(file,JSON.stringify(manifest,null,2)+'\n');
