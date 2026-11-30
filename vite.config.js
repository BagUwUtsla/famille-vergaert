import { defineConfig } from 'vite';
import { existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { generate, resizePhoto } from './scripts/generate.mjs';
import { CSV_FILES, ROOT, readSite } from './scripts/load.mjs';

/**
 * Fournit data.json et les photos :
 *  - en développement, générés à la volée à chaque requête (données complètes) ;
 *  - au build, émis dans dist/ (complet ou public selon le mode).
 * Rien de sensible n'est jamais écrit dans public/ ni dans src/.
 */
function familyData(target) {
  const site = readSite();
  const photoCache = new Map();
  return {
    name: 'famille-data',

    configureServer(server) {
      server.watcher.add(CSV_FILES.map((f) => resolve(ROOT, f)));
      server.watcher.on('change', (file) => {
        if (CSV_FILES.some((f) => file.endsWith(f))) server.ws.send({ type: 'full-reload' });
      });
      server.middlewares.use((req, res, next) => {
        const url = req.url.split('?')[0];
        if (url === '/data.json') {
          try {
            const { json } = generate({ target, root: ROOT });
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify(json));
          } catch (e) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ erreur: e.message, erreurs: e.report?.errors ?? [] }));
          }
          return;
        }
        const m = /^\/photos\/([\w-]+)\.webp$/.exec(url);
        if (m) {
          const { photos } = generate({ target, root: ROOT });
          const photo = photos.find((p) => p.fileName === `photos/${m[1]}.webp`);
          if (!photo) { res.statusCode = 404; res.end(); return; }
          const key = `${photo.src}:${statSync(photo.src).mtimeMs}`;
          const send = (buf) => { res.setHeader('Content-Type', 'image/webp'); res.end(buf); };
          if (photoCache.has(key)) send(photoCache.get(key));
          else resizePhoto(photo.src).then((buf) => { photoCache.set(key, buf); send(buf); }, next);
          return;
        }
        next();
      });
    },

    async generateBundle() {
      let result;
      try {
        result = generate({ target, root: ROOT });
      } catch (e) {
        this.error(`${e.message}\n${(e.report?.errors ?? []).map((x) => `  • ${x}`).join('\n')}`);
      }
      this.emitFile({ type: 'asset', fileName: 'data.json', source: JSON.stringify(result.json) });
      for (const p of result.photos) {
        this.emitFile({ type: 'asset', fileName: p.fileName, source: await resizePhoto(p.src) });
      }
      if (target === 'public' && site.domaine) {
        this.emitFile({ type: 'asset', fileName: 'CNAME', source: `${site.domaine.trim()}\n` });
      }
    },

    transformIndexHtml(html) {
      return html
        .replaceAll('%TITRE%', site.titre)
        .replace('%ROBOTS%', site.indexation ? 'index, follow' : 'noindex, nofollow');
    },
  };
}

export default defineConfig(({ command, mode }) => {
  const target = mode === 'public' ? 'public' : 'full';
  const site = readSite();
  const base = command === 'serve'
    ? '/'
    : process.env.BASE ?? (site.domaine ? '/' : `/${site.depot}/`);
  return {
    base,
    plugins: [familyData(target)],
    build: {
      outDir: target === 'public' ? 'dist' : 'dist-full',
      emptyOutDir: true,
    },
    test: {
      include: ['tests/**/*.test.js'],
    },
  };
});

// Garde-fou : ne jamais laisser des CSV traîner dans public/ (copié tel quel dans dist/).
for (const f of CSV_FILES) {
  if (existsSync(resolve(ROOT, 'public', f))) throw new Error(`public/${f} ne doit pas exister : les données restent à la racine.`);
}
