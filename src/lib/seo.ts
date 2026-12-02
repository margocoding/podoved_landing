import { articleHref, articles, findArticle, normalizePath } from './articles';
import { site } from '../site';

export const pagePaths = ['/', '/blog/', ...articles.map(articleHref), '/privacy/', '/consent/'];

export function getPageMeta(path: string) {
  const route = normalizePath(path);
  const article = findArticle(route);
  const known = pagePaths.includes(route);
  const title = article ? `${article.title} — ${site.name}`
    : route === '/blog/' ? `Блог подолога Веды Бирман — ${site.name}`
    : route === '/privacy/' ? `Политика конфиденциальности — ${site.name}`
    : route === '/consent/' ? `Согласие на обработку персональных данных — ${site.name}`
    : known ? 'Подолог Веда Бирман — Здоровье и красота ваших стоп'
    : `Страница не найдена — ${site.name}`;
  const description = article?.description ?? (route === '/blog/'
    ? 'Статьи подолога Веды Бирман об уходе за стопами и ногтями: онихомикоз, подошвенные бородавки, вросший ноготь и диабетическая стопа.'
    : route === '/' ? 'Подолог Веда Бирман: более 18 лет опыта в уходе за стопами, практика подологии с 2016 года. Аппаратный педикюр, обработка ногтей и стоп. Запись на консультацию.'
    : title);
  const canonical = new URL(route, site.url).href;
  const image = article ? new URL(article.image, site.url).href : undefined;
  const structuredData = article ? {
    '@context': 'https://schema.org', '@type': 'Article', headline: article.title,
    description, image, inLanguage: 'ru-RU', mainEntityOfPage: canonical,
    author: { '@type': 'Person', name: site.author, url: site.url },
    publisher: { '@type': 'Organization', name: site.name, url: site.url },
  } : route === '/blog/' ? {
    '@context': 'https://schema.org', '@type': 'Blog', name: title, url: canonical,
    inLanguage: 'ru-RU', blogPost: articles.map(item => ({
      '@type': 'BlogPosting', headline: item.title, url: new URL(articleHref(item), site.url).href,
    })),
  } : null;
  return { title, description, canonical, image, structuredData, type: article ? 'article' : 'website', noindex: !known || ['/privacy/', '/consent/'].includes(route) };
}
