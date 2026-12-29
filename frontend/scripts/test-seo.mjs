import {readFile,access} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {pages,origin} from '../src/seo.js';
const root=new URL('../dist/',import.meta.url);
let commonFooter;
const titles=new Set();
for(const path of Object.keys(pages)){
 const html=await readFile(new URL(path==='/'?'index.html':path.slice(1)+'.html',root),'utf8');
 assert.equal((html.match(/<h1[\s>]/g)||[]).length,1,path+' doit avoir un H1');
 assert.equal((html.match(/rel="canonical"/g)||[]).length,1,path+' canonique unique');
 assert(html.includes('href="'+origin+path+'"'),path+' canonique correcte');
 assert(html.includes('property="og:title"'),path+' partage social');
 if (path === '/souscrire') assert(html.includes('noindex'), path+' doit rester hors index');
 else assert(!html.includes('noindex'),path+' indexable');
 const navbar=html.match(/<header class="header".*?<\/header>/s)?.[0];
 assert(navbar,path+' navigation absente');
 const footer=html.match(/<footer class="footer".*?<\/footer>/s)?.[0];
 assert(footer,path+' pied de page absent');
 commonFooter ??= footer;
 assert.equal(footer,commonFooter,path+' pied de page différent');
 assert(!/<a [^>]*href="[^"]*[?&]trial=true/.test(html),path+' essai direct');
 if(path==='/expertises'){
  assert.equal((html.match(/aria-controls="journey-answer"/g)||[]).length,3);
  assert.equal((html.split('id="journey-answer"')[1].split("</ol>")[0].match(/<li tabindex="0"><h3>/gi)||[]).length,4);
  assert(html.includes('<span aria-current="page">Prestations</span>'));
 }
 assert.equal((navbar.match(/href="\/espace-client\/connexion"/g)||[]).length,1,path+' lien client unique');
 assert.equal((navbar.match(/href="\/"/g)||[]).length,2,path+' logo et studio vers accueil');
 assert(!navbar.includes('href="/studio"'));
 if(path==='/') {
  assert.match(navbar,/aria-current="page"[^>]*>Le studio/);
  const strip=html.match(/<nav class="service-shortcuts".*?<\/nav>/s)?.[0];
  assert.equal((strip?.match(/<a /g)||[]).length,3,'Trois prestations sans catalogue');
 }
 const title=html.match(/<title>(.*?)<\/title>/s)?.[1];assert(title && !titles.has(title),path+' titre unique');titles.add(title);
 for(const [,url] of html.matchAll(/href="(\/[^"#?]*)(?:[?#][^"]*)?"/g)){
  if(url==='/espace-client/' || url==='/espace-client/connexion') await access(new URL('../dist/espace-client.html',import.meta.url));
  else if(url.startsWith('/assets/')||url==='/favicon.svg') await access(new URL(url.slice(1),root));
  else assert(pages[url],path+' lien interne inconnu '+url);
 }
 assert(!html.includes('href="/#/'),path+' anciennes adresses');
}
const missing=await readFile(new URL('404.html',root),'utf8');assert(missing.includes('noindex,follow'));
const sitemap=await readFile(new URL('sitemap.xml',root),'utf8');assert.equal((sitemap.match(/<loc>/g)||[]).length,Object.keys(pages).filter(p=>p!=='/souscrire').length);assert(!sitemap.includes('/souscrire'));
for (const path of ['/tarifs','/comparer','/essai','/demonstration']) {
  assert(!pages[path] && !sitemap.includes(path + '</loc>'), 'Ancienne page commerciale encore indexée ' + path);
}
console.log('SEO validé : '+titles.size+' pages, H1, titres uniques, canoniques, liens, partage, sitemap et 404.');
