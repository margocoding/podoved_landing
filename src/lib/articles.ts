import data from '../content/articles.json';

export type ArticleBlock =
  | { type: 'paragraph' | 'heading'; text: string }
  | { type: 'list'; items: string[] };

export interface Article {
  slug: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  minutes: number;
  blocks: ArticleBlock[];
}

export const articles = data as Article[];
export const articleHref = (article: Article) => `/blog/${article.slug}/`;
export const normalizePath = (path: string) => `${path.replace(/\/index\.html$/, '/').replace(/\/+$/, '')}/`;
export const findArticle = (path: string) => articles.find(article => articleHref(article) === normalizePath(path));
