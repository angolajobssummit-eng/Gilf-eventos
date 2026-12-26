// Agenda pública em HTML (para o Google e partilhas): Destaques "Angola e o Mundo" + eventos oficiais GiLF.
// Lê só dados públicos (chave anon). Rotas: /agenda, /eventos-angola, /eventos-mundo
const URL_DB = "https://sohducskrepqpsbrxwgr.supabase.co/rest/v1/";
const CHAVE = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNvaGR1Y3NrcmVwcXBzYnJ4d2dyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU0ODc5ODksImV4cCI6MjExMTA2Mzk4OX0.-YSWoI851LXBnKXKQB8FYvCFIkEdYb9mVz8fZl1Q3i0";
const SITE = "https://gilf-evento.com";
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const MES = new Intl.DateTimeFormat("pt-PT", { month: "long", year: "numeric", timeZone: "UTC" });
const DIA = new Intl.DateTimeFormat("pt-PT", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const FOTO = { Luanda: "/img/edicoes/luanda.jpg", Dubai: "/img/edicoes/dubai.jpg", Lisboa: "/img/edicoes/lisboa.jpg" };
async function get(path) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 5000);
  try { const r = await fetch(URL_DB + path, { signal: ctl.signal, headers: { apikey: CHAVE, Authorization: "Bearer " + CHAVE } }); return r.ok ? await r.json() : []; }
  catch (e) { return []; } finally { clearTimeout(t); }
}
module.exports = async (req, res) => {
  const r = String((req.query && req.query.r) || "").replace(/[^a-z]/g, "");
  const reg = r === "angola" || r === "mundo" ? r : "";
  const [D, O] = await Promise.all([
    get("v_destaques?select=*&order=inicio.asc&limit=3000" + (reg ? "&regiao=eq." + reg : "")),
    reg === "mundo" ? Promise.resolve([]) : get("v_eventos?select=id,titulo,descricao,inicio,fim,local,cidade,imagem,estado,oficial&oficial=eq.true&estado=eq.publicado&order=inicio.asc")
  ]);
  const titulo = reg === "angola" ? "Eventos em Angola e Luanda 2027" : reg === "mundo" ? "Eventos internacionais 2027: conferências, feiras e fóruns" : "Agenda de eventos 2027: Angola e o Mundo";
  const desc = (reg === "angola" ? "Conferências, feiras, fóruns, festivais e eventos de negócios em Luanda e em Angola." : reg === "mundo" ? "As principais conferências, feiras e fóruns de negócios, investimento, tecnologia e liderança no mundo." : "Agenda de eventos em Angola e no mundo: negócios, investimento, tecnologia, liderança e cultura.") + " Actualizada todos os dias pelo GiLF Eventos.";
  const ld = [];
  O.forEach((e) => ld.push({ "@type": "Event", name: e.titulo, startDate: e.inicio, endDate: e.fim || e.inicio, eventStatus: "https://schema.org/EventScheduled", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: { "@type": "Place", name: e.local || e.cidade, address: { "@type": "PostalAddress", addressLocality: e.cidade } }, image: e.imagem ? [SITE + "/" + e.imagem] : undefined,
    description: String(e.descricao || "").slice(0, 300), url: SITE + "/#/evento/" + e.id, organizer: { "@type": "Organization", name: "Luadeira Digital Angola", url: "https://www.gilf-angola.com" } }));
  D.forEach((d) => ld.push({ "@type": "Event", name: d.titulo, startDate: d.inicio, endDate: d.fim || d.inicio, eventStatus: "https://schema.org/EventScheduled", eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    location: { "@type": "Place", name: d.local || d.cidade, address: { "@type": "PostalAddress", addressLocality: d.cidade, addressCountry: d.pais } },
    image: d.imagem ? [d.imagem] : FOTO[d.cidade] ? [SITE + FOTO[d.cidade]] : undefined, description: d.resumo || d.titulo, url: d.url }));
  const grupos = {};
  D.forEach((d) => { const k = MES.format(new Date(d.inicio + "T12:00:00Z")); (grupos[k] = grupos[k] || []).push(d); });
  const card = (d) => '<li><time datetime="' + esc(d.inicio) + '">' + esc(DIA.format(new Date(d.inicio + "T12:00:00Z"))) + (d.fim && d.fim !== d.inicio ? " – " + esc(DIA.format(new Date(d.fim + "T12:00:00Z"))) : "") + "</time><div><h3>" + esc(d.titulo) + "</h3><p>" + esc([d.local, d.cidade, d.pais].filter(Boolean).join(" · ")) + "</p>" + (d.resumo ? "<p>" + esc(d.resumo) + "</p>" : "") +
    '<a href="' + SITE + '/#/destaques?q=' + encodeURIComponent(d.titulo) + '">Ver no GiLF Eventos e inscrever-me</a></div></li>';
  const nav = '<nav><a href="/agenda"' + (!reg ? ' aria-current="page"' : "") + '>Todos</a><a href="/eventos-angola"' + (reg === "angola" ? ' aria-current="page"' : "") + '>Angola</a><a href="/eventos-mundo"' + (reg === "mundo" ? ' aria-current="page"' : "") + ">Mundo</a></nav>";
  const canon = SITE + (reg ? "/eventos-" + reg : "/agenda");
  const html = '<!doctype html><html lang="pt"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    "<title>" + esc(titulo) + " · GiLF Eventos</title><meta name=\"description\" content=\"" + esc(desc) + '"><link rel="canonical" href="' + canon + '">' +
    '<meta property="og:title" content="' + esc(titulo) + '"><meta property="og:description" content="' + esc(desc) + '"><meta property="og:image" content="' + SITE + '/img/gala/hero.jpg"><meta property="og:url" content="' + canon + '"><link rel="icon" href="/img/gilf-mark.png">' +
    '<script type="application/ld+json">' + JSON.stringify({ "@context": "https://schema.org", "@graph": ld }).replace(/</g, "\\u003c") + "</script>" +
    "<style>body{margin:0;font:16px/1.6 system-ui,sans-serif;color:#1d1a14;background:#fbf8f1}header{background:#0f0c08;color:#fff;padding:40px 20px}header a{color:#e2c475}.w{max-width:960px;margin:0 auto}h1{font:700 clamp(1.8rem,4vw,2.6rem)/1.15 Georgia,serif;margin:8px 0}nav{display:flex;gap:8px;margin-top:16px}nav a{padding:8px 14px;border:1px solid #e2c475;border-radius:99px;text-decoration:none}nav a[aria-current]{background:#e2c475;color:#0f0c08}main{padding:20px}h2{font:700 1.4rem Georgia,serif;text-transform:capitalize;border-bottom:2px solid #e2c475;padding-bottom:6px;margin-top:34px}ul{list-style:none;padding:0;margin:0}li{display:grid;grid-template-columns:150px 1fr;gap:16px;padding:16px 0;border-bottom:1px solid #e7dfcc}time{font-weight:700;color:#8a6420}h3{margin:0 0 4px;font-size:1.08rem}li p{margin:0 0 4px;color:#55504a}li a{color:#0f0c08;font-weight:700}.cta{display:inline-block;margin-top:18px;background:#e2c475;color:#0f0c08;padding:12px 20px;border-radius:99px;font-weight:700;text-decoration:none}@media(max-width:600px){li{grid-template-columns:1fr;gap:4px}}</style></head><body>" +
    '<header><div class="w"><a href="/">← GiLF Eventos</a><h1>' + esc(titulo) + "</h1><p>" + esc(desc) + "</p>" + nav + '<a class="cta" href="/#/destaques">Abrir a agenda interactiva e guardar eventos</a></div></header><main class="w">' +
    (O.length ? '<h2>Eventos oficiais GiLF</h2><ul>' + O.map((e) => '<li><time datetime="' + esc(e.inicio) + '">' + esc(DIA.format(new Date(e.inicio))) + "</time><div><h3>" + esc(e.titulo) + "</h3><p>" + esc([e.local, e.cidade].filter(Boolean).join(" · ")) + '</p><a href="' + SITE + "/#/evento/" + esc(e.id) + '">Bilhetes e programa</a></div></li>').join("") + "</ul>" : "") +
    Object.keys(grupos).map((k) => "<h2>" + esc(k) + "</h2><ul>" + grupos[k].map(card).join("") + "</ul>").join("") +
    (D.length ? "" : "<p>A agenda está a ser actualizada.</p>") +
    '<p style="margin:40px 0"><a class="cta" href="/#/publicar">Publique o seu evento grátis no GiLF Eventos</a></p></main></body></html>';
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=3600, stale-while-revalidate=86400");
  res.status(200).send(html);
};
