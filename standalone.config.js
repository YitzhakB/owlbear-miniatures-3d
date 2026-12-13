import {defineConfig} from 'vite';import {viteSingleFile} from 'vite-plugin-singlefile';
export default defineConfig({plugins:[viteSingleFile()],publicDir:false,build:{outDir:'standalone',cssCodeSplit:false,assetsInlineLimit:10000000,rollupOptions:{input:'index.html'}}});
