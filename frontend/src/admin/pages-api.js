// Le CMS trie, filtre et réordonne les collections entières dans l'interface.
export async function completeList(path, fetchPage) {
  const first = await fetchPage(path);
  const rows = [...first.data];
  let page = first.page;
  const incomplete = () => new Error("Liste incomplète. Actualisez la page ou vérifiez la version du serveur.");
  if (!page) throw incomplete();
  while (page.has_more) {
    if (page.offset >= rows.length || rows.length >= first.page.total) throw incomplete();
    const [url, query] = path.split("?");
    const params = new URLSearchParams(query);
    params.set("offset", String(rows.length));
    const next = await fetchPage(url + "?" + params);
    page = next.page;
    if (page?.offset !== rows.length || page.total !== first.page.total || !next.data.length) throw incomplete();
    rows.push(...next.data);
  }
  if (rows.length !== first.page.total || new Set(rows.map(r => r.id).filter(Boolean)).size !== rows.filter(r => r.id).length) throw incomplete();
  const full = { ...first.page, limit: rows.length, has_more: false };
  return { ...first, data: rows, page: full, raw: { ...first.raw, data: rows, page: full } };
}
