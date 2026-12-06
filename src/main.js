import './styles.css';
import './v47.css';
import { cloudSync } from './lib/supabase.ts';
window.medzuCloud = cloudSync;
await import('./legacy-app.js');
await import('./v45.js');
await import('./v47-wiki.js');
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {}));
}
