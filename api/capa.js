// Arte oficial dos eventos externos (Destaques): lê a página oficial do evento,
// encontra a imagem de partilha (og:image / twitter:image) e serve-a com cache.
const URL_DB = "https://sohducskrepqpsbrxwgr.supabase.co/rest/v1/";
const CHAVE = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNvaGR1Y3NrcmVwcXBzYnJ4d2dyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU0ODc5ODksImV4cCI6MjExMTA2Mzk4OX0.-YSWoI851LXBnKXKQB8FYvCFIkEdYb9mVz8fZl1Q3i0";
const UA = "Mozilla/5.0 (compatible; GiLFEventosBot/1.0; +https://gilf-evento.com)";
const GENERICOS = /(^|\.)(timeanddate\.com|conferencegrid\.com|dev\.events|vendelux\.com|google\.com)$/i;
async function buscar(url, ms, extra) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, Object.assign({ signal: ctl.signal, redirect: "follow", headers: { "User-Agent": UA, Accept: "text/html,image/*;q=0.9,*/*;q=0.8" } }, extra || {})); }
  finally { clearTimeout(t); }
}
function meta(html, base) {
  const pads = [/<meta[^>]+(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image(?::src)?)["'][^>]*content=["']([^"']+)["']/i,
    /<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image(?::src)?)["']/i,
    /<link[^>]+rel=["']image_src["'][^>]*href=["']([^"']+)["']/i];
  for (const p of pads) { const m = html.match(p); if (m) { try { return new URL(m[1].replace(/&amp;/g, "&").trim(), base).href; } catch (e) {} } }
  return null;
}
function nada(res) { res.setHeader("Cache-Control", "public, s-maxage=86400"); res.status(404).send(""); }
module.exports = async (req, res) => {
  const id = parseInt((req.query && req.query.id) || "", 10);
  if (!id) return nada(res);
  try {
    const r = await buscar(URL_DB + "destaques?select=url,imagem&estado=eq.publicado&id=eq." + id, 4000, { headers: { apikey: CHAVE, Authorization: "Bearer " + CHAVE } });
    const d = r.ok ? (await r.json())[0] : null;
    if (!d) return nada(res);
    let img = d.imagem;
    if (!img) {
      const u = new URL(d.url);
      if (!/^https?:$/.test(u.protocol) || GENERICOS.test(u.hostname)) return nada(res);
      const p = await buscar(u.href, 6000);
      if (!p.ok || !/html/i.test(p.headers.get("content-type") || "")) return nada(res);
      const html = (await p.text()).slice(0, 400000);
      img = meta(html, p.url || u.href);
    }
    if (!img || !/^https?:\/\//.test(img)) return nada(res);
    const i = await buscar(img, 7000);
    const tipo = i.headers.get("content-type") || "";
    if (!i.ok || !/^image\/(jpeg|png|webp|gif|avif)/i.test(tipo)) return nada(res);
    const buf = Buffer.from(await i.arrayBuffer());
    if (buf.length < 2500 || buf.length > 6e6) return nada(res);
    res.setHeader("Content-Type", tipo);
    res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=1209600, stale-while-revalidate=2592000");
    res.status(200).send(buf);
  } catch (e) { return nada(res); }
};
