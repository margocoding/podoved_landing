import { ArrowLeft, ArrowRight, Clock } from 'lucide-react';
import { articles, articleHref, type Article } from '../lib/articles';
import { site } from '../site';

function ArticleCard({ article, headingLevel = 3 }: { article: Article; headingLevel?: 2 | 3 }) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3';
  return (
    <article className="overflow-hidden rounded-2xl border border-stone-200/70 bg-white">
      <a href={articleHref(article)} className="group block h-full">
        <div className="aspect-[16/10] bg-stone-100">
          <img src={article.image} alt={article.imageAlt} loading="lazy" className="h-full w-full object-contain" />
        </div>
        <div className="p-6">
          <p className="flex items-center gap-1.5 text-xs text-stone-500 mb-3"><Clock size={14} aria-hidden="true" />{article.minutes} мин. чтения</p>
          <Heading className="font-serif text-xl font-bold text-stone-900 group-hover:text-emerald-800 transition-colors">{article.title}</Heading>
          <p className="mt-3 text-sm text-stone-600 leading-relaxed">{article.description}</p>
          <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-emerald-900">Читать статью <ArrowRight size={16} aria-hidden="true" /></span>
        </div>
      </a>
    </article>
  );
}

export function BlogListing({ preview = false }: { preview?: boolean }) {
  const Heading = preview ? 'h2' : 'h1';
  return (
    <section id="blog" className={`${preview ? 'py-20' : 'pt-32 pb-20'} bg-[#FCFAF7]`}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl">
            <p className="text-xs font-bold tracking-[0.2em] text-emerald-800 uppercase mb-4">Блог подолога</p>
            <Heading className="font-serif text-3xl sm:text-4xl font-bold text-stone-900">О здоровье и уходе за стопами</Heading>
            <p className="mt-4 text-stone-600 leading-relaxed">Статьи Веды Бирман о частых проблемах стоп и ногтей, профилактике и бережном уходе.</p>
          </div>
          {preview && <a href="/blog/" className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-900">Все статьи <ArrowRight size={16} /></a>}
        </div>
        <div className={`grid sm:grid-cols-2 ${preview ? 'lg:grid-cols-4' : ''} gap-6`}>
          {articles.map(article => <ArticleCard key={article.slug} article={article} headingLevel={preview ? 3 : 2} />)}
        </div>
      </div>
    </section>
  );
}

export function ArticlePage({ article }: { article: Article }) {
  return (
    <article className="pt-28 pb-20 bg-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6">
        <nav aria-label="Хлебные крошки" className="flex flex-wrap gap-2 text-sm text-stone-500 mb-7">
          <a href="/" className="hover:text-emerald-900">Главная</a><span aria-hidden="true">/</span><a href="/blog/" className="hover:text-emerald-900">Блог</a><span aria-hidden="true">/</span><span aria-current="page">{article.title}</span>
        </nav>
        <h1 className="font-serif text-3xl sm:text-5xl font-bold text-stone-900 leading-tight">{article.title}</h1>
        <p className="mt-5 mb-8 text-sm text-stone-500">Автор: {site.author} · {article.minutes} мин. чтения</p>
        <img src={article.image} alt={article.imageAlt} className="w-full max-h-[28rem] object-contain bg-stone-100 rounded-2xl mb-10" />
        <div className="article-content">
          {article.blocks.map((block, index) => block.type === 'list'
            ? <ul key={index}>{block.items.map((item, itemIndex) => <li key={itemIndex}>{item}</li>)}</ul>
            : block.type === 'heading' ? <h2 key={index}>{block.text}</h2> : <p key={index}>{block.text}</p>)}
        </div>
        <a href="/blog/" className="mt-10 inline-flex items-center gap-2 font-semibold text-emerald-900"><ArrowLeft size={18} /> Все статьи</a>
      </div>
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 mt-16" aria-labelledby="related-heading">
        <h2 id="related-heading" className="font-serif text-2xl font-bold mb-6">Читайте также</h2>
        <div className="grid md:grid-cols-3 gap-6">{articles.filter(item => item.slug !== article.slug).map(item => <ArticleCard key={item.slug} article={item} />)}</div>
      </section>
    </article>
  );
}
