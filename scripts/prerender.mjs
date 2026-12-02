import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer } from 'vite';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');
const template = await readFile(resolve(dist, 'index.html'), 'utf8');
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
const vite = await createServer({ root, server: { middlewareMode: true, hmr: false }, appType: 'custom' });

try {
  const { render, getPageMeta, pagePaths } = await vite.ssrLoadModule('/src/entry-server.tsx');
  for (const path of [...pagePaths, '/404/']) {
    const meta = getPageMeta(path);
    const head = [
      `<link rel="canonical" href="${escape(meta.canonical)}" />`,
      `<meta property="og:locale" content="ru_RU" />`,
      `<meta property="og:type" content="${meta.type}" />`,
      `<meta property="og:site_name" content="PodoVed" />`,
      `<meta property="og:title" content="${escape(meta.title)}" />`,
      `<meta property="og:description" content="${escape(meta.description)}" />`,
      `<meta property="og:url" content="${escape(meta.canonical)}" />`,
      meta.image ? `<meta property="og:image" content="${escape(meta.image)}" />` : '',
      meta.noindex ? '<meta name="robots" content="noindex,follow" />' : '',
      meta.structuredData ? `<script type="application/ld+json">${JSON.stringify(meta.structuredData).replace(/</g, '\\u003c')}</script>` : '',
    ].filter(Boolean).join('\n    ');
    const html = template
      .replace(/<title>.*?<\/title>/s, () => `<title>${escape(meta.title)}</title>`)
      .replace(/<meta name="description" content="[^"]*"\s*\/>/, () => `<meta name="description" content="${escape(meta.description)}" />`)
      .replace('</head>', `${head}\n  </head>`)
      .replace('<div id="root"></div>', () => `<div id="root">${render(path)}</div>`);
    const target = resolve(dist, path === '/404/' ? '404.html' : `.${path}index.html`);
    await mkdir(resolve(target, '..'), { recursive: true });
    await writeFile(target, html);
  }
  const origin = new URL(getPageMeta('/').canonical).origin;
  const urls = pagePaths.filter(path => !getPageMeta(path).noindex).map(path => `  <url><loc>${escape(getPageMeta(path).canonical)}</loc></url>`).join('\n');
  await writeFile(resolve(dist, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  await writeFile(resolve(dist, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
  console.log(`Generated ${pagePaths.length} pages, 404.html and sitemap.xml`);
} finally {
  await vite.close();
}
