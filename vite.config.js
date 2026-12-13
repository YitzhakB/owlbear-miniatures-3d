import {defineConfig} from 'vite';
import {resolve} from 'node:path';
export default defineConfig({base:'./',server:{allowedHosts:true},build:{rollupOptions:{input:{main:resolve(import.meta.dirname,'index.html'),background:resolve(import.meta.dirname,'background.html'),rotator:resolve(import.meta.dirname,'rotator.html')}}}});
