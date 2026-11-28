import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';

function safeCrossFetchPlugin(): Plugin {
  const transformCrossFetch = (code: string) => {
    if (!code.includes('this.fetch = false;')) {
      return null;
    }
    const patched = code.replace(
      /function F\(\)\s*\{\s*this\.fetch = false;\s*this\.DOMException = ([^;\n}]+);?\s*\}/g,
      (_match, domExExpr) =>
        `function F() {
  Object.defineProperty(this, 'fetch', { value: false, writable: true, configurable: true, enumerable: true });
  Object.defineProperty(this, 'DOMException', { value: ${domExExpr}, writable: true, configurable: true, enumerable: true });
  Object.defineProperty(this, 'Headers', { value: undefined, writable: true, configurable: true, enumerable: true });
  Object.defineProperty(this, 'Request', { value: undefined, writable: true, configurable: true, enumerable: true });
  Object.defineProperty(this, 'Response', { value: undefined, writable: true, configurable: true, enumerable: true });
}`
    );
    return patched !== code ? { code: patched, map: null } : null;
  };

  return {
    name: 'safe-cross-fetch-define-property',
    transform(code) {
      return transformCrossFetch(code);
    },
  };
}

export default defineConfig(() => {
  const fetchFixPlugin = safeCrossFetchPlugin();
  return {
    plugins: [
      fetchFixPlugin,
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    optimizeDeps: {
      rolldownOptions: {
        plugins: [fetchFixPlugin as never],
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
