// Google などの検索エンジンに、サイトのページ一覧を伝えるためのサイトマップ（/sitemap.xml）。
// 記事やタグ、真空技術の木のページは自動で追加されます。
import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { fields } from '../data/vacuumFields';

export const GET: APIRoute = async ({ site }) => {
  const posts = await getCollection('blog', ({ data }) => !data.draft);
  const tags = [...new Set(posts.flatMap((p) => p.data.tags))];
  const latest = posts.reduce((d, p) => {
    const t = (p.data.updatedDate ?? p.data.pubDate).valueOf();
    return t > d ? t : d;
  }, 0);

  const pages: { path: string; lastmod?: Date }[] = [
    { path: '/', lastmod: latest ? new Date(latest) : undefined },
    { path: '/blog/', lastmod: latest ? new Date(latest) : undefined },
    { path: '/tags/' },
    { path: '/privacy/' },
    { path: '/vacuum-tree/' },
    { path: '/vacuum-tree/pressure/' },
    ...fields.map((f) => ({ path: `/vacuum-tree/${f.slug}/` })),
    { path: '/games/' },
    { path: '/games/wafer-factory-3d/' },
    { path: '/games/wafer-factory/' },
    { path: '/games/heat-lab/' },
    { path: '/videos/' },
    ...tags.map((t) => ({ path: `/tags/${t}/` })),
    ...posts.map((p) => ({ path: `/blog/${p.id}/`, lastmod: p.data.updatedDate ?? p.data.pubDate })),
  ];

  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const body = pages
    .map(({ path, lastmod }) => {
      const loc = new URL(encodeURI(path), site).href;
      return `  <url><loc>${esc(loc)}</loc>${lastmod ? `<lastmod>${lastmod.toISOString()}</lastmod>` : ''}</url>`;
    })
    .join('\n');

  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
  );
};
