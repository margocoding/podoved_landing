import { renderToString } from 'react-dom/server';
import App from './App';
export { getPageMeta, pagePaths } from './lib/seo';

export function render(path: string) {
  return renderToString(<App path={path} />);
}
