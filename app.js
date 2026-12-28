/* GiLF Eventos — interface (site público, organizadores e administração). */
(function () {
  "use strict";
  var API = window.GE_API, D = window.GE_DATA;
  var main = document.getElementById("main"), modal = document.getElementById("modal"), mBody = document.getElementById("mBody");
  var ST = { user: null, grupos: [], eventos: [], membros: {}, rsvps: {} };
  var C = {}, PEND = {};
  var P2 = function (n) { return (n < 10 ? "0" : "") + n; };

  /* ================= utilidades ================= */
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function hash(s) { var h = 0; s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
  function qsParse(s) { var o = {}; (s || "").split("&").forEach(function (kv) { if (!kv) return; var p = kv.split("="); o[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || "").replace(/\+/g, " ")); }); return o; }
  function qsBuild(o) { var a = []; Object.keys(o).forEach(function (k) { if (o[k]) a.push(encodeURIComponent(k) + "=" + encodeURIComponent(o[k])); }); return a.length ? "?" + a.join("&") : ""; }
  function copia(o) { var r = {}; Object.keys(o).forEach(function (k) { r[k] = o[k]; }); return r; }
  var MOEDA = { AOA: ["", " Kz"], EUR: ["", " €"], AED: ["", " AED"], USD: ["US$ ", ""] };
  function kz(v, m) { var x = MOEDA[m] || MOEDA.AOA; return x[0] + new Intl.NumberFormat("pt-PT", { useGrouping: "always" }).format(v).replace(/\u00a0|\u202f/g, " ") + x[1]; }
  /* Lotes: "desde"/"ate" em AAAA-MM-DD (hora de Luanda) */
  function diaMs(s) { return new Date(s + "T00:00:00+01:00").getTime(); }
  function loteAberto(t) { var n = Date.now(); return !(t.desde && n < diaMs(t.desde)) && !(t.ate && n >= diaMs(t.ate) + 864e5); }
  function bilAtivos(e) { return (e.bilhetes || []).filter(loteAberto); }
  function fDia(s) { return new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long", year: "numeric" }).format(new Date(s + "T12:00:00+01:00")); }
  function pacotes(e) {
    var B = e.bilhetes || [], vistos = {}, out = [];
    bilAtivos(e).forEach(function (t) {
      var nome = t.pacote || t.nome; if (vistos[nome]) return; vistos[nome] = 1;
      var irmaos = B.filter(function (x) { return (x.pacote || x.nome) === nome && x.preco != null; });
      var normal = irmaos.length ? Math.max.apply(null, irmaos.map(function (x) { return x.preco; })) : null;
      out.push({ nome: nome, t: t, normal: normal != null && t.preco != null && normal > t.preco ? normal : null });
    });
    return out;
  }
  function ebFim(e) { var a = bilAtivos(e).filter(function (t) { return t.ate; }).map(function (t) { return t.ate; }).sort(); return a[0] || null; }
  function viaGilf(e) { return !!(e && (e.bilheteira || e.oficial)); }
  function pagTxt(e) { var P = ST.pagamento || {}, loc = (e.moeda || "AOA") === "AOA";
    if (!viaGilf(e)) return "Pagamento directo à organização do evento, por transferência ou Multicaixa Express (os dados aparecem depois de reservar)";
    return (loc ? (P.mcx ? "Multicaixa Express ou transferência bancária para a Luadeira Digital Angola" : "Transferência bancária para o IBAN da Luadeira Digital Angola") : "Transferência bancária internacional para a Luadeira Digital Angola, no valor em " + ({ EUR: "euros", AED: "dirhams", USD: "dólares" }[e.moeda] || e.moeda)) + (e.bilheteira ? " (Bilheteira GiLF)" : ""); }
  function wa(msg, num) { return "https://wa.me/" + (num ? String(num).replace(/\D/g, "") : D.org.whatsapp) + "?text=" + encodeURIComponent(msg); }
  function toast(t, mau) { var el = document.createElement("div"); el.className = "toast" + (mau ? " toast--mau" : ""); el.setAttribute("role", "status"); el.textContent = t; document.body.appendChild(el); setTimeout(function () { el.remove(); }, mau ? 4200 : 2400); }
  function cap1(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

  var fWd = new Intl.DateTimeFormat("pt-PT", { weekday: "short" });
  var fMs = new Intl.DateTimeFormat("pt-PT", { month: "short" });
  var fLong = new Intl.DateTimeFormat("pt-PT", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  var fCurta = new Intl.DateTimeFormat("pt-PT", { day: "2-digit", month: "2-digit", year: "numeric" });
  var fHora = new Intl.DateTimeFormat("pt-PT", { hour: "2-digit", minute: "2-digit" });
  var fMesAno = new Intl.DateTimeFormat("pt-PT", { month: "long", year: "numeric" });
  function dt(s) { return new Date(s); }
  function ymd(d) { return d.getFullYear() + "-" + P2(d.getMonth() + 1) + "-" + P2(d.getDate()); }
  function hm(d) { return P2(d.getHours()) + ":" + P2(d.getMinutes()); }
  function dia0(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
  function addD(d, n) { var x = new Date(d); x.setDate(x.getDate() + n); return x; }
  var FUSO = { Dubai: "Asia/Dubai", "Abu Dhabi": "Asia/Dubai", Lisboa: "Europe/Lisbon", Porto: "Europe/Lisbon", "São Paulo": "America/Sao_Paulo" };
  function tzDe(e) { return (e && FUSO[e.cidade]) || "Africa/Luanda"; }
  function fora(e) { return !!(e && FUSO[e.cidade]); }
  function hora(d, tz) { return new Intl.DateTimeFormat("pt-PT", { hour: "2-digit", minute: "2-digit", timeZone: tz }).format(d); }
  function quando(s, tz) {
    var d = dt(s);
    if (tz) return new Intl.DateTimeFormat("pt-PT", { weekday: "short", day: "numeric", month: "short", timeZone: tz }).format(d).toUpperCase() + " · " + hora(d, tz) + (tz !== "Africa/Luanda" ? " (HORA LOCAL)" : "");
    var diff = Math.round((dia0(d) - dia0(new Date())) / 864e5);
    var dia = diff === 0 ? "Hoje" : diff === 1 ? "Amanhã" : fWd.format(d) + ", " + d.getDate() + " de " + fMs.format(d);
    return (dia + " · " + fHora.format(d)).toUpperCase();
  }
  function haQuanto(s) { var m = Math.round((Date.now() - dt(s)) / 6e4); return m < 1 ? "agora" : m < 60 ? "há " + m + " min" : m < 1440 ? "há " + Math.round(m / 60) + " h" : fCurta.format(dt(s)); }

  /* ================= ícones e imagens ================= */
  var PATH = {
    investimento: "M3 17l6-6 4 4 8-8M15 7h6v6", lideranca: "M5 21V4M5 4h12l-2.5 4L17 12H5", digital: "M4 5h16v11H4zM2 20h20M10 16v4M14 16v4",
    empreendedorismo: "M5 15c-1.5 1.5-2 4-2 6 2 0 4.5-.5 6-2M9 15l-3-3c2-6 7-9 14-9 0 7-3 12-9 14zM15 9h.01", mulheres: "M12 13a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 13v8M8.5 17.5h7",
    jovens: "M2 9l10-5 10 5-10 5zM6 11v5c3 2.5 9 2.5 12 0v-5M22 9v6", networking: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3",
    agro: "M5 19C5 10 10 5 20 4c-1 10-6 15-15 15zM5 19l7-7", cultura: "M12 3a9 9 0 1 0 0 18c1 0 1.5-.8 1.5-1.5 0-1.2-1-1.5-1-2.5s1-1.5 2-1.5H17a4 4 0 0 0 4-4c0-4.4-4-8.5-9-8.5zM7.5 11.5h.01M10 7.5h.01M15 7.5h.01",
    saude: "M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z",
    home: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
    user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6 8-6s8 2 8 6",
    search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5", cal: "M4 6h16v15H4zM4 10h16M8 3v4M16 3v4", clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
    pin: "M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z", video: "M3 7h12v10H3zM15 10l6-3v10l-6-3",
    users: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4-6.3", ticket: "M3 8V6h18v2a2 2 0 0 0 0 4v2H3v-2a2 2 0 0 0 0-4zM3 14v4h18v-4",
    share: "M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 22a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM8.6 13.5l6.8 4M15.4 6.5l-6.8 4",
    check: "M5 12.5l4.5 4.5L19 7.5", plus: "M12 5v14M5 12h14", left: "M15 6l-6 6 6 6", right: "M9 6l6 6-6 6", star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z",
    award: "M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8.5 14l-1.5 7 5-3 5 3-1.5-7", edit: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4", trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
    shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z", qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z",
    download: "M12 4v11M7 10l5 5 5-5M4 20h16", list: "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"
  };
  function ic(n, cls) { return '<svg class="' + (cls || "ic") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (PATH[n] || PATH.users) + '"/></svg>'; }
  var CORES = { investimento: ["#0d5446", "#22a07c"], lideranca: ["#7d0f14", "#e0383e"], digital: ["#1a2766", "#4466e0"], empreendedorismo: ["#8a4300", "#f08c1c"], mulheres: ["#6a1650", "#d2489a"], jovens: ["#0b5868", "#1ab0c4"], networking: ["#38246a", "#8462e0"], agro: ["#2d5710", "#72b236"], cultura: ["#8b2600", "#f0612f"], saude: ["#0a5636", "#31c278"] };
  var OPT = /(^|\.)gilf-evento\.com$/.test(location.hostname);
  function im(u, w) { if (!u || !OPT || /^data:|\.svg$/.test(u)) return u; return "/_vercel/image?url=" + encodeURIComponent(u.charAt(0) === "/" ? u : "/" + u.replace(/^\.\//, "")) + "&w=" + (w || 640) + "&q=70"; }
  function imgTag(u, w, alt, extra) { return '<img src="' + esc(im(u, w)) + '" data-o="' + esc(u) + '" alt="' + esc(alt || "") + '" loading="lazy" decoding="async" onerror="if(this.dataset.o){this.src=this.dataset.o;this.removeAttribute(\'data-o\')}else{this.remove()}"' + (extra || "") + ">"; }
  function cores(c) { return CORES[c] || CORES.lideranca; }
  function capa(cat, seed, oficial, img, cidade) {
    if (img) return '<div class="cover cover--img">' + imgTag(img, 640, "") + (cidade ? '<span class="cover__c">' + esc(cidade) + "</span>" : "") + "</div>";
    if (oficial) return '<div class="cover cover--gilf"><img src="img/gilf-mark.png" alt=""></div>';
    var c = cores(cat), h = hash(seed), circ = "";
    for (var i = 0; i < 4; i++) circ += '<circle cx="' + ((h >> (i * 3)) % 400) + '" cy="' + ((h >> (i * 4 + 1)) % 225) + '" r="' + (30 + ((h >> (i * 2)) % 90)) + '" fill="#fff" opacity="' + (0.05 + (i % 3) * 0.04) + '"/>';
    circ += '<path d="M0 ' + (150 + h % 50) + " Q 120 " + (110 + h % 60) + " 220 " + (165 + h % 30) + " T 400 " + (140 + h % 40) + ' V225 H0z" fill="#000" opacity=".12"/>';
    return '<div class="cover" style="--c1:' + c[0] + ";--c2:" + c[1] + ";--a:" + (100 + h % 80) + 'deg"><svg class="art" viewBox="0 0 400 225" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + circ + '</svg><svg class="cic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + (PATH[cat] || PATH.users) + '"/></svg></div>';
  }
  function iniciais(n) { var p = String(n || "?").trim().split(/\s+/); return (p[0].charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : "")).toUpperCase(); }
  function av(nome, cls) { return '<span class="av ' + (cls || "") + '" style="--h:' + (hash(nome) % 360) + '" title="' + esc(nome) + '">' + esc(iniciais(nome)) + "</span>"; }

  /* ================= estado ================= */
  function grupo(id) { return byId(ST.grupos, id); }
  function evento(id) { return byId(ST.eventos, id); }
  function cat(id) { return byId(D.categorias, id) || { id: id, nome: id || "" }; }
  function isAdmin() { return !!(ST.user && ST.user.papel === "admin"); }
  function souOrg(gid) { return isAdmin() || ST.membros[gid] === "organizador"; }
  function souMembro(gid) { return !!ST.membros[gid]; }
  function rsvp(eid) { return ST.rsvps[eid] || null; }
  function vou(eid) { var r = rsvp(eid); return !!(r && r.estado === "confirmado"); }
  function cheio(e) { return e.nConfirmados >= e.vagas; }
  function catEvento(e) { var g = grupo(e.grupo); return g ? g.categoria : "networking"; }
  function precoTxt(e) {
    var b = bilAtivos(e);
    if ((e.bilhetes || []).length) {
      var num = b.map(function (x) { return x.preco; }).filter(function (v) { return v != null; });
      if (!num.length) return "Sob consulta";
      var mn = Math.min.apply(null, num), mx = Math.max.apply(null, num);
      if (mx === 0) return "Gratuito";
      if (mn === mx) return kz(mn, e.moeda);
      return mn === 0 ? "Grátis a " + kz(mx, e.moeda) : "Desde " + kz(mn, e.moeda);
    }
    return e.preco == null ? (e.precoTexto || "Ver condições") : e.preco === 0 ? "Gratuito" : kz(e.preco, e.moeda);
  }
  function ePago(e) { var b = e.bilhetes || []; return b.length ? b.some(function (x) { return x.preco !== 0; }) : e.preco !== 0; }
  function restante(e, t) { return t.lotacao == null ? null : Math.max(0, t.lotacao - ((e.vendidos || {})[t.nome] || 0)); }
  function precoBil(t, e) { return t.preco == null ? "Sob consulta" : t.preco === 0 ? "Grátis" : kz(t.preco, e && e.moeda); }
  function slugJs(s2) { return String(s2).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "bilhete"; }
  function kzCurto(v) { return v >= 1e6 ? (v / 1e6).toLocaleString("pt-PT", { maximumFractionDigits: 1 }) + " M" : v >= 1e3 ? Math.round(v / 1e3) + " mil" : String(v); }
  function lugarTxt(e) { return e.formato === "online" ? "Evento online" : [e.endereco, e.cidade && e.cidade !== e.endereco ? e.cidade : ""].filter(Boolean).join(", ") || "A confirmar"; }
  function futuro(e) { return dt(e.fim || e.inicio).getTime() >= Date.now(); }
  function porData(a, b) { return dt(a.inicio) - dt(b.inicio); }
  function visivel(e) { return e.estado === "publicado" || e.estado === "cancelado"; }
  function proximos() { return ST.eventos.filter(function (e) { var g = grupo(e.grupo); return futuro(e) && e.estado === "publicado" && g && g.estado === "aprovado"; }).sort(porData); }
  function pontos() {
    var p = 0; Object.keys(ST.rsvps).forEach(function (k) { p += ST.rsvps[k].estado === "confirmado" ? 10 : 2; });
    Object.keys(ST.membros).forEach(function (k) { p += ST.membros[k] === "organizador" ? 30 : 5; });
    if (ST.user && ST.user.cargo && ST.user.cidade) p += 10; return p;
  }

  var CK = "ge:cache:v1";
  function guardarCache() { try { if (!API.live) return; localStorage.setItem(CK, JSON.stringify({ t: Date.now(), st: ST, dest: Array.isArray(C.dest) ? C.dest : null })); } catch (e) {} }
  function lerCache() { try { var c = JSON.parse(localStorage.getItem(CK) || "null"); return c && Date.now() - c.t < 3 * 864e5 ? c : null; } catch (e) { return null; } }
  async function carregar() { try { ST = await API.boot(); guardarCache(); } catch (e) { toast("Não foi possível carregar: " + e.message, true); } }
  function need(key, fn) {
    if (Object.prototype.hasOwnProperty.call(C, key)) return C[key];
    if (!PEND[key]) {
      PEND[key] = 1; var rota = location.hash;
      fn().then(function (v) { C[key] = v; }, function (e) { C[key] = { erro: e.message }; }).then(function () { delete PEND[key]; if (location.hash === rota && modal.hidden) render(); });
    }
    return undefined;
  }
  function limpar(pref) { Object.keys(C).forEach(function (k) { if (!pref || k.indexOf(pref) === 0) delete C[k]; }); }
  async function acao(fn, msg, prefs) {
    document.body.classList.add("busy");
    try { var r = await fn(); (prefs || []).forEach(limpar); await carregar(); desenharTopo(); render(); if (msg) toast(msg); return r; }
    catch (e) { toast(e.message, true); throw e; }
    finally { document.body.classList.remove("busy"); }
  }
  function carregando() { return '<div class="loading" aria-live="polite"><span></span>A carregar…</div>'; }
  function falhou(v) { return v && v.erro ? '<div class="empty">' + esc(v.erro) + "</div>" : ""; }

  /* ================= componentes ================= */
  function cardEvento(e) {
    var g = grupo(e.grupo) || {}, r = rsvp(e.id);
    var badges = (e.oficial ? '<span class="badge badge--gold">Evento oficial</span>' : e.patrocinado ? '<span class="badge badge--gold">Patrocinado</span>' : "") + (e.bilheteira ? '<span class="badge badge--ok">Bilheteira GiLF</span>' : "") + (e.formato === "online" ? '<span class="badge">' + ic("video") + "Online</span>" : "") +
      (e.estado === "cancelado" ? '<span class="badge badge--brand">Cancelado</span>' : r ? (r.estado === "confirmado" ? '<span class="badge badge--ok">' + ic("check") + "Vai</span>" : '<span class="badge">Lista de espera</span>') : cheio(e) ? '<span class="badge badge--brand">Esgotado</span>' : "");
    return '<a class="ecard" href="#/evento/' + e.id + '"><div class="ratio">' + capa(catEvento(e), e.id, e.oficial, e.imagem, e.imagem ? e.cidade : '') + '<div class="badges">' + badges + "</div></div>" +
      '<div><div class="when">' + esc(quando(e.inicio, tzDe(e))) + "</div><h3>" + esc(e.titulo) + '</h3><div class="by">' + esc(g.nome || "") + "</div></div>" +
      '<div class="row">' + ic("users") + "<span>" + e.nConfirmados + ' participantes</span><span class="dot">' + esc(precoTxt(e)) + "</span></div></a>";
  }
  function itemEvento(e) {
    var g = grupo(e.grupo) || {};
    return '<a class="ritem" href="#/evento/' + e.id + '"><div class="ratio">' + capa(catEvento(e), e.id, e.oficial, e.imagem, e.imagem ? e.cidade : '') + "</div><div>" +
      '<div class="when">' + esc(quando(e.inicio, tzDe(e))) + "</div><h3>" + esc(e.titulo) + '</h3><div class="by">' + esc(g.nome || "") + " · " + esc(lugarTxt(e)) + "</div>" +
      '<div class="row" style="margin-top:8px">' + (e.oficial ? '<span class="badge badge--gold">Oficial</span>' : "") + (e.formato === "online" ? '<span class="badge badge--teal">Online</span>' : "") +
      (e.estado === "cancelado" ? '<span class="badge badge--brand">Cancelado</span>' : e.estado === "rascunho" ? '<span class="badge badge--line">Rascunho</span>' : vou(e.id) ? '<span class="badge badge--ok">Vai</span>' : cheio(e) ? '<span class="badge badge--brand">Esgotado</span>' : "") +
      "<span>" + e.nConfirmados + ' participantes</span><span class="dot hide-s">' + esc(precoTxt(e)) + "</span></div></div></a>";
  }
  function cardGrupo(g) {
    var n = proximos().filter(function (e) { return e.grupo === g.id; }).length;
    var tag = g.estado !== "aprovado" ? '<span class="badge badge--gold">' + (g.estado === "pendente" ? "Em análise" : "Rejeitado") + "</span>" : ST.membros[g.id] === "organizador" ? '<span class="badge badge--gold">Organizador</span>' : "";
    if (g.pro) tag = '<span class="badge badge--ok">' + ic("check") + "Pro</span>" + tag;
    return '<a class="gcard" href="#/grupo/' + g.id + '"><div class="ratio">' + capa(g.categoria, g.id) + (tag ? '<div class="badges">' + tag + "</div>" : "") + "</div>" +
      "<div><h3>" + esc(g.nome) + '</h3><div class="by">' + esc(g.cidade) + "</div></div>" +
      '<div class="row"><span>' + g.nMembros + ' membros</span><span class="dot">' + (n ? n + (n === 1 ? " evento" : " eventos") : "Sem eventos marcados") + "</span>" + (souMembro(g.id) && ST.membros[g.id] !== "organizador" ? '<span class="badge badge--ok">Membro</span>' : "") + "</div></a>";
  }
  function grade(items, cls) { return items.length ? '<div class="grid ' + (cls || "") + '">' + items.join("") + "</div>" : '<div class="empty">Nada para mostrar aqui.</div>'; }

  /* ================= GiLF oficial: edições, bilhetes por lotes, contagem ================= */
  function oficiais() { return proximos().filter(function (e) { return e.oficial && e.estado === "publicado"; }).sort(porData); }
  function temaDe(e) { var m = /·\s*([^.\n]+)\./.exec(e.descricao || ""); return m ? m[1] : ""; }
  function cdHTML(iso, rot) {
    return '<div class="cd" data-cd="' + esc(iso) + '" aria-label="Contagem decrescente">' + (rot ? '<span class="cd__r">' + esc(rot) + "</span>" : "") +
      ["dias", "horas", "min", "seg"].map(function (u) { return '<span class="cd__u"><b>--</b><small>' + u + "</small></span>"; }).join("") + "</div>";
  }
  function tickCd() {
    document.querySelectorAll("[data-cd]").forEach(function (el) {
      var ms = Math.max(0, new Date(el.getAttribute("data-cd")).getTime() - Date.now()), v = [Math.floor(ms / 864e5), Math.floor(ms / 36e5) % 24, Math.floor(ms / 6e4) % 60, Math.floor(ms / 1e3) % 60];
      el.querySelectorAll(".cd__u b").forEach(function (b, i) { b.textContent = i ? P2(v[i]) : v[i]; });
    });
  }
  setInterval(tickCd, 1000);
  function tiersHTML(ev) {
    var L = Array.isArray(ev) ? ev : [ev], P = [];
    L.forEach(function (x) { pacotes(x).forEach(function (p) { p.e = x; P.push(p); }); });
    if (!P.length) return '<div class="empty">Bilhetes brevemente à venda.</div>';
    return '<div class="tiers">' + P.map(function (p) {
      var e = p.e, fechado = !futuro(e) || e.estado !== "publicado", t = p.t, pct = p.normal && t.preco ? Math.round(100 - t.preco * 100 / p.normal) : 0, top = /completo/i.test(p.nome), rest = restante(e, t);
      return '<div class="tier' + (top ? " tier--top" : "") + '">' + (top ? '<span class="tier__flag">Mais procurado</span>' : "") +
        '<span class="tier__lote">' + esc(t.lote || "Bilhete") + "</span><h3>" + esc(p.nome) + "</h3>" +
        '<div class="tier__p">' + (p.normal ? "<s>" + esc(kz(p.normal, e.moeda)) + "</s>" : "") + "<b>" + esc(precoBil(t, e)) + "</b>" + (pct ? '<span class="tier__save">Poupa ' + pct + "%</span>" : "") + "</div>" +
        (t.descricao ? "<p>" + esc(t.descricao) + "</p>" : "") +
        (t.ate ? '<div class="tier__ate">' + ic("clock") + " Preço válido até " + esc(fDia(t.ate)) + "</div>" : "") +
        (rest === 0 ? '<button class="btn btn--block" disabled>Esgotado</button>' : fechado ? "" : '<button class="btn ' + (top ? "btn--gold" : "btn--dark") + ' btn--block" type="button" data-act="participar" data-id="' + e.id + '" data-tipo="' + esc(t.id) + '">Comprar</button>') + "</div>";
    }).join("") + "</div>";
  }
  function ehGala(e) { return /^gala-/.test(e.id) || /gala/i.test(e.titulo.split("—")[0]); }
  function irmaos(e) { var dia = ymd(dt(e.inicio)); return oficiais().filter(function (x) { return x.id !== e.id && x.cidade === e.cidade && ymd(dt(x.inicio)) === dia; }); }
  function edicoes() {
    var M = {}, out = [];
    oficiais().forEach(function (e) { var k = e.cidade + "|" + ymd(dt(e.inicio)); if (!M[k]) { M[k] = { cidade: e.cidade, data: e.inicio, ev: [], img: "" }; out.push(M[k]); } M[k].ev.push(e); M[k].img = M[k].img || e.imagem; });
    out.forEach(function (g) { g.ev.sort(porData); g.forum = g.ev.filter(function (x) { return !ehGala(x); })[0]; g.gala = g.ev.filter(ehGala)[0]; });
    return out;
  }
  function difLuanda(e) {
    if (!fora(e)) return 0; var tz = tzDe(e), d = dt(e.inicio);
    var h = function (z) { var p = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: z }).format(d).split(":"); return +p[0] * 60 + +p[1]; };
    var x = h(tz) - h("Africa/Luanda"); if (x > 720) x -= 1440; if (x < -720) x += 1440; return x;
  }
  function hLu(hm2, dif) { var p = hm2.split(":"), m = (+p[0] * 60 + +p[1] - dif + 1440) % 1440; return P2(Math.floor(m / 60)) + "h" + P2(m % 60); }
  function hh(x) { return String(x || "").replace(":", "h"); }
  function dataLocal(e) { return cap1(new Intl.DateTimeFormat("pt-PT", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: tzDe(e) }).format(dt(e.inicio))); }
  function horasLocal(e) { return hora(dt(e.inicio), tzDe(e)).replace(":", "h") + " – " + hora(dt(e.fim || e.inicio), tzDe(e)).replace(":", "h"); }
  var TIPO_PROG = { keynote: "Keynote", guest: "Guest speakers", talk: "GiLF Talks", pausa: "Pausa", premios: "Prémios", jantar: "Jantar", musica: "Música", networking: "Networking", sessao: "", honra: "Protocolo", memoria: "Homenagem" };
  function programaHTML(e) {
    var P = e.programa || []; if (!P.length) return "";
    var dif = difLuanda(e), tz = tzDe(e);
    return '<div class="pgm" id="programa"><div class="pgm__h"><h2>Programa e horários</h2><span class="small">' + esc(dataLocal(e)) + (fora(e) ? " · hora local de " + esc(e.cidade) : " · hora de Luanda") + "</span></div>" +
      '<ol class="pgm__l">' + P.map(function (x) {
        return '<li class="pgm__i pgm__i--' + esc(x.tipo || "sessao") + '"><div class="pgm__t"><b>' + esc(hh(x.h)) + "</b>" + (x.f ? "<small>até " + esc(hh(x.f)) + "</small>" : "") + (dif ? '<em title="Hora de Luanda">Luanda ' + esc(hLu(x.h, dif)) + "</em>" : "") + "</div>" +
          '<div class="pgm__c">' + (TIPO_PROG[x.tipo] ? '<span class="pgm__k">' + esc(TIPO_PROG[x.tipo]) + "</span>" : "") + "<h3>" + esc(x.t) + "</h3>" + (x.d ? "<p>" + esc(x.d) + "</p>" : "") + "</div></li>";
      }).join("") + "</ol>" +
      '<p class="small pgm__n">Horários indicativos, com base no formato da edição de 2026. Oradores, distinguidos e programa detalhado a anunciar.' + (dif ? " Diferença para Luanda: " + (dif > 0 ? "+" : "−") + Math.abs(dif / 60) + "h." : "") + "</p></div>";
  }
  function desdeHTML(e) {
    var P = pacotes(e).filter(function (p) { return p.t.preco != null; }); if (!P.length) return "";
    var m = P.reduce(function (a, b) { return b.t.preco < a.t.preco ? b : a; });
    return '<div class="desde"><small>Desde</small>' + (m.normal ? "<s>" + esc(kz(m.normal, e.moeda)) + "</s>" : "") + "<b>" + esc(kz(m.t.preco, e.moeda)) + "</b></div>";
  }
  function pgGilf() { main.innerHTML = blocoGilf() || '<div class="wrap wiz"><h1>GiLF</h1><p>Sem edições publicadas.</p></div>'; }
  function blocoGilf(logado) {
    var O = oficiais(); if (!O.length) return "";
    var ED = edicoes(), prox = O[0], cid = ED.map(function (g) { return g.cidade; }), eb = ebFim(prox), ano = dt(prox.inicio).getFullYear();
    var fotos = ["certificados", "entrega-premio", "cef-tanzy-1", "passadeira-5", "grupo-omatapalo", "nadia-evora", "momento-musical", "passadeira-2"];
    return '<section class="lux" style="--bg:url(img/gala/hero.jpg)"><div class="wrap lux__in"><div class="lux__txt">' +
        '<span class="lux__k">GiLF ' + ano + " · " + ED.length + " edições · " + ED.length + " países</span>" +
        "<h1>Conectando Angola ao <em>Mundo.</em></h1>" +
        '<p class="lux__lead">Fórum Global de Investimento e Liderança às 10h00 e Gala Prémios Líderes Angola Global às 19h00. Inspirando lideranças, gerando impacto: ' + esc(cid.join(" · ")) + ".</p>" +
        '<div class="lux__next"><span>Próxima edição: <b>' + esc(prox.cidade) + "</b> · " + esc(cap1(new Intl.DateTimeFormat("pt-PT", { day: "numeric", month: "long", year: "numeric" }).format(dt(prox.inicio)))) + "</span>" + cdHTML(prox.inicio) + "</div>" +
        '<div class="lux__btns"><a class="btn btn--gold btn--lg" href="#/evento/' + prox.id + '">' + (eb ? "Comprar bilhete · Early Bird −50%" : "Comprar bilhete") + '</a><a class="btn btn--ghost btn--lg" href="#" data-scroll="edicoes">Ver as ' + ED.length + " edições</a></div>" +
      "</div></div></section>" +
      '<section class="lsec" id="edicoes"><div class="wrap"><div class="lhead"><span class="lux__k">O GiLF pelo mundo</span><h2>' + ED.length + " edições, " + ED.length + " países, uma só liderança</h2><p>Em cada cidade, no mesmo dia: Fórum às 10h00 e Gala Prémios Líderes Angola Global às 19h00 (hora local). Quem compra no 1.º lote paga metade.</p></div>" +
        '<div class="eds">' + ED.map(function (g, i) {
          var e0 = g.ev[0], f = ebFim(e0), linha = function (e, nome) { return e ? '<a class="ed__ev" href="#/evento/' + e.id + '"><span class="ed__h">' + esc(hora(dt(e.inicio), tzDe(e)).replace(":", "h")) + "</span><span class=\"ed__en\"><b>" + esc(nome) + "</b><small>" + esc(horasLocal(e)) + (fora(e) ? " · hora local" : "") + "</small></span>" + desdeHTML(e) + "</a>" : ""; };
          return '<article class="ed"><div class="ed__img"' + (g.img ? ' style="background-image:url(' + esc(g.img) + ')"' : "") + '><span class="ed__n">Edição ' + (i + 1) + "</span></div>" +
            '<div class="ed__b"><h3>' + esc(g.cidade) + '</h3><div class="ed__d">' + esc(dataLocal(e0)) + "</div>" + (temaDe(e0) ? '<div class="ed__t">' + esc(temaDe(e0)) + "</div>" : "") +
            '<div class="ed__evs">' + linha(g.forum, "Fórum Global de Investimento e Liderança") + linha(g.gala, "Gala Prémios Líderes Angola Global") + "</div>" +
            (f ? '<div class="ed__eb">Early Bird −50% até ' + esc(fDia(f)) + "</div>" : "") + "</div></article>";
        }).join("") + "</div></div></section>" +
      '<section class="lsec lsec--dark" id="bilhetes"><div class="wrap"><div class="lhead"><span class="lux__k">Bilhetes e pacotes</span><h2>Escolha a sua experiência</h2><p>Bilhetes por lotes: o 1.º lote (Early Bird) custa metade do preço normal e termina na data indicada.</p></div>' +
        '<div class="ltabs" role="tablist">' + ED.map(function (g, i) { return '<button type="button" role="tab" data-act="tier-tab" data-id="ed' + i + '" aria-selected="' + (i === 0) + '">' + esc(g.cidade) + "</button>"; }).join("") + "</div>" +
        ED.map(function (g, i) { return '<div data-tiers="ed' + i + '"' + (i ? " hidden" : "") + ">" + tiersHTML(g.ev) + "</div>"; }).join("") + "</div></section>" +
      '<section class="lsec"><div class="wrap"><div class="lhead"><span class="lux__k">GiLF Angola 2026 · Hotel EPIC SANA, Luanda</span><h2>A última edição em números</h2></div>' +
        '<div class="nums">' + [["7", "painéis"], ["28", "oradores"], ["7", "moderadores"], ["70", "figuras distinguidas"], ["30", "instituições distinguidas"]].map(function (n) { return "<div><b>" + n[0] + "</b><span>" + n[1] + "</span></div>"; }).join("") + "</div>" +
        '<div class="strip">' + fotos.map(function (f) { return '<img src="img/gala/' + f + '-p.jpg" alt="Gala Prémios Líderes Angola 2026" loading="lazy">'; }).join("") + "</div>" +
        '<p style="text-align:center;margin-top:18px"><a class="link" href="https://www.gilf-angola.com/galeria.html" target="_blank" rel="noopener">Ver a galeria da Gala 2026 ›</a></p></div></section>' +
      '<section class="lsec" style="padding-top:0"><div class="wrap"><div class="lband"><div><span class="lux__k">Patrocínio e mesas corporativas</span><h2>Coloque a sua marca no palco do GiLF</h2><p>Pacotes de patrocínio por edição ou para as ' + ED.length + " edições: palco, convites VIP, mesa na Gala e presença em todos os canais do GiLF.</p></div>" +
        '<div class="lux__btns"><a class="btn btn--gold btn--lg" target="_blank" rel="noopener" href="' + wa("Olá! Quero patrocinar o GiLF " + ano + " (" + cid.join(", ") + ").") + '">Quero patrocinar</a><a class="btn btn--ghost btn--lg" href="https://www.gilf-angola.com/indicacoes.html" target="_blank" rel="noopener">Indicar um líder</a></div></div></div></section>';
  }
  function promo() {
    var el = document.getElementById("promo"); if (!el) return;
    var O = oficiais().filter(function (e) { return ebFim(e); }); if (!O.length) { el.hidden = true; return; }
    var e = O[0]; el.hidden = false;
    el.innerHTML = '<div class="wrap promo__in"><span><b>Early Bird −50%</b> · GiLF ' + esc(e.cidade) + " até " + esc(fDia(ebFim(e))) + '</span><a href="#/evento/' + e.id + '">Comprar bilhete ›</a></div>';
  }

  /* ================= Destaques: Angola e o Mundo (eventos de terceiros) ================= */
  var fDd = new Intl.DateTimeFormat("pt-PT", { day: "2-digit", timeZone: "UTC" }), fDm = new Intl.DateTimeFormat("pt-PT", { month: "short", timeZone: "UTC" }), fDl = new Intl.DateTimeFormat("pt-PT", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  function dD(s) { return new Date(s + "T00:00:00Z"); }
  function destaquesTodos() { var L = need("dest", API.destaques); return Array.isArray(L) ? L : L; }
  function interesses() { if (!ST.user) return []; var L = need("dest:meus", API.meusInteresses); return Array.isArray(L) ? L : []; }
  var DMAP = {};
  function capaDest(d) {
    var img = d.imagem || "/api/capa?v=3&id=" + d.id, k = cores(d.categoria);
    var data = '<div class="dcard__d" style="--c1:' + k[0] + ";--c2:" + k[1] + '"><b>' + esc(fDd.format(dD(d.inicio))) + "</b><span>" + esc(fDm.format(dD(d.inicio)).replace(".", "")) + "</span></div>";
    return '<div class="dcard__cov">' + (img ? imgTag(img, 640, d.titulo) : "") +
      capa(d.categoria, d.titulo) + data + '<span class="dcard__city">' + esc(d.cidade || "") + "</span></div>";
  }
  function cardDestaque(d, meus) {
    DMAP[d.id] = d;
    var quer = meus.indexOf(d.id) >= 0;
    return '<article class="dcard">' + capaDest(d) +
      '<div class="dcard__b"><div class="dcard__k">' + esc(cat(d.categoria).nome || "Evento") + " · " + esc([d.cidade, d.pais].filter(Boolean).join(", ")) + "</div>" +
      "<h3>" + esc(d.titulo) + "</h3>" +
      '<div class="small">' + esc(cap1(fDl.format(dD(d.inicio)))) + (d.fim && d.fim !== d.inicio ? " a " + esc(fDl.format(dD(d.fim))) : "") + (d.hora ? " · " + esc(d.hora) : "") + (d.local ? " · " + esc(d.local) : "") + "</div>" +
      (d.resumo ? '<p class="dcard__r">' + esc(d.resumo) + "</p>" : "") +
      '<div class="dcard__a"><button class="btn btn--dark btn--sm" type="button" data-act="dlink" data-id="' + d.id + '">Detalhes e inscrição ↗</button>' +
        '<button class="btn btn--sm ' + (quer ? "btn--ok" : "btn--line") + '" type="button" data-act="interesse" data-id="' + d.id + '" data-q="' + (quer ? 0 : 1) + '">' + (quer ? ic("check") + " Tenho interesse" : ic("star") + " Tenho interesse") + "</button>" +
        (d.n_interesses ? '<span class="small">' + d.n_interesses + (d.n_interesses === 1 ? " interessado" : " interessados") + "</span>" : "") +
      '</div><div class="dcard__f">Fonte: ' + esc(d.fonte || "") + "</div></div></article>";
  }
  function abrirLinkDest(d) {
    abrir('<div style="text-align:center"><div class="dcard__k" style="justify-content:center">' + esc(cat(d.categoria).nome || "Evento") + " · " + esc(d.cidade || "") + '</div><h2 id="mTitle" style="margin:6px 0 8px">' + esc(d.titulo) + "</h2>" +
      '<p class="small">' + esc(cap1(fDl.format(dD(d.inicio)))) + (d.local ? " · " + esc(d.local) : "") + '</p><p>Guardámos este evento nos seus interesses. A inscrição e os bilhetes são geridos pelo organizador, na página oficial.</p>' +
      '<a class="btn btn--lg btn--block" href="' + esc(d.url) + '" target="_blank" rel="noopener nofollow" data-clique="' + d.id + '">Abrir página oficial ↗</a>' +
      '<p class="small" style="margin:12px 0 0">É o organizador? <a class="linkbtn" href="#/publicar" data-close>Publique a página oficial no GiLF Eventos, com bilhetes e destaque</a></p></div>');
  }
  function pgDestaques(q) {
    var L = destaquesTodos(), meus = interesses(), reg = q.r || "", f = (q.q || "").toLowerCase(), c = q.cat || "", mes = q.mes || "";
    var lista = Array.isArray(L) ? L.filter(function (d) {
      return (!reg || d.regiao === reg) && (!c || d.categoria === c) && (!mes || d.inicio.slice(0, 7) === mes) &&
        (!f || (d.titulo + " " + d.cidade + " " + d.pais + " " + d.local + " " + d.resumo).toLowerCase().indexOf(f) >= 0);
    }) : [];
    var meses = Array.isArray(L) ? L.map(function (d) { return d.inicio.slice(0, 7); }).filter(function (m, i, a) { return a.indexOf(m) === i; }) : [];
    var nA = Array.isArray(L) ? L.filter(function (d) { return d.regiao === "angola"; }).length : 0, nM = Array.isArray(L) ? L.length - nA : 0;
    var lim = +(q.n || 60);
    var u = function (o) { var x = copia(q); Object.keys(o).forEach(function (k) { x[k] = o[k]; }); delete x.n; return "#/destaques" + qsBuild(x); };
    main.innerHTML = '<section class="lux lux--d" style="--bg:url(img/gala/hero2.jpg)"><div class="wrap lux__in lux__in--ev"><div class="lux__txt"><span class="lux__k">Agenda · actualizada todos os dias</span>' +
        "<h1>Destaques de eventos: <em>Angola e o Mundo</em></h1>" +
        '<p class="lux__lead">Conferências, fóruns, feiras, cultura e networking em Luanda, em Angola e no mundo. Cada evento leva à página onde se fazem as inscrições. Marque «Tenho interesse» para receber novidades e encontrar outros participantes.</p>' +
        '<div class="lux__btns"><a class="btn btn--gold btn--lg" href="' + u({ r: "angola" }) + '">Angola (' + nA + ')</a><a class="btn btn--ghost btn--lg" href="' + u({ r: "mundo" }) + '">Mundo (' + nM + ')</a><button class="btn btn--ghost btn--lg" type="button" data-act="sugerir">' + ic("plus") + " Sugerir evento</button></div></div></div></section>" +
      '<section class="sec"><div class="wrap">' +
        '<div class="filters dfil"><input id="dQ" type="search" placeholder="Procurar evento, cidade, país…" value="' + esc(q.q || "") + '" aria-label="Procurar">' +
          '<select id="dR" aria-label="Região"><option value="">Angola e o Mundo</option><option value="angola"' + (reg === "angola" ? " selected" : "") + '>Angola</option><option value="mundo"' + (reg === "mundo" ? " selected" : "") + ">Mundo</option></select>" +
          '<select id="dC" aria-label="Categoria"><option value="">Todas as categorias</option>' + D.categorias.map(function (x) { return '<option value="' + x.id + '"' + (c === x.id ? " selected" : "") + ">" + esc(x.nome) + "</option>"; }).join("") + "</select>" +
          '<select id="dM" aria-label="Mês"><option value="">Todos os meses</option>' + meses.map(function (m) { return '<option value="' + m + '"' + (mes === m ? " selected" : "") + ">" + esc(cap1(fMesAno.format(new Date(m + "-15T12:00:00Z")))) + "</option>"; }).join("") + "</select></div>" +
        (L === undefined ? carregando() : falhou(L) || (lista.length ? anuncioPara(q.r || "", q.cat || "") + '<p class="small" style="margin:0 0 14px">' + lista.length + (lista.length === 1 ? " evento" : " eventos") + '</p><div class="dlist">' + lista.slice(0, lim).map(function (d) { return cardDestaque(d, meus); }).join("") + "</div>" +
          (lista.length > lim ? '<p style="text-align:center;margin-top:22px"><a class="btn btn--line" href="' + u({}) + (qsBuild(q) ? "&" : "?") + "n=" + (lim + 60) + '">Ver mais eventos</a></p>' : "")
          : '<div class="empty">Nenhum evento com estes filtros. <button class="linkbtn" type="button" data-act="sugerir">Sugira um evento</button>.</div>')) +
        '<p class="small" style="margin-top:28px">Os eventos desta agenda são organizados por terceiros. Datas, locais e condições podem mudar: confirme sempre no site oficial. Encontrou um erro? <a class="link" target="_blank" rel="noopener" href="' + wa("Olá! Encontrei um erro num evento dos Destaques do GiLF Eventos: ") + '">Avise-nos</a>.</p>' +
      "</div></section>";
    var go = function () { location.hash = u({ q: document.getElementById("dQ").value.trim(), r: document.getElementById("dR").value, cat: document.getElementById("dC").value, mes: document.getElementById("dM").value }); };
    ["dR", "dC", "dM"].forEach(function (i) { document.getElementById(i).addEventListener("change", go); });
    document.getElementById("dQ").addEventListener("keydown", function (e) { if (e.key === "Enter") go(); });
  }
  function blocoDestaques() {
    var L = destaquesTodos(); if (!Array.isArray(L) || !L.length) return "";
    var ang = L.filter(function (d) { return d.regiao === "angola"; }).slice(0, 6), mun = L.filter(function (d) { return d.regiao === "mundo"; }).slice(0, 6), meus = interesses();
    return '<section class="sec sec--soft"><div class="wrap"><div class="sec__head"><h2>Agenda: Angola e o Mundo</h2><a class="link" href="#/destaques">Ver os ' + L.length + " eventos</a></div>" + anuncioPara("", "") +
      (ang.length ? '<div class="sec__head"><h3 class="dsub">Em Angola</h3><a class="link" href="#/destaques?r=angola">Todos em Angola</a></div><div class="dlist rail">' + ang.map(function (d) { return cardDestaque(d, meus); }).join("") + "</div>" : "") +
      (mun.length ? '<div class="sec__head" style="margin-top:28px"><h3 class="dsub">No mundo</h3><a class="link" href="#/destaques?r=mundo">Todos no mundo</a></div><div class="dlist rail">' + mun.map(function (d) { return cardDestaque(d, meus); }).join("") + "</div>" : "") + "</div></section>";
  }
  function abrirSugerir() {
    abrir('<h2 id="mTitle">Sugerir um evento</h2><p class="small">Conhece um evento em Angola ou no mundo que deve estar nos Destaques? Indique o site oficial. A equipa GiLF verifica antes de publicar.</p>' +
      '<form class="form" data-form="sugerir"><label>Nome do evento<input name="titulo" required maxlength="160"></label>' +
      '<div class="two"><label>Data de início<input name="inicio" type="date" required min="' + ymd(new Date()) + '"></label><label>Categoria<select name="categoria">' + D.categorias.map(function (x) { return '<option value="' + x.id + '">' + esc(x.nome) + "</option>"; }).join("") + "</select></label></div>" +
      '<div class="two"><label>Cidade<input name="cidade" required maxlength="60" placeholder="Ex.: Luanda"></label><label>País<input name="pais" required maxlength="60" value="Angola"></label></div>' +
      '<label>Local (opcional)<input name="local" maxlength="120"></label>' +
      '<label>Site oficial / página de inscrição<input name="url" type="url" required placeholder="https://"></label>' +
      '<label>Descrição curta (opcional)<textarea name="resumo" maxlength="600" rows="3"></textarea></label>' +
      '<button class="btn btn--lg btn--block" type="submit">Enviar sugestão</button></form>');
  }

  /* ================= cabeçalho ================= */
  function desenharTopo() {
    var r = document.getElementById("topR");
    if (ST.user) {
      r.innerHTML = '<a class="iconbtn" href="#/procurar" aria-label="Pesquisar">' + ic("search") + "</a>" +
        (isAdmin() ? '<a class="tlink tlink--hide" href="#/admin">' + ic("shield") + " Administração</a>" : '<a class="tlink tlink--hide" href="#/criar-grupo">Criar grupo</a>') + '<a class="tlink tlink--hide" href="#/destaques">Agenda</a><a class="tlink tlink--hide" href="#/gilf">GiLF 2027</a><a class="tlink tlink--hide" href="#/publicar">Publicar evento</a>' +
        '<div class="me"><button class="me__btn" type="button" data-act="menu" aria-label="Menu da conta" aria-expanded="false" aria-controls="meMenu">' + av(ST.user.nome || ST.user.email) + "</button>" +
        '<div class="menu" id="meMenu"><div style="padding:8px 12px"><b>' + esc(ST.user.nome || ST.user.email) + '</b><div class="small">' + pontos() + " pontos de liderança</div></div><hr>" +
        '<a href="#/conta">Os meus eventos</a><a href="#/conta?tab=grupos">Os meus grupos</a><a href="#/criar-grupo">Criar grupo</a><a href="#/conta?tab=pacotes">Os meus pacotes</a><a href="#/conta?tab=perfil">Perfil</a>' +
        (isAdmin() ? '<hr><a href="#/admin">Administração</a>' : "") + '<hr><button type="button" data-act="sair">Sair</button></div></div>';
    } else {
      r.innerHTML = '<a class="iconbtn" href="#/procurar" aria-label="Pesquisar">' + ic("search") + "</a>" +
        '<a class="tlink tlink--hide" href="#/destaques">Agenda</a><a class="tlink tlink--hide" href="#/gilf">GiLF 2027</a><a class="tlink tlink--hide" href="#/publicar">Publicar evento</a><button class="tlink tlink--hide" style="border:0;background:none" type="button" data-act="entrar">Entrar</button>' +
        '<button class="btn btn--sm" type="button" data-act="registar">Registar</button>';
    }
  }

  /* ================= páginas públicas ================= */
  function faixaGilf() {
    var ED = edicoes(); if (!ED.length) return "";
    return '<section class="sec"><div class="wrap"><div class="gband"><div class="gband__t"><span class="spons">Patrocinado</span><span class="lux__k">GiLF ' + dt(ED[0].ev[0].inicio).getFullYear() + '</span><h2>Fórum Global de Investimento e Liderança e Gala Prémios Líderes Angola Global</h2><p>' + ED.length + ' edições, ' + ED.length + ' países. Fórum às 10h00 e Gala às 19h00, hora local.</p><a class="btn btn--gold" href="#/gilf">Ver edições e bilhetes</a></div>' +
      '<div class="gband__eds">' + ED.map(function (g) { var e0 = g.ev[0]; return '<a class="gband__ed" href="#/evento/' + e0.id + '"' + (g.img ? ' style="background-image:url(' + esc(g.img) + ')"' : "") + '><b>' + esc(g.cidade) + "</b><span>" + esc(dataLocal(e0)) + "</span></a>"; }).join("") + "</div></div></div></section>";
  }
  function pgInicio() {
    var ev = proximos(), cidade = (ST.user && D.cidades.indexOf(ST.user.cidade) >= 0 && ST.user.cidade) || "Luanda";
    var L = destaquesTodos(); L = Array.isArray(L) ? L : [];
    var spons = ev.filter(function (e) { return e.patrocinado; });
    var org = ev.filter(function (e) { return !e.oficial; });
    var perto = org.filter(function (e) { return e.cidade === cidade && e.formato !== "online"; }).slice(0, 8);
    if (perto.length < 4) perto = org.slice(0, 8);
    var meus = ev.filter(function (e) { return rsvp(e.id); });
    var aprovados = ST.grupos.filter(function (g) { return g.estado === "aprovado"; });
    var nCid = {}, nPais = {}; L.forEach(function (d) { nCid[d.cidade] = 1; nPais[d.pais] = 1; }); ev.forEach(function (e) { if (e.cidade) nCid[e.cidade] = 1; });
    var total = L.length + ev.length;
    var fotos = L.filter(function (d) { return d.imagem; }).concat(L.filter(function (d) { return !d.imagem; })).slice(0, 14).map(function (d) { return d.imagem || "/api/capa?v=3&id=" + d.id; });
    fotos = ["img/edicoes/luanda.jpg"].concat(fotos.slice(0, 6), ["img/edicoes/dubai.jpg"], fotos.slice(6), ["img/edicoes/lisboa.jpg"]).slice(0, innerWidth < 700 ? 9 : 16);
    var chips = [["#/destaques?r=angola", "Angola"], ["#/destaques?q=Luanda", "Luanda"], ["#/destaques?r=mundo", "Mundo"], ["#/procurar?dia=fim-de-semana", "Este fim-de-semana"], ["#/procurar?formato=online", "Online"]]
      .concat(D.categorias.slice(0, 6).map(function (c) { return ["#/destaques?cat=" + c.id, c.nome]; }));
    var topo = '<section class="mk"><div class="mk__bg" aria-hidden="true">' + fotos.map(function (f, n) { return '<div class="mk__t" style="--d:' + (n % 5) + '">' + capa(D.categorias[n % D.categorias.length].id, "mk" + n) + imgTag(f, 256, "", n < 6 ? ' fetchpriority="low"' : "") + "</div>"; }).join("") + "</div>" +
      '<div class="wrap mk__in"><span class="lux__k">' + (ST.user ? "Olá, " + esc((ST.user.nome || "").split(" ")[0]) + " · " : "") + "A agenda de eventos de Angola e do mundo</span>" +
      "<h1>Todos os eventos.<br><em>Um só lugar.</em></h1>" +
      "<p>Conferências, feiras, fóruns, festivais, formações, concertos e encontros de negócios em Luanda, em Angola e no mundo. Descubra, guarde e inscreva-se. Os organizadores publicam grátis.</p>" +
      '<form class="mk__q" data-form="mkq" role="search"><input name="q" type="search" placeholder="Que evento procura? Ex.: tecnologia, feira, Lisboa…" aria-label="Procurar eventos"><select name="r" aria-label="Onde"><option value="">Angola e Mundo</option><option value="angola">Angola</option><option value="mundo">Mundo</option></select><button class="btn btn--gold" type="submit">' + ic("search") + " Procurar</button></form>" +
      '<div class="mk__chips">' + chips.map(function (c) { return '<a href="' + c[0] + '">' + esc(c[1]) + "</a>"; }).join("") + "</div>" +
      '<div class="mk__stats"><span><b>' + total + "</b> eventos</span><span><b>" + Object.keys(nCid).length + "</b> cidades</span><span><b>" + Object.keys(nPais).length + '</b> países</span><span>Actualizada todos os dias</span></div>' +
      '<div class="mk__btns"><a class="btn btn--lg" href="#/publicar">' + ic("plus") + ' Publicar o meu evento grátis</a><a class="btn btn--ghost btn--lg" href="#/destaques">Explorar a agenda</a></div></div></section>';
    var minhas = ST.user && meus.length ? '<section class="sec"><div class="wrap"><div class="sec__head"><h2>Os seus próximos eventos</h2><a class="link" href="#/conta">Ver todos</a></div>' + grade(meus.slice(0, 4).map(cardEvento), "rail") + "</div></section>" : "";
    var destq = spons.length ? '<section class="sec"><div class="wrap"><div class="sec__head"><h2>Em destaque <span class="spons">Patrocinado</span></h2><a class="link" href="#/publicar?ver=planos">Destacar o meu evento</a></div>' + grade(spons.slice(0, 8).map(cardEvento), "rail") + "</div></section>" : "";
    main.innerHTML = topo + minhas + destq + blocoDestaques() +
      (perto.length ? '<section class="sec"><div class="wrap"><div class="sec__head"><h2>Publicados pelos organizadores</h2><a class="link" href="#/procurar">Ver todos</a></div>' + grade(perto.map(cardEvento), "rail") + "</div></section>" : "") +
      '<section class="sec" style="padding-top:0"><div class="wrap"><div class="obiz"><div><span class="lux__k">Para organizadores</span><h2>Publique grátis. Venda bilhetes. Chegue a quem decide.</h2><p>Página do evento, bilhetes por tipo, reservas, lista de espera e entrada por QR, sem custos para começar. Quando quiser mais público: destaque pago na página inicial, bilheteira GiLF e plano Pro.</p></div><div class="mk__btns"><a class="btn btn--gold btn--lg" href="#/publicar">Publicar evento</a><a class="btn btn--ghost btn--lg" href="#/publicar?ver=planos">Ver planos</a></div></div></div></section>' +
      faixaGilf() + '<section class="sec" id="categorias"><div class="wrap"><div class="sec__head"><h2>Explore as principais categorias</h2></div><div class="cats">' +
        D.categorias.map(function (c) { var k = cores(c.id); return '<a class="cat" href="#/procurar?cat=' + c.id + '"><span class="cat__ic" style="--c1:' + k[0] + ";--c2:" + k[1] + '">' + ic(c.id) + "</span>" + esc(c.nome) + "</a>"; }).join("") + "</div></div></section>" +
      '<section class="sec sec--soft"><div class="wrap"><div class="sec__head"><h2>Grupos populares</h2><a class="link" href="#/procurar?tipo=grupos">Ver todos os grupos</a></div>' +
        grade(aprovados.slice().sort(function (a, b) { return (b.destaque ? 1e6 : 0) + b.nMembros - (a.destaque ? 1e6 : 0) - a.nMembros; }).slice(0, 6).map(cardGrupo), "grid--3") + "</div></section>" +
      '<section class="sec"><div class="wrap"><div class="sec__head"><h2>Como funciona o GiLF Eventos</h2></div><div class="how">' +
        '<a href="#/procurar?tipo=grupos"><div class="ill">' + ic("users") + '</div><h3>Junte-se a um grupo</h3><p class="small" style="margin:0">Grupos por cidade e por tema. Receba os convites e não perca nenhum encontro.</p></a>' +
        '<a href="#/procurar"><div class="ill">' + ic("ticket") + '</div><h3>Encontre um evento</h3><p class="small" style="margin:0">Confirme a participação num toque. Entre com o bilhete QR e receba sugestões de reuniões B2B.</p></a>' +
        '<a href="#/criar-grupo"><div class="ill">' + ic("plus") + '</div><h3>Crie um grupo</h3><p class="small" style="margin:0">Lidere a comunidade da sua cidade ou sector, com o apoio da Luadeira e da marca GiLF.</p></a></div></div></section>' +
      '<section class="sec"><div class="wrap"><div class="sec__head"><h2>Cidades</h2></div><div class="cities">' +
        D.cidades.map(function (c, i) { var n = ev.filter(function (e) { return e.cidade === c; }).length; return '<a class="city" href="#/procurar?cidade=' + encodeURIComponent(c) + '">' + capa(D.categorias[i % D.categorias.length].id, "city" + c) + "<span>" + esc(c) + "<small>" + n + (n === 1 ? " evento" : " eventos") + "</small></span></a>"; }).join("") + "</div></div></section>";
  }

  function pgPublicar() {
    var meus = ST.user ? ST.grupos.filter(function (g) { return ST.membros[g.id] === "organizador"; }) : [];
    if (ST.user && meus.length === 1 && meus[0].estado === "aprovado" && !/ver=1/.test(location.hash)) { location.replace("#/grupo/" + meus[0].id + "/novo-evento"); return; }
    var passos = [
      ["users", "1. Crie a sua conta", "Registo gratuito com e-mail e palavra-passe."],
      ["plus", "2. Crie a sua página de organizador", "O nome da sua empresa, associação, marca ou comunidade, a cidade e os temas. A Luadeira Digital Angola aprova a página."],
      ["ticket", "3. Publique os seus eventos", "Presencial ou online, gratuito ou pago, com tipos de bilhete, lugares e preço em Kz. Publique quantos eventos quiser."]
    ];
    var inclui = ["Bilhetes por tipo, com lotação e preço em Kz", "Reservas com prazo de pagamento e lista de espera automática", "Bilhete com código QR e check-in pela câmara do telemóvel", "Lista de inscritos com contactos e exportação para Excel (CSV)", "Partilha no WhatsApp e convite para o calendário", "Página do evento com local, mapa, comentários e participantes"];
    var accao;
    if (!ST.user) accao = '<div class="btns"><button class="btn btn--lg" type="button" data-act="registar" data-then="#/publicar">Criar conta e publicar</button><button class="btn btn--line btn--lg" type="button" data-act="entrar" data-then="#/publicar">Já tenho conta</button></div>';
    else if (!meus.length) accao = '<div class="btns"><a class="btn btn--lg" href="#/criar-grupo">Criar a minha página de organizador</a></div>';
    else accao = '<div class="box" style="margin-top:6px"><h3 style="margin-top:0">Onde quer publicar?</h3>' + meus.map(function (g) {
        return '<div class="row" style="display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 0;border-top:1px solid var(--line)"><span><b>' + esc(g.nome) + "</b>" + (g.estado !== "aprovado" ? ' <span class="badge badge--gold">Em análise</span>' : "") + "</span>" +
          (g.estado === "aprovado" ? '<a class="btn btn--sm" href="#/grupo/' + g.id + '/novo-evento">' + ic("plus") + " Novo evento</a>" : '<span class="small">Pode publicar assim que a página for aprovada.</span>') + "</div>";
      }).join("") + '<p class="small" style="margin:10px 0 0"><a class="link" href="#/criar-grupo">Criar outra página de organizador</a></p></div>';
    main.innerHTML = '<section class="hero"><div class="wrap hero__in"><div><h1>Publique o seu <em>evento</em> no GiLF Eventos</h1><p>Conferências, workshops, encontros de negócios, lançamentos, galas e eventos online. Cada organizador publica os seus eventos, vende os bilhetes e faz a entrada por QR, numa plataforma ligada à comunidade GiLF.</p>' + accao + "</div>" +
      '<div class="collage" aria-hidden="true"><div class="c1">' + capa("lideranca", "org1") + '</div><div class="c2">' + capa("networking", "org2") + '</div><div class="c3">' + capa("investimento", "org3") + "</div></div></div></section>" +
      '<section class="sec"><div class="wrap"><div class="sec__head"><h2>Como funciona</h2></div><div class="how">' +
        passos.map(function (x) { return '<div class="how__c"><div class="ill">' + ic(x[0]) + "</div><h3>" + esc(x[1]) + '</h3><p class="small" style="margin:0">' + esc(x[2]) + "</p></div>"; }).join("") + "</div></div></section>" +
      '<section class="sec sec--soft"><div class="wrap"><div class="sec__head"><h2>Tudo o que o seu evento precisa</h2></div><ul class="incl">' + inclui.map(function (t) { return "<li>" + ic("check") + esc(t) + "</li>"; }).join("") + "</ul></div></section>" +
      planosHTML();
    if (/ver=planos/.test(location.hash)) setTimeout(function () { var pl = document.getElementById("planos"); if (pl) pl.scrollIntoView({ behavior: "smooth" }); }, 60);
  }
  var NOME_PLANO = { destaque: "Destaque", bilheteira: "Bilheteira GiLF", pro: "Organizador Pro", anuncio: "Anúncio" };
  function precos() { var P = ST.planos || {}, n = function (k) { var v = Number(P[k]); return P[k] !== "" && P[k] != null && !isNaN(v) && v >= 0 ? v : null; }; return { dia: n("destaque_dia"), pro: n("pro_mes"), anuncio: n("anuncio_mes"), taxa: n("bilheteira_taxa") }; }
  function planosHTML() {
    var R = precos();
    var planos = [
      { id: "gratis", nome: "Grátis", preco: "0 Kz", sub: "para sempre", itens: ["Eventos ilimitados, presenciais ou online", "Página do evento com programa, local e mapa", "Bilhetes por tipo e lotação", "Reservas, lista de espera e bilhete com QR", "Check-in pela câmara do telemóvel", "Lista de inscritos e exportação CSV"], cta: "Começar grátis" },
      { id: "destaque", nome: "Destaque", preco: R.dia != null ? kz(R.dia) : "Orçamento imediato", sub: R.dia != null ? "por dia · 7, 14 ou 30 dias" : "pedido e pagamento na plataforma", top: true, itens: ["Selo «Patrocinado» e lugar em «Em destaque» na página inicial", "Primeiro lugar na pesquisa", "Divulgação na comunidade GiLF", "Activação automática após o pagamento"], cta: "Destacar o meu evento" },
      { id: "bilheteira", nome: "Bilheteira GiLF", preco: R.taxa != null ? String(R.taxa).replace(".", ",") + "%" : "Taxa por bilhete", sub: "por bilhete vendido · só paga quando vende", itens: ["Recebemos os pagamentos e confirmamos os bilhetes por si", "Reconciliação e relatório de vendas", "Transferência do valor ao organizador após o evento", "Selo «Bilheteira GiLF» na página do evento"], cta: "Activar a Bilheteira" },
      { id: "pro", nome: "Organizador Pro", preco: R.pro != null ? kz(R.pro) : "Orçamento imediato", sub: R.pro != null ? "por mês · 1, 3, 6 ou 12 meses" : "pedido e pagamento na plataforma", itens: ["Selo «Pro» verificado na sua página", "Os seus eventos primeiro na pesquisa", "Estatísticas e contactos dos inscritos", "Apoio prioritário da equipa GiLF"], cta: "Quero o Pro" }
    ];
    return '<section class="sec sec--soft" id="planos"><div class="wrap"><div class="lhead" style="text-align:center;max-width:720px;margin:0 auto 28px"><span class="lux__k">Planos para organizadores</span><h2>Publicar é grátis. Crescer é connosco.</h2><p class="muted">Escolha o pacote, pague por referência bancária e o pacote fica activo assim que o pagamento é confirmado. Tudo aqui, na plataforma.</p></div>' +
      '<div class="plans">' + planos.map(function (p) {
        var cta = p.id === "gratis" ? '<a class="btn btn--line btn--block" href="#/publicar?ver=1">' + esc(p.cta) + "</a>" : '<button class="btn ' + (p.top ? "btn--gold" : "btn--line") + ' btn--block" type="button" data-act="plano" data-id="' + p.id + '">' + esc(p.cta) + "</button>";
        return '<article class="plan' + (p.top ? " plan--top" : "") + '">' + (p.top ? '<span class="plan__tag">Mais procurado</span>' : "") + "<h3>" + esc(p.nome) + '</h3><div class="plan__p"><b>' + esc(p.preco) + "</b><span>" + esc(p.sub) + "</span></div><ul>" + p.itens.map(function (t) { return "<li>" + ic("check") + esc(t) + "</li>"; }).join("") + "</ul>" + cta + "</article>"; }).join("") + "</div>" +
      '<div class="obiz" style="margin-top:28px"><div><span class="lux__k">Marcas e anunciantes</span><h2>Anuncie na agenda de eventos</h2><p>O seu banner na agenda Angola e o Mundo, em toda a agenda ou só numa região ou categoria' + (R.anuncio != null ? ", por " + esc(kz(R.anuncio)) + " por mês" : "") + '. Pedido, pagamento e publicação aqui na plataforma.</p></div><div class="mk__btns"><button class="btn btn--gold btn--lg" type="button" data-act="plano" data-id="anuncio">Anunciar no GiLF Eventos</button></div></div></div></section>';
  }
  function meusGruposOrg() { return ST.grupos.filter(function (g) { return g.estado === "aprovado" && (ST.membros[g.id] === "organizador" || isAdmin()); }); }
  function abrirPlano(tipo) {
    var R = precos(), gs = meusGruposOrg(), gid = gs.map(function (g) { return g.id; });
    var evs = ST.eventos.filter(function (e) { return gid.indexOf(e.grupo) >= 0 && futuro(e) && e.estado === "publicado"; }).sort(porData);
    var cab = '<span class="lux__k">Pacote</span><h2 id="mTitle" style="margin:4px 0 6px">' + esc(NOME_PLANO[tipo]) + "</h2>";
    var semEv = '<p>Primeiro publique o evento que quer ' + (tipo === "bilheteira" ? "vender pela Bilheteira GiLF" : "destacar") + '.</p><a class="btn btn--block" href="#/publicar" data-close>Publicar um evento</a>';
    var dur = function (ops, unid, preco) { return '<fieldset class="durs"><legend>Duração</legend>' + ops.map(function (n, i) { return '<label class="dur"><input type="radio" name="qtd" value="' + n + '"' + (i === 0 ? " checked" : "") + "><span><b>" + n + " " + (n === 1 ? unid[0] : unid[1]) + "</b><small>" + (preco != null ? esc(kz(preco * n)) : "valor indicado pela equipa") + "</small></span></label>"; }).join("") + "</fieldset>"; };
    var selEv = '<label>Evento<select name="evento" required>' + evs.map(function (e) { return '<option value="' + esc(e.id) + '">' + esc(e.titulo) + " · " + esc(fCurta.format(dt(e.inicio))) + "</option>"; }).join("") + "</select></label>";
    var corpo;
    if (tipo === "destaque") corpo = evs.length ? selEv + dur([7, 14, 30], ["dia", "dias"], R.dia) : semEv;
    else if (tipo === "bilheteira") corpo = evs.length ? selEv + '<p class="small">Os compradores pagam à Luadeira Digital Angola pela plataforma; nós confirmamos cada bilhete e transferimos o valor das vendas após o evento, descontada a taxa' + (R.taxa != null ? " de " + esc(String(R.taxa).replace(".", ",")) + "%" : "") + ' por bilhete vendido.</p><label class="check"><input type="checkbox" name="aceito" required> Aceito as condições da Bilheteira GiLF.</label>' : semEv;
    else if (tipo === "pro") corpo = gs.length ? '<label>Página de organizador<select name="grupo" required>' + gs.map(function (g) { return '<option value="' + esc(g.id) + '">' + esc(g.nome) + "</option>"; }).join("") + "</select></label>" + dur([1, 3, 6, 12], ["mês", "meses"], R.pro)
      : '<p>Primeiro crie a sua página de organizador.</p><a class="btn btn--block" href="#/criar-grupo" data-close>Criar página de organizador</a>';
    else corpo = '<label>Empresa ou marca<input name="empresa" required maxlength="120"></label>' +
      '<label>Onde aparece<select name="alvo"><option value="">Toda a agenda</option><option value="angola">Eventos em Angola</option><option value="mundo">Eventos no mundo</option>' + D.categorias.map(function (c) { return '<option value="cat:' + c.id + '">Categoria: ' + esc(c.nome) + "</option>"; }).join("") + "</select></label>" +
      '<label>Imagem do banner (https://…, formato largo 1200×300)<input name="imagem" type="url" required pattern="https://.*" placeholder="https://"></label>' +
      '<label>Ligação ao clicar (opcional)<input name="link" type="url" pattern="https://.*" placeholder="https://"></label>' + dur([1, 3, 6, 12], ["mês", "meses"], R.anuncio);
    var pronto = !/Primeiro/.test(corpo);
    abrir(cab + (pronto ? '<form class="form" data-form="plano" data-id="' + tipo + '">' + corpo + '<label>Observações (opcional)<textarea name="nota" rows="2" maxlength="600"></textarea></label><button class="btn btn--lg btn--block" type="submit">' + (tipo === "bilheteira" ? "Pedir activação" : "Continuar para o pagamento") + "</button></form>" : corpo));
  }
  var EST_PED = { orcamento: ["A calcular o valor", "badge--gold"], por_pagar: ["Por pagar", "badge--brand"], em_verificacao: ["Pagamento em verificação", "badge--gold"], activo: ["Activo", "badge--ok"], expirado: ["Terminado", ""], rejeitado: ["Recusado", "badge--brand"], cancelado: ["Cancelado", ""] };
  function alvoPedido(p) { var e = evento(p.evento_id), g = grupo(p.grupo_id); return p.plano === "anuncio" ? (p.detalhes && p.detalhes.empresa) || "" : e ? e.titulo : g ? g.nome : ""; }
  function pagamentoHTML(p) {
    var P = ST.pagamento || {}, est = EST_PED[p.estado] || [p.estado, ""];
    var topo = '<span class="lux__k">' + esc(NOME_PLANO[p.plano]) + '</span><h2 id="mTitle" style="margin:4px 0 6px">' + esc(alvoPedido(p) || NOME_PLANO[p.plano]) + '</h2><p><span class="badge ' + est[1] + '">' + esc(est[0]) + "</span> · Referência <b>" + esc(p.referencia) + "</b></p>";
    if (p.estado === "orcamento") return topo + "<p>Recebemos o seu pedido. A equipa GiLF indica o valor aqui, em «A minha conta → Pacotes», normalmente no mesmo dia útil. Depois é só pagar por referência.</p>" + '<a class="btn btn--block" href="#/conta?tab=pacotes" data-close>Ver os meus pacotes</a>';
    if (p.estado === "em_verificacao") return topo + "<p>" + (p.plano === "bilheteira" ? "A equipa GiLF está a analisar o pedido de Bilheteira." : "Estamos a confirmar o seu pagamento.") + " O pacote é activado automaticamente logo após a confirmação e o estado muda aqui na sua conta.</p>" + '<a class="btn btn--block" href="#/conta?tab=pacotes" data-close>Ver os meus pacotes</a>';
    if (p.estado !== "por_pagar") return topo + (p.fim ? "<p>Válido até " + esc(fCurta.format(new Date(p.fim))) + ".</p>" : "") + (p.nota_admin ? '<p class="small">' + esc(p.nota_admin) + "</p>" : "");
    return topo + '<div class="paybox"><div><small>Valor a pagar</small><b>' + esc(kz(p.valor || 0)) + "</b></div>" +
      '<dl><dt>Titular</dt><dd>' + esc(P.titular || "Luadeira Digital Angola") + "</dd>" + (P.banco ? "<dt>Banco</dt><dd>" + esc(P.banco) + "</dd>" : "") + (P.iban ? "<dt>IBAN</dt><dd><b>" + esc(P.iban) + "</b></dd>" : "") + (P.mcx ? "<dt>Multicaixa Express</dt><dd>" + esc(P.mcx) + "</dd>" : "") + "<dt>Descritivo</dt><dd><b>" + esc(p.referencia) + "</b></dd></dl></div>" +
      '<p class="small">Escreva a referência <b>' + esc(p.referencia) + '</b> no descritivo da transferência. Depois de pagar, indique abaixo o número da operação.</p>' +
      '<form class="form" data-form="pedpago" data-id="' + esc(p.id) + '"><label>Número da operação ou nota do pagamento<input name="comp" maxlength="300" required placeholder="Ex.: n.º do talão / referência do banco"></label><button class="btn btn--lg btn--block" type="submit">Já paguei</button></form>';
  }
  function anuncioPara(regiao, catId) {
    var A = need("anuncios", API.anuncios); if (!Array.isArray(A) || !A.length) return "";
    var ok1 = A.filter(function (a) { return a.alvo && (a.alvo === regiao || (catId && a.alvo === "cat:" + catId)); });
    var L = ok1.length ? ok1 : A.filter(function (a) { return !a.alvo; }); if (!L.length) return "";
    var a = L[Math.floor(Math.random() * L.length)];
    var img = '<img src="' + esc(a.imagem) + '" alt="' + esc(a.empresa || "Publicidade") + '" loading="lazy" referrerpolicy="no-referrer">';
    return '<div class="adv">' + (a.link ? '<a href="' + esc(a.link) + '" target="_blank" rel="noopener sponsored">' + img + "</a>" : img) + "<span>Publicidade · " + esc(a.empresa || "") + "</span></div>";
  }


  var calMes = null;
  function intervalo(dia) {
    var h = dia0(new Date()), wd = h.getDay();
    if (dia === "hoje") return [h, addD(h, 1)];
    if (dia === "amanha") return [addD(h, 1), addD(h, 2)];
    if (dia === "fim-de-semana") { var sab = wd === 0 ? addD(h, -1) : addD(h, 6 - wd); return [wd === 0 ? h : sab, addD(sab, 2)]; }
    var seg = addD(h, ((8 - wd) % 7) || 7);
    if (dia === "semana") return [h, seg];
    if (dia === "proxima-semana") return [seg, addD(seg, 7)];
    if (/^\d{4}-\d{2}-\d{2}$/.test(dia || "")) { var d = new Date(dia + "T00:00"); return [d, addD(d, 1)]; }
    return null;
  }
  function pgProcurar(q) {
    var tipo = q.tipo === "grupos" ? "grupos" : "eventos";
    function sel(name, label, opts) { return '<select data-f="' + name + '" aria-label="' + label + '"><option value="">' + label + "</option>" + opts.map(function (o) { return '<option value="' + esc(o[0]) + '"' + (q[name] === o[0] ? " selected" : "") + ">" + esc(o[1]) + "</option>"; }).join("") + "</select>"; }
    var temFiltro = q.q || q.cidade || q.cat || q.dia || q.formato || q.preco;
    var titulo = q.q ? "Resultados para «" + esc(q.q) + "»" : tipo === "grupos" ? "Grupos" + (q.cidade ? " em " + esc(q.cidade) : "") : "Eventos" + (q.cidade ? " perto de " + esc(q.cidade) : "");
    var filtros = '<div class="filters">' +
      (tipo === "eventos" ? sel("dia", "Qualquer dia", [["hoje", "Hoje"], ["amanha", "Amanhã"], ["fim-de-semana", "Este fim de semana"], ["semana", "Esta semana"], ["proxima-semana", "Próxima semana"]].concat(/^\d{4}/.test(q.dia || "") ? [[q.dia, fLong.format(new Date(q.dia + "T00:00"))]] : [])) + sel("formato", "Qualquer tipo", [["presencial", "Presencial"], ["online", "Online"]]) : "") +
      sel("cidade", "Qualquer cidade", ["Online"].concat(D.cidades).map(function (c) { return [c, c]; })) + sel("cat", "Qualquer categoria", D.categorias.map(function (c) { return [c.id, c.nome]; })) +
      (tipo === "eventos" ? sel("preco", "Qualquer preço", [["gratis", "Gratuitos"], ["pago", "Pagos"]]) : "") +
      (temFiltro ? '<button class="clear" type="button" data-act="limpar">Limpar filtros</button>' : "") + "</div>";
    var txt = (q.q || "").toLowerCase(), res;
    if (tipo === "grupos") {
      res = ST.grupos.filter(function (g) {
        if (g.estado !== "aprovado") return false;
        if (q.cidade && g.cidade !== q.cidade) return false;
        if (q.cat && g.categoria !== q.cat && (g.temas || []).indexOf(q.cat) < 0) return false;
        return !txt || (g.nome + " " + g.descricao + " " + g.cidade + " " + cat(g.categoria).nome).toLowerCase().indexOf(txt) >= 0;
      }).sort(function (a, b) { return b.nMembros - a.nMembros; });
    } else {
      var iv = intervalo(q.dia);
      res = proximos().filter(function (e) {
        var g = grupo(e.grupo) || {};
        if (q.cidade && (q.cidade === "Online" ? e.formato !== "online" : e.cidade !== q.cidade)) return false;
        if (q.formato && e.formato !== q.formato) return false;
        if (q.cat && g.categoria !== q.cat) return false;
        if (q.preco === "gratis" && ePago(e)) return false;
        if (q.preco === "pago" && !ePago(e)) return false;
        if (iv) { var t = dt(e.inicio); if (t < iv[0] || t >= iv[1]) return false; }
        return !txt || (e.titulo + " " + e.descricao + " " + (e.cidade || "") + " " + g.nome + " " + cat(g.categoria).nome).toLowerCase().indexOf(txt) >= 0;
      });
    }
    if (tipo === "grupos") res.sort(function (a, b) { return (b.pro ? 1 : 0) - (a.pro ? 1 : 0); });
    else res.sort(function (a, b) { var pa = (a.patrocinado ? 2 : 0) + ((grupo(a.grupo) || {}).pro ? 1 : 0), pb = (b.patrocinado ? 2 : 0) + ((grupo(b.grupo) || {}).pro ? 1 : 0); return pb - pa || porData(a, b); });
    var maisAgenda = "";
    if (tipo !== "grupos" && (txt || q.cidade || q.cat || iv)) {
      var LA = destaquesTodos(); LA = Array.isArray(LA) ? LA : [];
      var ag = LA.filter(function (d) {
        if (q.cidade && q.cidade !== "Online" && (d.cidade || "") !== q.cidade) return false;
        if (q.cidade === "Online" || q.formato === "online") return false;
        if (q.cat && d.categoria !== q.cat) return false;
        if (iv) { var t0 = dD(d.inicio), t1 = dD(d.fim || d.inicio); if (t1 < iv[0] || t0 >= iv[1]) return false; }
        return !txt || (d.titulo + " " + (d.resumo || "") + " " + (d.cidade || "") + " " + (d.pais || "") + " " + cat(d.categoria).nome).toLowerCase().indexOf(txt) >= 0;
      });
      if (ag.length) { var mi = interesses(); maisAgenda = '<div class="sec__head" style="margin-top:30px"><h2 style="font-size:1.3rem">Na agenda Angola e o Mundo <span class="small">(' + ag.length + ')</span></h2><a class="link" href="#/destaques' + qsBuild({ q: q.q || "" }) + '">Ver na agenda</a></div><div class="dlist">' + ag.slice(0, 12).map(function (d) { return cardDestaque(d, mi); }).join("") + "</div>"; }
    }
    var tabQ = function (t) { var o = copia(q); o.tipo = t === "grupos" ? "grupos" : ""; if (t === "grupos") { o.dia = ""; o.formato = ""; o.preco = ""; } return "#/procurar" + qsBuild(o); };
    main.innerHTML = '<div class="wrap search-page"><div><h1 style="font-size:clamp(1.4rem,3vw,1.9rem)">' + titulo + "</h1>" +
      '<form class="filters" id="pq" role="search" style="margin:12px 0 6px"><input name="q" type="search" placeholder="Pesquisar eventos e grupos" aria-label="Pesquisar" value="' + esc(q.q || "") + '" style="flex:1 1 240px;border-radius:10px"><button class="btn btn--sm" type="submit">Pesquisar</button></form>' +
      '<div class="tabs"><a href="' + tabQ("eventos") + '" class="' + (tipo === "eventos" ? "on" : "") + '">Eventos</a><a href="' + tabQ("grupos") + '" class="' + (tipo === "grupos" ? "on" : "") + '">Grupos</a></div>' +
      filtros + '<p class="small">' + res.length + (tipo === "grupos" ? " grupos" : " eventos") + "</p>" +
      (tipo === "grupos" ? grade(res.map(cardGrupo), "grid--3") : res.length ? res.map(itemEvento).join("") : '<div class="empty">Nenhum evento com estes filtros.' + (temFiltro ? ' <button class="link" style="border:0;background:none" type="button" data-act="limpar">Limpar filtros</button>' : "") + "</div>") +
      maisAgenda +
      "</div><aside>" + (tipo === "eventos" ? '<div class="cal" id="cal"></div>' : "") + "</aside></div>";
    main.querySelectorAll("[data-f]").forEach(function (s) { s.addEventListener("change", function () { var o = copia(q); o[s.dataset.f] = s.value; location.hash = "#/procurar" + qsBuild(o); }); });
    document.getElementById("pq").addEventListener("submit", function (ev) { ev.preventDefault(); var o = copia(q); o.q = new FormData(this).get("q"); location.hash = "#/procurar" + qsBuild(o); });
    if (tipo === "eventos") desenharCal(q);
  }
  function desenharCal(q) {
    var el = document.getElementById("cal"); if (!el) return;
    var hoje = dia0(new Date()); if (!calMes) calMes = new Date(hoje.getFullYear(), hoje.getMonth(), 1);
    var dias = {}; proximos().forEach(function (e) { dias[ymd(dt(e.inicio))] = 1; });
    var first = new Date(calMes), off = (first.getDay() + 6) % 7, total = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    var h = '<div class="cal__h"><button type="button" data-cal="-1" aria-label="Mês anterior">' + ic("left") + "</button><span>" + esc(cap1(fMesAno.format(first))) + '</span><button type="button" data-cal="1" aria-label="Mês seguinte">' + ic("right") + '</button></div><div class="cal__g">' + ["S", "T", "Q", "Q", "S", "S", "D"].map(function (d) { return "<b>" + d + "</b>"; }).join("");
    for (var i = 0; i < off; i++) h += "<span></span>";
    for (var d = 1; d <= total; d++) {
      var day = new Date(first.getFullYear(), first.getMonth(), d), k = ymd(day), cls = [];
      if (dias[k]) cls.push("has"); if (k === ymd(hoje)) cls.push("today"); if (q.dia === k) cls.push("sel"); if (day < hoje) cls.push("past");
      h += '<button type="button" class="' + cls.join(" ") + '" data-dia="' + k + '"' + (day < hoje ? " disabled" : "") + ' aria-label="' + esc(fLong.format(day)) + '">' + d + "</button>";
    }
    el.innerHTML = h + '</div><p class="small" style="margin:10px 0 0">Os dias com ponto têm eventos.</p>';
    el.querySelectorAll("[data-cal]").forEach(function (b) { b.addEventListener("click", function () { calMes = new Date(calMes.getFullYear(), calMes.getMonth() + Number(b.dataset.cal), 1); desenharCal(q); }); });
    el.querySelectorAll("[data-dia]").forEach(function (b) { b.addEventListener("click", function () { var o = copia(q); o.dia = q.dia === b.dataset.dia ? "" : b.dataset.dia; location.hash = "#/procurar" + qsBuild(o); }); });
  }

  /* ----- evento ----- */
  function pgEvento(id) {
    var e = evento(id); if (!e) return pgNada();
    var g = grupo(e.grupo) || { id: "", nome: "", categoria: "networking", nMembros: 0 };
    var membros = need("memb:" + g.id, function () { return API.membros(g.id); });
    var ps = need("part:" + id, function () { return API.participantes(id); });
    var coms = need("com:" + id, function () { return API.comentarios(id); });
    var orgs = Array.isArray(membros) ? membros.filter(function (m) { return m.org; }) : [];
    var orgNome = orgs.length ? orgs[0].nome : g.nome;
    var d = dt(e.inicio), f = dt(e.fim || e.inicio), r = rsvp(e.id), full = cheio(e), passado = !futuro(e), vagas = e.vagas - e.nConfirmados;
    var semelhantes = proximos().filter(function (x) { return x.id !== e.id && (catEvento(x) === catEvento(e) || x.cidade === e.cidade); }).slice(0, 4);
    var acao;
    if (e.estado === "cancelado") acao = '<button class="btn" disabled>Evento cancelado</button>';
    else if (e.estado === "rascunho") acao = '<button class="btn" disabled>Rascunho (não publicado)</button>';
    else if (passado) acao = '<button class="btn" disabled>Evento terminado</button>';
    else if (r && r.estado === "confirmado" && r.pagamento === "pendente") acao = '<button class="btn btn--lg" type="button" data-act="pagar" data-id="' + e.id + '">' + ic("ticket") + " Pagar bilhete</button>";
    else if (r && r.estado === "confirmado") acao = '<a class="btn btn--ok" href="#/conta">' + ic("check") + (r.pagamento === "pago" ? " Bilhete pago" : " Vai participar") + "</a>";
    else if (r) acao = '<button class="btn btn--line" type="button" data-act="cancelar" data-id="' + e.id + '">Na lista de espera · sair</button>';
    else acao = '<button class="btn btn--lg" type="button" data-act="participar" data-id="' + e.id + '">' + (full ? "Entrar na lista de espera" : ePago(e) ? "Comprar bilhete" : "Participar") + "</button>";
    var gestao = souOrg(e.grupo) ? '<div class="adminbar"><div class="wrap adminbar__in"><span>' + ic("shield") + " Gestão do evento</span>" +
      '<a class="btn btn--sm" href="#/gerir/' + e.id + '">' + ic("list") + " Inscrições e check-in</a>" +
      '<a class="btn btn--line btn--sm" href="#/evento/' + e.id + '/editar">' + ic("edit") + " Editar</a></div></div>" : "";
    var listaP = Array.isArray(ps) ? ps : [];
    document.body.classList.add("has-bar");
    var lux = e.oficial || e.imagem, eb = ebFim(e);
    var cabeca = lux ? '<section class="lux lux--ev" style="--bg:url(img/gala/hero.jpg)"><div class="wrap lux__in lux__in--ev"><div class="lux__txt">' +
        '<span class="lux__k">' + (e.oficial ? "Evento oficial GiLF" : esc(g.nome)) + " · " + esc(e.cidade || "") + "</span><h1>" + esc(e.titulo) + "</h1>" +
        (e.estado === "cancelado" ? '<div class="status status--mau">Este evento foi cancelado pela organização.</div>' : "") +
        '<div class="lux__meta"><span>' + ic("cal") + esc(dataLocal(e)) + "</span><span>" + ic("clock") + esc(horasLocal(e)) + (fora(e) ? " (hora local)" : "") + "</span><span>" + ic("pin") + esc([e.local, e.cidade].filter(Boolean).join(", ")) + "</span>" + (temaDe(e) ? "<span>" + ic("star") + esc(temaDe(e)) + "</span>" : "") + "</div>" +
        (passado ? "" : cdHTML(e.inicio)) +
        '<div class="lux__btns">' + (passado || e.estado !== "publicado" ? "" : '<a class="btn btn--gold btn--lg" href="#" data-scroll="bilhetes">' + (eb ? "Comprar · Early Bird −50%" : "Ver bilhetes") + "</a>") +
          ((e.programa || []).length ? '<a class="btn btn--ghost btn--lg" href="#" data-scroll="programa">' + ic("clock") + " Programa</a>" : "") +
          '<button class="btn btn--ghost btn--lg" type="button" data-act="ics" data-id="' + e.id + '">' + ic("cal") + " Calendário</button></div>" +
        (eb && !passado ? '<p class="lux__eb">' + ic("clock") + " 1.º lote com 50% de desconto até " + esc(fDia(eb)) + ". Depois, preço normal.</p>" : "") +
      "</div>" + (e.imagem ? '<div class="lux__card"><img src="' + esc(e.imagem) + '" alt=""><div><b>' + esc(e.cidade) + "</b>" + desdeHTML(e) + "</div></div>" : "") + "</div></section>" : "";
    var temPac = (e.bilhetes || []).some(function (t) { return t.pacote || t.lote; });
    main.innerHTML = gestao + cabeca + (lux ? "" :
      '<section class="ehead"><div class="wrap"><div class="small">' + esc(cap1(fLong.format(d))) + "</div><h1>" + esc(e.titulo) + "</h1>" +
        (e.estado === "cancelado" ? '<div class="status status--mau">Este evento foi cancelado pela organização.</div>' : "") +
        '<div class="host">' + av(orgNome) + '<div><div class="small">Organizado por</div><b>' + esc(orgNome) + "</b>" + (orgs.length ? ' · <a class="link" href="#/grupo/' + esc(g.id) + '">' + esc(g.nome) + "</a>" : "") + "</div></div></div></section>") +
      '<section class="ebody"><div class="wrap ebody__in"><div>' +
        (lux ? "" : '<div class="ratio" style="border-radius:16px;margin-bottom:22px">' + capa(catEvento(e), e.id, e.oficial, e.imagem, e.imagem ? e.cidade : '') + "</div>") +
        (e.oficial && irmaos(e).length ? '<div class="sib">' + irmaos(e).map(function (x) { return '<a class="sib__a" href="#/evento/' + x.id + '"><span class="sib__k">No mesmo dia · ' + esc(horasLocal(x)) + "</span><b>" + esc(x.titulo) + '</b><span class="small">' + esc(precoTxt(x)) + " · ver bilhetes e programa ›</span></a>"; }).join("") + "</div>" : "") +
        (temPac ? '<div id="bilhetes" class="evtiers"><h2>Bilhetes e pacotes</h2>' + tiersHTML(e) + (ePago(e) ? '<p class="small" style="margin:12px 0 26px">Pagamento: ' + esc(pagTxt(e)) + ". O bilhete com código QR fica válido depois de o pagamento ser confirmado.</p>" : "") + "</div>" : "") +
        programaHTML(e) +
        '<h2>Detalhes</h2><div class="desc">' + esc(e.descricao) + "</div>" +
        (e.link ? '<p style="margin-top:12px"><a class="link" href="' + esc(e.link) + '" target="_blank" rel="noopener">Mais informação ›</a></p>' : "") +
        '<div class="row" style="margin:16px 0 28px">' + (e.certificado ? '<span class="badge badge--line">' + ic("award") + " Com certificado</span>" : "") + '<span class="badge badge--line">' + esc(cat(catEvento(e)).nome) + "</span>" + (e.formato === "online" ? '<span class="badge badge--teal">Online</span>' : "") + "</div>" +
        ((e.bilhetes || []).length && !temPac ? '<h2>Bilhetes</h2><div class="box bils" style="margin-bottom:28px">' + bilAtivos(e).map(function (t) { var rest = restante(e, t); return '<div class="bil"><div><b>' + esc(t.nome) + "</b>" + (t.descricao ? '<div class="small">' + esc(t.descricao) + "</div>" : "") + '</div><div class="bil__p"><b>' + esc(precoBil(t, e)) + "</b>" + (rest != null ? '<div class="small">' + (rest ? rest + " restantes" : "Esgotado") + "</div>" : "") + "</div></div>"; }).join("") +
          (ePago(e) ? '<p class="small" style="margin:12px 0 0">Pagamento: ' + esc(pagTxt(e)) + '. O bilhete com código QR fica válido depois de o pagamento ser confirmado.</p>' : "") + "</div>" : "") +
        '<div class="box" style="margin-bottom:28px"><h3 style="display:flex;gap:8px;align-items:center">' + ic("users") + ' Reuniões B2B</h3><p class="small" style="margin:0">Ao confirmar, indique o que procura. Antes do evento, a organização sugere-lhe pessoas com quem reunir.</p></div>' +
        '<div class="sec__head"><h2>Participantes (' + e.nConfirmados + ")</h2></div>" +
        (ps === undefined ? carregando() : falhou(ps) || (listaP.length ? '<div class="people" style="margin-bottom:28px">' + listaP.slice(0, 12).map(function (p) { var eu = ST.user && p.id === ST.user.id; var org = orgs.some(function (o) { return o.id === p.id; }); return '<div class="person">' + av(p.nome, "av--l") + "<b>" + esc(p.nome) + "</b>" + (eu ? '<span class="role">Você</span>' : org ? '<span class="role">Organizador</span>' : '<span class="small">' + esc(p.cargo || "Membro") + "</span>") + "</div>"; }).join("") + "</div>" + (e.nConfirmados > 12 ? '<p class="small">E mais ' + (e.nConfirmados - 12) + " pessoas.</p>" : "") : '<div class="empty" style="margin-bottom:28px">Seja o primeiro a confirmar.</div>')) +
        "<h2>Comentários" + (Array.isArray(coms) ? " (" + coms.length + ")" : "") + '</h2><div class="box">' +
          (coms === undefined ? carregando() : falhou(coms) || (coms.length ? coms.map(function (c) { var podeApagar = ST.user && (c.autor === ST.user.id || isAdmin()); return '<div class="comment">' + av(c.nome) + "<div><b>" + esc(c.nome) + '</b> <span class="small">' + esc(haQuanto(c.quando)) + "</span>" + (podeApagar ? ' <button class="linkbtn" type="button" data-act="apagar-com" data-id="' + esc(c.id) + '" data-ev="' + e.id + '">Apagar</button>' : "") + "<div>" + esc(c.t) + "</div></div></div>"; }).join("") : '<p class="small" style="margin:0">Ainda sem comentários. Seja o primeiro.</p>')) +
          '<form class="cform" data-form="comentar" data-id="' + e.id + '"><input name="t" placeholder="' + (ST.user ? "Escreva um comentário…" : "Entre para comentar") + '" aria-label="Comentário" required maxlength="1000"><button class="btn btn--sm" type="submit">Enviar</button></form></div>' +
      '</div><aside class="side">' +
        '<a class="box gmini" href="#/grupo/' + esc(g.id) + '" style="display:flex"><div class="ratio">' + capa(g.categoria, g.id) + '</div><div><b style="color:var(--ink)">' + esc(g.nome) + '</b><div class="small">' + g.nMembros + " membros · Grupo público</div></div></a>" +
        '<div class="box facts">' +
          '<div class="fact">' + ic("clock") + "<div><b>" + esc(cap1(fLong.format(d))) + "</b>" + esc(hora(d, tzDe(e))) + " – " + esc(hora(f, tzDe(e))) + (fora(e) ? " (hora local)" : "") + "</div></div>" +
          (e.formato === "online" ? '<div class="fact">' + ic("video") + "<div><b>Evento online</b>O link é enviado a quem confirmar.</div></div>"
            : '<div class="fact">' + ic("pin") + "<div><b>" + esc(e.local || "Local a confirmar") + "</b>" + esc(lugarTxt(e)) + '<br><a class="link" target="_blank" rel="noopener" href="https://www.google.com/maps/search/' + encodeURIComponent([e.local, e.endereco, e.cidade].filter(function (x) { return x && x !== "A confirmar"; }).join(", ")) + '">Abrir no mapa</a></div></div>') +
          '<div class="fact">' + ic("ticket") + "<div><b>" + esc(precoTxt(e)) + "</b>" + (vagas > 0 ? vagas + " lugares disponíveis" : "Esgotado · lista de espera aberta") + (ePago(e) ? "<br>" + esc(pagTxt(e)) : "") + "</div></div>" +
          '<div class="btns"><button class="btn btn--line btn--sm" type="button" data-act="ics" data-id="' + e.id + '">' + ic("cal") + ' Calendário</button><a class="btn btn--line btn--sm" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(e.titulo + " — " + fLong.format(d) + " · " + location.href) + '">' + ic("share") + " Partilhar</a></div></div>" +
      "</aside></div></section>" +
      (semelhantes.length ? '<section class="sec"><div class="wrap"><h2>Eventos semelhantes</h2>' + grade(semelhantes.map(cardEvento)) + "</div></section>" : "") +
      '<div class="ebar"><div class="wrap ebar__in"><div class="ebar__l"><span class="when">' + esc(quando(e.inicio, tzDe(e))) + "</span><b>" + esc(e.titulo) + '</b></div><div class="ebar__r"><div class="ebar__price"><b>' + esc(precoTxt(e)) + "</b>" + (passado || e.estado !== "publicado" ? "" : vagas > 0 ? vagas + " lugares" : "Esgotado") + "</div>" + acao + "</div></div></div>";
  }

  /* ----- grupo ----- */
  function pgGrupo(id, q) {
    var g = grupo(id); if (!g) return pgNada();
    var tab = q.tab || "sobre", membro = souMembro(g.id), org = souOrg(g.id);
    var membros = need("memb:" + g.id, function () { return API.membros(g.id); });
    var lista = Array.isArray(membros) ? membros : [], orgs = lista.filter(function (m) { return m.org; });
    var evs = ST.eventos.filter(function (e) { return e.grupo === g.id && (visivel(e) || org); });
    var prox = evs.filter(futuro).sort(porData), pass = evs.filter(function (e) { return !futuro(e); }).sort(function (a, b) { return porData(b, a); });
    var acoes = (org ? '<a class="btn" href="#/grupo/' + g.id + '/novo-evento">' + ic("plus") + ' Criar evento</a><a class="btn btn--line" href="#/grupo/' + g.id + '/editar">' + ic("edit") + " Editar grupo</a>"
      : membro ? '<button class="btn btn--ok" type="button" data-act="sair-grupo" data-id="' + g.id + '">' + ic("check") + " É membro · sair</button>"
      : '<button class="btn btn--lg" type="button" data-act="juntar" data-id="' + g.id + '"' + (g.estado !== "aprovado" ? " disabled" : "") + ">Juntar-me a este grupo</button>") +
      '<button class="btn btn--line" type="button" data-act="partilhar-grupo" data-id="' + g.id + '">' + ic("share") + " Convidar</button>";
    var adminAcoes = isAdmin() && g.estado !== "aprovado" ? '<div class="adminbar"><div class="wrap adminbar__in"><span>' + ic("shield") + " Grupo " + (g.estado === "pendente" ? "em análise" : "rejeitado") + '</span><button class="btn btn--sm" type="button" data-act="aprovar" data-id="' + g.id + '">Aprovar</button>' + (g.estado === "pendente" ? '<button class="btn btn--line btn--sm" type="button" data-act="rejeitar" data-id="' + g.id + '">Rejeitar</button>' : "") + "</div></div>" : "";
    var corpo;
    if (tab === "eventos") {
      var vista = q.v === "passados" ? pass : prox;
      corpo = '<div><div class="seg"><button type="button" class="' + (q.v !== "passados" ? "on" : "") + '" data-go="#/grupo/' + g.id + '?tab=eventos">Próximos (' + prox.length + ')</button><button type="button" class="' + (q.v === "passados" ? "on" : "") + '" data-go="#/grupo/' + g.id + '?tab=eventos&v=passados">Passados (' + pass.length + ")</button></div>" +
        (vista.length ? vista.map(itemEvento).join("") : '<div class="empty">' + (q.v === "passados" ? "Ainda sem eventos passados." : "Sem eventos marcados." + (org ? ' <a class="link" href="#/grupo/' + g.id + '/novo-evento">Criar o primeiro evento</a>' : "")) + "</div>") + "</div>";
    } else if (tab === "membros") {
      corpo = "<div><h2>Membros (" + g.nMembros + ")</h2>" + (membros === undefined ? carregando() : falhou(membros) || '<div class="people">' + lista.map(function (m) { var eu = ST.user && m.id === ST.user.id; return '<div class="person">' + av(m.nome, "av--l") + "<b>" + esc(m.nome) + "</b>" + (eu ? '<span class="role">Você</span>' : m.org ? '<span class="role">Organizador</span>' : '<span class="small">' + esc(m.cargo || "Membro") + "</span>") + "</div>"; }).join("") + "</div>") +
        (g.nMembros > lista.length && lista.length ? '<p class="small" style="margin-top:14px">E mais ' + (g.nMembros - lista.length) + " membros.</p>" : "") + "</div>";
    } else if (tab === "discussoes") {
      var posts = need("posts:" + g.id, function () { return API.publicacoes(g.id); });
      corpo = "<div><h2>Discussões</h2>" + (membro ? '<form class="box form" data-form="post" data-id="' + g.id + '" style="margin-bottom:16px"><label>Nova publicação<textarea name="t" required maxlength="2000" placeholder="Partilhe uma ideia, pergunta ou oportunidade com o grupo"></textarea></label><div><button class="btn btn--sm" type="submit">Publicar</button></div></form>' : '<div class="note" style="margin-bottom:16px">Junte-se ao grupo para participar nas discussões.</div>') +
        (posts === undefined ? carregando() : falhou(posts) || (posts.length ? '<div class="box">' + posts.map(function (p) { var pode = ST.user && (p.autor === ST.user.id || org); return '<div class="comment">' + av(p.nome) + "<div><b>" + esc(p.nome) + '</b> <span class="small">' + esc(haQuanto(p.quando)) + "</span>" + (pode ? ' <button class="linkbtn" type="button" data-act="apagar-post" data-id="' + esc(p.id) + '" data-g="' + g.id + '">Apagar</button>' : "") + '<div style="white-space:pre-line">' + esc(p.t) + "</div></div></div>"; }).join("") + "</div>" : '<div class="empty">Ainda sem publicações.</div>')) + "</div>";
    } else {
      corpo = '<div><h2>O que fazemos</h2><div class="desc" style="margin-bottom:26px">' + esc(g.descricao) + "</div>" +
        '<div class="sec__head"><h2>Próximos eventos (' + prox.length + ")</h2>" + (prox.length > 2 ? '<a class="link" href="#/grupo/' + g.id + '?tab=eventos">Ver todos</a>' : "") + "</div>" +
        (prox.length ? prox.slice(0, 2).map(itemEvento).join("") : '<div class="empty">Sem eventos marcados.' + (org ? ' <a class="link" href="#/grupo/' + g.id + '/novo-evento">Criar o primeiro evento</a>' : "") + "</div>") + "</div>";
    }
    main.innerHTML = adminAcoes + '<section class="ghead"><div class="wrap ghead__in"><div class="ratio">' + capa(g.categoria, g.id) + "</div><div>" +
        (g.estado === "pendente" ? '<div class="status">' + ic("clock") + " Em análise pela Luadeira</div>" : g.estado === "rejeitado" ? '<div class="status status--mau">Grupo não aprovado</div>' : "") +
        "<h1>" + esc(g.nome) + '</h1><div class="gfacts">' +
          "<div>" + ic("pin") + esc(g.cidade) + (g.cidade === "Online" ? " · encontros online" : g.pais ? ", " + esc(g.pais) : "") + "</div>" +
          "<div>" + ic("users") + g.nMembros + " membros · Grupo público</div>" +
          (orgs.length ? "<div>" + ic("star") + 'Organizado por <b style="color:var(--ink)">' + esc(orgs[0].nome) + "</b>" + (orgs.length > 1 ? " e mais " + (orgs.length - 1) : "") + "</div>" : "") +
          "<div>" + ic(g.categoria) + esc(cat(g.categoria).nome) + (g.desde ? " · desde " + esc(g.desde) : "") + "</div>" +
        '</div><div class="btns">' + acoes + "</div></div></div></section>" +
      '<div class="gtabs"><div class="wrap"><div class="tabs">' + [["sobre", "Sobre"], ["eventos", "Eventos"], ["membros", "Membros"], ["discussoes", "Discussões"]].map(function (t) { return '<a href="#/grupo/' + g.id + "?tab=" + t[0] + '" class="' + (tab === t[0] ? "on" : "") + '">' + t[1] + "</a>"; }).join("") + "</div></div></div>" +
      '<div class="wrap gbody">' + corpo + '<aside><div class="box"><h3>Organizadores</h3>' + (membros === undefined ? carregando() : orgs.length ? orgs.map(function (n) { return '<div class="gmini" style="margin-top:10px">' + av(n.nome) + '<div><b style="color:var(--ink)">' + esc(n.nome) + '</b><div class="small">Organizador</div></div></div>'; }).join("") : '<p class="small">Equipa Luadeira</p>') +
        '</div><div class="box"><h3>Membros</h3><div class="stack" style="margin:8px 0">' + lista.slice(0, 8).map(function (m) { return av(m.nome); }).join("") + '</div><a class="link" href="#/grupo/' + g.id + '?tab=membros">Ver todos (' + g.nMembros + ")</a></div></aside></div>";
  }

  /* ----- criar / editar grupo ----- */
  var wiz = null;
  function pgCriarGrupo() {
    if (!ST.user) { main.innerHTML = '<div class="wrap--n wiz"><h1>Crie o seu grupo</h1><p class="muted">Para criar um grupo precisa de uma conta GiLF Eventos.</p><div class="btns"><button class="btn btn--lg" type="button" data-act="registar" data-then="#/criar-grupo">Registar e continuar</button><button class="btn btn--line btn--lg" type="button" data-act="entrar" data-then="#/criar-grupo">Já tenho conta</button></div></div>'; return; }
    if (!wiz) wiz = { passo: 1, cidade: D.cidades.indexOf(ST.user.cidade) >= 0 ? ST.user.cidade : "", cats: [], nome: "", descricao: "", ok: false };
    var n = 5, p = wiz.passo, corpo = "";
    if (p === 1) corpo = '<h1>Primeiro, onde fica o seu grupo?</h1><p class="muted">Os membros encontram grupos pela cidade. Escolha "Online" se os encontros forem só pela internet.</p><div class="chips" style="margin:18px 0">' + ["Online"].concat(D.cidades).map(function (c) { return '<button type="button" class="chip' + (wiz.cidade === c ? " on" : "") + '" data-wz="cidade" data-v="' + esc(c) + '">' + esc(c) + "</button>"; }).join("") + '</div><div class="form"><label>Outra cidade<input id="wzCidade" value="' + esc(D.cidades.indexOf(wiz.cidade) < 0 && wiz.cidade !== "Online" ? wiz.cidade : "") + '" placeholder="Ex.: Malanje, Namibe, Joanesburgo"></label></div>';
    if (p === 2) corpo = '<h1>Escolha até 3 temas</h1><p class="muted">Ajudam as pessoas certas a encontrar o seu grupo.</p><div class="chips" style="margin-top:18px">' + D.categorias.map(function (c) { return '<button type="button" class="chip' + (wiz.cats.indexOf(c.id) >= 0 ? " on" : "") + '" data-wz="cat" data-v="' + c.id + '">' + ic(c.id) + esc(c.nome) + "</button>"; }).join("") + "</div>";
    if (p === 3) corpo = '<h1>Qual será o nome do grupo?</h1><p class="muted">Escolha um nome claro, que diga o tema e o lugar. Pode mudar mais tarde.</p><div class="form" style="margin-top:18px"><label>Nome do grupo<input id="wzNome" maxlength="70" value="' + esc(wiz.nome) + '" placeholder="Ex.: Líderes do Lobito"></label><span class="hint" id="wzN">' + wiz.nome.length + "/70</span></div>";
    if (p === 4) corpo = '<h1>Descreva o propósito do grupo</h1><p class="muted">As pessoas vão ler isto antes de se juntarem.</p><ul class="small"><li>Qual é o objectivo do grupo?</li><li>Quem deve juntar-se?</li><li>O que vão fazer nos encontros?</li></ul><div class="form"><label>Descrição<textarea id="wzDesc" maxlength="2000" placeholder="Mínimo de 50 caracteres">' + esc(wiz.descricao) + '</textarea></label><span class="hint" id="wzD">' + wiz.descricao.length + " caracteres (mínimo 50)</span></div>";
    if (p === 5) corpo = '<h1>Quase pronto</h1><p class="muted">Reveja o seu grupo.</p><div class="box" style="margin:16px 0"><div class="gmini"><div class="ratio">' + capa(wiz.cats[0] || "networking", "novo" + wiz.nome) + '</div><div><b style="color:var(--ink)">' + esc(wiz.nome) + '</b><div class="small">' + esc(wiz.cidade) + " · " + wiz.cats.map(function (c) { return esc(cat(c).nome); }).join(", ") + '</div></div></div><p class="small" style="margin:12px 0 0;white-space:pre-line">' + esc(wiz.descricao) + "</p></div>" +
      '<div class="form"><label class="check"><input type="checkbox" id="wzOk"' + (wiz.ok ? " checked" : "") + "> Li e aceito as Regras da Comunidade GiLF: respeito, sem spam, eventos reais e abertos. " + (isAdmin() ? "" : "O grupo fica em análise pela Luadeira Digital Angola.") + "</label></div>";
    function pode() { return p === 1 ? !!wiz.cidade : p === 2 ? wiz.cats.length > 0 : p === 3 ? wiz.nome.trim().length >= 4 : p === 4 ? wiz.descricao.trim().length >= 50 : wiz.ok; }
    main.innerHTML = '<div class="wrap--n wiz"><div class="small" style="margin-bottom:8px">Passo ' + p + " de " + n + '</div><div class="prog"><i style="width:' + (p / n * 100) + '%"></i></div>' + corpo +
      '<div class="wiz__nav"><button class="btn btn--line" type="button" data-wznav="-1"' + (p === 1 ? " disabled" : "") + '>Voltar</button><button class="btn" type="button" id="wzNext" data-wznav="1"' + (pode() ? "" : " disabled") + ">" + (p === n ? "Criar grupo" : "Seguinte") + "</button></div></div>";
    function refresh() { document.getElementById("wzNext").disabled = !pode(); }
    var ci = document.getElementById("wzCidade"); if (ci) ci.addEventListener("input", function () { wiz.cidade = ci.value.trim(); main.querySelectorAll("[data-wz=cidade]").forEach(function (b) { b.classList.remove("on"); }); refresh(); });
    var no = document.getElementById("wzNome"); if (no) no.addEventListener("input", function () { wiz.nome = no.value; document.getElementById("wzN").textContent = no.value.length + "/70"; refresh(); });
    var de = document.getElementById("wzDesc"); if (de) de.addEventListener("input", function () { wiz.descricao = de.value; document.getElementById("wzD").textContent = de.value.length + " caracteres (mínimo 50)"; refresh(); });
    var okc = document.getElementById("wzOk"); if (okc) okc.addEventListener("change", function () { wiz.ok = okc.checked; refresh(); });
    main.querySelectorAll("[data-wz]").forEach(function (b) { b.addEventListener("click", function () {
      if (b.dataset.wz === "cidade") wiz.cidade = b.dataset.v;
      else { var i = wiz.cats.indexOf(b.dataset.v); if (i >= 0) wiz.cats.splice(i, 1); else if (wiz.cats.length < 3) wiz.cats.push(b.dataset.v); else toast("Pode escolher até 3 temas"); }
      pgCriarGrupo();
    }); });
    main.querySelectorAll("[data-wznav]").forEach(function (b) { b.addEventListener("click", async function () {
      var dir = Number(b.dataset.wznav);
      if (dir > 0 && p === n) {
        b.disabled = true;
        try {
          var dados = { nome: wiz.nome.trim(), cidade: wiz.cidade, categoria: wiz.cats[0], temas: wiz.cats.slice(), descricao: wiz.descricao.trim() };
          var id = await acao(function () { return API.criarGrupo(dados); });
          wiz = null; location.hash = "#/grupo/" + id;
          setTimeout(function () { var g = grupo(id); abrir('<div class="okmark">' + ic("check") + '</div><h2 id="mTitle">Grupo criado!</h2><p class="muted">' + (g && g.estado === "aprovado" ? "O grupo já está visível para todos." : "O grupo fica visível para todos depois da aprovação da Luadeira. Entretanto, já pode preparar o primeiro evento.") + '</p><div class="btns"><a class="btn" href="#/grupo/' + id + '/novo-evento">Criar o primeiro evento</a>' + (g && g.estado !== "aprovado" ? '<a class="btn btn--wa" target="_blank" rel="noopener" href="' + wa("Criei um grupo no GiLF Eventos e peço a aprovação:\n\n" + dados.nome + "\n" + dados.cidade + "\n\n" + dados.descricao) + '">Avisar a Luadeira</a>' : "") + "</div>"); }, 80);
        } catch (e) { b.disabled = false; }
        return;
      }
      wiz.passo = Math.max(1, Math.min(n, p + dir)); pgCriarGrupo(); window.scrollTo(0, 0);
    }); });
  }

  function camposPagOrg(P) { P = P || {};
    return '<label>Titular da conta<input name="p_titular" maxlength="120" value="' + esc(P.titular || "") + '"></label><div class="two"><label>Banco<input name="p_banco" maxlength="80" value="' + esc(P.banco || "") + '"></label><label>IBAN<input name="p_iban" maxlength="40" value="' + esc(P.iban || "") + '" placeholder="AO06 ..."></label></div>' +
      '<label>Número Multicaixa Express<input name="p_mcx" maxlength="20" value="' + esc(P.mcx || "") + '" placeholder="9xx xxx xxx"></label><label>Instruções (opcional)<textarea name="p_instrucoes" maxlength="400">' + esc(P.instrucoes || "") + "</textarea></label>"; }
  function pgEditarGrupo(id) {
    var g = grupo(id); if (!g) return pgNada();
    if (!souOrg(id)) return semPermissao();
    main.innerHTML = '<div class="wrap--n wiz"><div class="small"><a class="link" href="#/grupo/' + g.id + '">' + esc(g.nome) + '</a></div><h1>Editar grupo</h1><form class="form" data-form="editar-grupo" data-id="' + g.id + '">' +
      '<label>Nome<input name="nome" required maxlength="70" value="' + esc(g.nome) + '"></label>' +
      '<div class="two"><label>Cidade<input name="cidade" required list="dl-cidades" value="' + esc(g.cidade) + '"></label><label>Categoria principal<select name="categoria">' + D.categorias.map(function (c) { return '<option value="' + c.id + '"' + (g.categoria === c.id ? " selected" : "") + ">" + esc(c.nome) + "</option>"; }).join("") + "</select></label></div>" +
      '<label>Descrição<textarea name="descricao" required minlength="50" maxlength="2000">' + esc(g.descricao) + "</textarea></label>" +
      '<fieldset class="box" style="margin:6px 0"><legend><b>Dados para receber os pagamentos dos bilhetes</b></legend><p class="small" style="margin-top:0">Aparecem a quem reserva um bilhete pago nos seus eventos. Com a Bilheteira GiLF activa, os compradores pagam à Luadeira e nós transferimos-lhe o valor depois do evento, para esta conta.</p><div id="pgOrg"><div class="loading"><span></span>A carregar…</div></div></fieldset>' +
      (isAdmin() ? '<div class="two"><label>Estado<select name="estado">' + [["aprovado", "Aprovado"], ["pendente", "Em análise"], ["rejeitado", "Rejeitado"]].map(function (o) { return '<option value="' + o[0] + '"' + (g.estado === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + '</select></label><label class="check" style="align-self:end"><input type="checkbox" name="destaque"' + (g.destaque ? " checked" : "") + "> Grupo em destaque na página inicial</label></div>" : "") +
      '<div class="btns"><button class="btn btn--lg" type="submit">Guardar</button><a class="btn btn--line btn--lg" href="#/grupo/' + g.id + '">Cancelar</a>' + (isAdmin() ? '<button class="btn btn--line btn--lg danger" type="button" data-act="apagar-grupo" data-id="' + g.id + '">' + ic("trash") + " Apagar grupo</button>" : "") + "</div></form>" +
      (isAdmin() ? '<div class="box" style="margin-top:26px"><h3>Organizadores</h3><p class="small">Indique o email de uma conta existente para a tornar organizadora deste grupo.</p><form class="cform" data-form="organizador" data-id="' + g.id + '"><input name="email" type="email" required placeholder="email@exemplo.com" aria-label="Email"><button class="btn btn--sm" type="submit">Tornar organizador</button></form></div>' : "") + "</div>";
    var po = document.getElementById("pgOrg"); if (po) (API.pagamentoGrupo ? API.pagamentoGrupo(id) : Promise.resolve({})).catch(function () { return {}; }).then(function (P) { var el = document.getElementById("pgOrg"); if (el) el.innerHTML = camposPagOrg(P); });
  }

  /* ----- criar / editar evento ----- */
  function formEvento(g, e, gruposEscolha) {
    var novo = !e, d = e ? dt(e.inicio) : addD(new Date(), 7), f = e ? dt(e.fim || e.inicio) : null;
    var hi = e ? hm(d) : "18:00", hf = e ? hm(f) : "20:00";
    return '<form class="form" data-form="evento" data-id="' + (e ? e.id : "") + '" data-g="' + (g ? g.id : "") + '">' +
      (gruposEscolha ? '<label>Grupo<select name="grupo" required>' + gruposEscolha.map(function (x) { return '<option value="' + x.id + '">' + esc(x.nome) + "</option>"; }).join("") + "</select></label>" : "") +
      '<label>Título<input name="titulo" required maxlength="110" value="' + esc(e ? e.titulo : "") + '" placeholder="Ex.: Café de Líderes de Janeiro"></label>' +
      '<div class="two"><label>Data<input name="data" type="date" required value="' + ymd(d) + '"' + (novo ? ' min="' + ymd(new Date()) + '"' : "") + '></label><label>Formato<select name="formato" id="evFmt"><option value="presencial">Presencial</option><option value="online"' + (e && e.formato === "online" ? " selected" : "") + ">Online</option></select></label></div>" +
      '<div class="two"><label>Início<input name="hi" type="time" required value="' + hi + '"></label><label>Fim<input name="hf" type="time" required value="' + hf + '"></label></div>' +
      '<div id="evLocal"' + (e && e.formato === "online" ? " hidden" : "") + '><div class="two"><label>Local<input name="local" value="' + esc(e ? e.local : "") + '" placeholder="Nome do espaço"></label><label>Bairro / endereço<input name="endereco" value="' + esc(e ? e.endereco : "") + '" placeholder="Ex.: Talatona"></label></div>' +
        '<label style="margin-top:14px">Cidade<input name="cidade" list="dl-cidades" value="' + esc(e ? (e.cidade === "Online" ? "" : e.cidade) : g && g.cidade !== "Online" ? g.cidade : "") + '"></label></div>' +
      '<div class="two"><label>Lugares (total do evento)<input name="vagas" type="number" min="1" max="20000" value="' + (e ? e.vagas : 40) + '" required></label>' +
        '<label>Moeda dos bilhetes<select name="moeda">' + [["AOA", "Kwanza (Kz)"], ["EUR", "Euro (€)"], ["AED", "Dirham (AED)"], ["USD", "Dólar (US$)"]].map(function (o) { return '<option value="' + o[0] + '"' + ((e ? e.moeda : "AOA") === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></label></div>" +
      '<label>Imagem de capa (endereço, opcional)<input name="imagem" value="' + esc(e ? e.imagem || "" : "") + '" placeholder="https://… ou img/…"></label>' +
      '<fieldset class="bilfs"><legend>Bilhetes</legend><p class="hint">Sem tipos de bilhete, o evento é gratuito. Preço vazio = "sob consulta"; 0 = gratuito. Quantidade vazia = sem limite próprio. <b>Lotes:</b> dê o mesmo «Pacote» a vários bilhetes (ex.: Early Bird e Normal) e indique as datas «À venda de / até»; fora dessas datas o lote não se vende e o site mostra o preço normal riscado.</p><div id="bilRows">' +
        ((e && (e.bilhetes || []).length) ? e.bilhetes : (e && e.preco > 0) ? [{ id: "geral", nome: "Geral", preco: e.preco }] : []).map(linhaBilhete).join("") +
      '</div><button class="btn btn--line btn--sm" type="button" data-act="bil-add">' + ic("plus") + " Tipo de bilhete</button></fieldset>" +
      '<label>Descrição<textarea name="descricao" required minlength="20" maxlength="5000" placeholder="O que vai acontecer, para quem é e o que levar">' + esc(e ? e.descricao : "") + "</textarea></label>" +
      '<label>Link com mais informação (opcional)<input name="link" type="url" value="' + esc(e ? e.link : "") + '" placeholder="https://"></label>' +
      '<label class="check"><input type="checkbox" name="certificado"' + (e && e.certificado ? " checked" : "") + "> Emitir certificado de participação</label>" +
      (isAdmin() ? '<label class="check"><input type="checkbox" name="oficial"' + (e && e.oficial ? " checked" : "") + "> Evento oficial GiLF (destaque dourado)</label>" +
        '<label class="check"><input type="checkbox" name="patrocinado"' + (e && e.patrocinado ? " checked" : "") + "> Evento patrocinado (aparece em «Em destaque» na página inicial)</label>" : "") +
      (e ? '<label>Estado<select name="estado">' + [["publicado", "Publicado"], ["rascunho", "Rascunho (só organizadores vêem)"], ["cancelado", "Cancelado"]].map(function (o) { return '<option value="' + o[0] + '"' + (e.estado === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></label>" : "") +
      '<div class="btns"><button class="btn btn--lg" type="submit">' + (novo ? "Publicar evento" : "Guardar alterações") + '</button><a class="btn btn--line btn--lg" href="' + (e ? "#/evento/" + e.id : g ? "#/grupo/" + g.id : "#/admin/eventos") + '">Cancelar</a>' +
      (e ? '<button class="btn btn--line btn--lg danger" type="button" data-act="apagar-evento" data-id="' + e.id + '">' + ic("trash") + " Apagar</button>" : "") + "</div></form>";
  }
  function linhaBilhete(t) {
    t = t || {};
    return '<div class="bilrow"><input type="hidden" name="b_id" value="' + esc(t.id || "") + '"><label>Nome<input name="b_nome" maxlength="40" value="' + esc(t.nome || "") + '" placeholder="Ex.: Normal, VIP, Estudante"></label>' +
      '<label>Preço (Kz)<input name="b_preco" type="number" min="0" step="100" value="' + (t.preco == null ? "" : t.preco) + '"></label><label>Quantidade<input name="b_lot" type="number" min="1" value="' + (t.lotacao == null ? "" : t.lotacao) + '"></label>' +
      '<label class="bilrow__d">Descrição<input name="b_desc" maxlength="120" value="' + esc(t.descricao || "") + '" placeholder="Opcional"></label>' +
      '<label>Pacote<input name="b_pac" maxlength="40" value="' + esc(t.pacote || "") + '" placeholder="Ex.: Gala & Jantar"></label><label>Lote<input name="b_lote" maxlength="40" value="' + esc(t.lote || "") + '" placeholder="Ex.: Early Bird −50%"></label>' +
      '<label>À venda de<input name="b_desde" type="date" value="' + esc(t.desde || "") + '"></label><label>até<input name="b_ate" type="date" value="' + esc(t.ate || "") + '"></label><button class="btn btn--line btn--sm danger" type="button" data-act="bil-del" aria-label="Remover este tipo de bilhete">' + ic("trash") + "</button></div>";
  }
  function ligarFormEvento() { var fmt = document.getElementById("evFmt"); if (fmt) fmt.addEventListener("change", function () { document.getElementById("evLocal").hidden = fmt.value === "online"; }); }
  function pgNovoEvento(gid) {
    var g = grupo(gid); if (!g) return pgNada(); if (!souOrg(gid)) return semPermissao();
    main.innerHTML = '<div class="wrap--n wiz"><div class="small"><a class="link" href="#/grupo/' + g.id + '">' + esc(g.nome) + "</a></div><h1>Criar um evento</h1>" + formEvento(g, null) + "</div>"; ligarFormEvento();
  }
  function pgEditarEvento(id) {
    var e = evento(id); if (!e) return pgNada(); if (!souOrg(e.grupo)) return semPermissao();
    main.innerHTML = '<div class="wrap--n wiz"><div class="small"><a class="link" href="#/evento/' + e.id + '">' + esc(e.titulo) + "</a></div><h1>Editar evento</h1>" + formEvento(grupo(e.grupo), e) + "</div>"; ligarFormEvento();
  }

  /* ----- gerir inscrições e check-in ----- */
  var scan = null;
  function pararCamera() { if (scan) { scan.ativo = false; if (scan.stream) scan.stream.getTracks().forEach(function (t) { t.stop(); }); scan = null; } }
  function pgGerir(eid, q) {
    var e = evento(eid); if (!e) return pgNada(); if (!souOrg(e.grupo)) return semPermissao();
    var lista = need("insc:" + eid, function () { return API.listaInscricoes(eid); });
    var L = Array.isArray(lista) ? lista : [], fl = (q.f || "").toLowerCase();
    var conf = L.filter(function (i) { return i.estado === "confirmado"; }), esp = L.filter(function (i) { return i.estado === "espera"; }), pres = L.filter(function (i) { return i.check_in_em; });
    var vis = L.filter(function (i) { return (!fl || (i.nome + " " + i.email + " " + i.telefone + " " + i.codigo).toLowerCase().indexOf(fl) >= 0) && (!q.p || i.pagamento === q.p); });
    var soma = function (a) { return a.reduce(function (x, i) { return x + (i.valor || 0); }, 0); };
    var pagos = conf.filter(function (i) { return i.pagamento === "pago"; }), porPagar = conf.filter(function (i) { return i.pagamento === "pendente"; });
    var camAberta = !!scan;
    main.innerHTML = '<div class="wrap" style="padding:26px 0 50px"><div class="small"><a class="link" href="#/evento/' + e.id + '">' + esc(e.titulo) + "</a> · " + esc(quando(e.inicio, tzDe(e))) + "</div><h1>Inscrições e check-in</h1>" +
      '<div class="stats"><div class="stat"><b>' + conf.length + "</b><span>confirmados de " + e.vagas + '</span></div><div class="stat"><b>' + pres.length + '</b><span>presentes</span></div><div class="stat"><b>' + esp.length + '</b><span>em lista de espera</span></div><div class="stat"><b>' + Math.max(0, e.vagas - conf.length) + "</b><span>lugares livres</span></div>" +
        (ePago(e) ? '<div class="stat stat--ok"><b>' + esc(kz(soma(pagos), e.moeda)) + "</b><span>recebido · " + pagos.length + ' bilhetes pagos</span></div><div class="stat stat--gold"><b>' + esc(kz(soma(porPagar), e.moeda)) + "</b><span>por receber · " + porPagar.length + " reservas</span></div>" : "") + "</div>" +
      (e.bilheteira ? blocoBilheteira(e) : "") +
      '<div class="box checkin"><h2 style="font-size:1.15rem">Check-in à entrada</h2><form class="cform" data-form="checkin" data-id="' + e.id + '"><input name="codigo" required placeholder="Código do bilhete (ex.: GE-AB12CD)" aria-label="Código do bilhete" autocomplete="off" style="text-transform:uppercase"><button class="btn" type="submit">' + ic("check") + ' Registar</button><button class="btn btn--line" type="button" data-act="camera" data-id="' + e.id + '">' + ic("qr") + " Ler QR</button></form>" +
        '<div id="camBox"' + (camAberta ? "" : " hidden") + '><video id="cam" playsinline muted></video><button class="btn btn--line btn--sm" type="button" data-act="parar-camera">Parar câmara</button></div><div id="ciMsg" aria-live="polite"></div></div>' +
      '<div class="sec__head" style="margin-top:26px"><h2>Lista (' + L.length + ')</h2><div class="btns"><input class="search-in" id="gF" type="search" placeholder="Procurar nome, telefone, código" value="' + esc(q.f || "") + '" aria-label="Procurar">' +
        (ePago(e) ? '<select class="search-in" id="gP" aria-label="Filtrar por pagamento"><option value="">Todos os pagamentos</option>' + [["pendente", "Por pagar"], ["pago", "Pagos"], ["gratis", "Gratuitos"]].map(function (o) { return '<option value="' + o[0] + '"' + (q.p === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select>" : "") + '<button class="btn btn--line btn--sm" type="button" data-act="csv-insc" data-id="' + e.id + '">' + ic("download") + " Exportar CSV</button></div></div>" +
      (lista === undefined ? carregando() : falhou(lista) || (vis.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Presente</th><th>Nome</th><th>Contacto</th><th>Estado</th><th>Bilhete</th><th>Pagamento</th><th>Código</th><th class="hide-s">Procura</th></tr></thead><tbody>' +
        vis.map(function (i) { return '<tr><td><input type="checkbox" aria-label="Presente: ' + esc(i.nome) + '" data-pres="' + esc(i.id) + '"' + (i.check_in_em ? " checked" : "") + (i.estado !== "confirmado" || i.pagamento === "pendente" ? " disabled" : "") + "></td><td><b>" + esc(i.nome) + '</b><div class="small">' + esc([i.cargo, i.organizacao].filter(Boolean).join(" · ")) + "</div></td><td>" + (i.telefone ? '<a class="link" target="_blank" rel="noopener" href="' + wa("Olá " + String(i.nome).split(" ")[0] + ", sobre o evento «" + e.titulo + "»: ", i.telefone) + '">' + esc(i.telefone) + "</a><br>" : "") + '<span class="small">' + esc(i.email || "") + "</span></td><td>" + (i.estado === "confirmado" ? '<span class="badge badge--ok">Confirmado</span>' : '<span class="badge badge--line">Espera</span>') + "</td><td>" + esc(i.tipo_bilhete || "Geral") + '<div class="small">' + (i.valor ? esc(kz(i.valor, e.moeda)) : i.pagamento === "gratis" ? "Grátis" : "Sob consulta") + "</div></td><td>" + celulaPagamento(i, e) + '</td><td class="code">' + esc(i.codigo) + '</td><td class="hide-s small">' + esc(i.objectivo || "") + (i.quer_b2b ? " · B2B" : "") + "</td></tr>"; }).join("") + "</tbody></table></div>" : '<div class="empty">Ainda sem inscrições.</div>')) + "</div>";
    if (camAberta && scan.stream) { var v = document.getElementById("cam"); v.srcObject = scan.stream; v.play().catch(function () {}); scan.video = v; }
    var gp = document.getElementById("gP"); if (gp) gp.addEventListener("change", function () { q.p = gp.value; location.hash = "#/gerir/" + eid + qsBuild(copia(q)); });
    var gf = document.getElementById("gF"); if (gf) gf.addEventListener("input", function () { q.f = gf.value; history.replaceState(null, "", "#/gerir/" + eid + qsBuild(copia(q))); pgGerir(eid, q); var n = document.getElementById("gF"); n.focus(); n.setSelectionRange(n.value.length, n.value.length); });
    main.querySelectorAll("[data-pres]").forEach(function (c) { c.addEventListener("change", function () { acao(function () { return API.marcarPresenca(c.dataset.pres, c.checked); }, c.checked ? "Presença registada" : "Presença removida", ["insc:" + eid]).catch(function () {}); }); });
  }
  function blocoBilheteira(e) {
    var B = need("bil:" + e.id, function () { return API.bilheteiraResumo(e.id); }), b = Array.isArray(B) ? B[0] : null;
    return '<div class="box" style="margin:18px 0"><h2 style="font-size:1.15rem;margin-top:0">' + ic("check") + " Bilheteira GiLF</h2>" + (B === undefined ? carregando() : falhou(B) || (b ?
      '<div class="stats"><div class="stat"><b>' + b.bilhetes + '</b><span>bilhetes pagos</span></div><div class="stat"><b>' + esc(kz(b.bruto, e.moeda)) + '</b><span>vendas</span></div><div class="stat"><b>' + esc(String(b.taxa).replace(".", ",")) + "% · " + esc(kz(b.comissao, e.moeda)) + '</b><span>taxa GiLF</span></div><div class="stat stat--ok"><b>' + esc(kz(b.liquido, e.moeda)) + '</b><span>para si</span></div><div class="stat"><b>' + esc(kz(b.liquidado, e.moeda)) + '</b><span>já transferido</span></div><div class="stat stat--gold"><b>' + esc(kz(b.por_liquidar, e.moeda)) + "</b><span>por transferir</span></div></div>" +
      '<p class="small">Os pagamentos são recebidos pela Luadeira Digital Angola e confirmados pela equipa GiLF. O valor é transferido para a conta indicada na sua página de organizador' + (b.iban_org ? " (IBAN " + esc(b.iban_org) + ")" : ' — <a class="link" href="#/grupo/' + e.grupo + '/editar">indique o seu IBAN</a>') + ".</p>"
      : '<div class="empty">Sem dados.</div>')) + "</div>";
  }
  function celulaPagamento(i, e) {
    var comp = i.comprovativo ? '<div class="small" title="Indicado pelo comprador">Operação: ' + esc(i.comprovativo) + "</div>" : "";
    if (i.pagamento === "gratis") return '<span class="small">Gratuito</span>';
    if (e.bilheteira && !isAdmin()) return (i.pagamento === "pago" ? '<span class="badge badge--ok">' + ic("check") + " Pago</span>" : '<span class="badge badge--gold">Por pagar</span>') + comp + '<div class="small">Confirmado pela Bilheteira GiLF</div>';
    if (i.pagamento === "pago") return '<span class="badge badge--ok">' + ic("check") + ' Pago</span><div class="small">' + esc((i.metodo || "") + (i.pago_em ? " · " + fCurta.format(dt(i.pago_em)) : "")) + '</div><button class="linkbtn small" type="button" data-act="anular-pag" data-id="' + esc(i.id) + '" data-ev="' + e.id + '">Anular</button>';
    if (i.estado !== "confirmado") return '<span class="small">Paga quando tiver lugar</span>';
    return '<span class="badge badge--gold">Por pagar</span>' + (i.expira_em ? '<div class="small">até ' + esc(fCurta.format(dt(i.expira_em)) + " " + fHora.format(dt(i.expira_em))) + "</div>" : "") +
      comp + '<button class="btn btn--sm" type="button" data-act="conf-pag" data-id="' + esc(i.id) + '" data-ev="' + e.id + '" data-valor="' + (i.valor || "") + '" data-nome="' + esc(i.nome) + '">Confirmar pagamento</button>';
  }
  async function fazerCheckIn(eid, cod) {
    var html;
    try {
      var r = await API.checkIn(eid, cod);
      html = '<div class="ci ' + (r.ok ? (r.ja ? "ci--ja" : "ci--ok") : "ci--mau") + '">' + (r.ok ? ic("check") + " <b>" + esc(r.nome) + "</b> " + (r.ja ? "já tinha entrado." : "— entrada registada.") : esc(r.msg)) + "</div>";
      if (navigator.vibrate) navigator.vibrate(r.ok ? 80 : [60, 60, 60]);
      if (r.ok && !r.ja) { delete C["insc:" + eid]; try { C["insc:" + eid] = await API.listaInscricoes(eid); } catch (x) {} if (/^#\/gerir\//.test(location.hash)) render(); }
    } catch (e) { html = '<div class="ci ci--mau">' + esc(e.message) + "</div>"; }
    var msg = document.getElementById("ciMsg"); if (msg) msg.innerHTML = html;
  }
  async function abrirCamera(eid) {
    if (!("BarcodeDetector" in window) || !navigator.mediaDevices) { toast("Este browser não lê QR. Escreva o código, ou use o Chrome no Android.", true); return; }
    try {
      pararCamera();
      var det = new window.BarcodeDetector({ formats: ["qr_code"] });
      var stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      var v = document.getElementById("cam"); document.getElementById("camBox").hidden = false; v.srcObject = stream; await v.play();
      scan = { ativo: true, stream: stream, ultimo: "", quando: 0, video: v };
      var s = scan;
      (async function loop() {
        if (!s.ativo) return;
        try { var cods = await det.detect(s.video); if (cods.length) { var t = cods[0].rawValue; if (t !== s.ultimo || Date.now() - s.quando > 4000) { s.ultimo = t; s.quando = Date.now(); await fazerCheckIn(eid, t); } } } catch (e) {}
        setTimeout(loop, 350);
      })();
    } catch (e) { toast("Não foi possível abrir a câmara: " + e.message, true); }
  }
  function csv(linhas, nome) {
    var txt = linhas.map(function (l) { return l.map(function (c) { c = String(c == null ? "" : c); return /[",;\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(";"); }).join("\r\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + txt], { type: "text/csv;charset=utf-8" })); a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  }

  /* ----- conta ----- */
  function pgConta(q) {
    if (!ST.user) { main.innerHTML = '<div class="wrap--n wiz"><h1>A minha conta</h1><p class="muted">Entre para ver os seus bilhetes, grupos e pontos.</p><div class="btns"><button class="btn" type="button" data-act="entrar">Entrar</button><button class="btn btn--line" type="button" data-act="registar">Registar</button></div></div>'; return; }
    var tab = q.tab || "eventos", u = ST.user;
    var lista = Object.keys(ST.rsvps).map(evento).filter(Boolean).sort(porData);
    var prox = lista.filter(futuro), pass = lista.filter(function (e) { return !futuro(e); });
    var corpo;
    if (tab === "grupos") {
      var gs = ST.grupos.filter(function (g) { return souMembro(g.id); });
      corpo = '<div class="sec__head"><h2>Os meus grupos</h2><a class="btn btn--sm" href="#/criar-grupo">' + ic("plus") + " Criar grupo</a></div>" + (gs.length ? grade(gs.map(cardGrupo), "grid--3") : '<div class="empty">Ainda não pertence a nenhum grupo. <a class="link" href="#/procurar?tipo=grupos">Explorar grupos</a></div>');
    } else if (tab === "pacotes") {
      var PP = need("ped:meus", API.meusPedidos);
      corpo = '<div class="sec__head"><h2>Os meus pacotes</h2><a class="btn btn--sm" href="#/publicar?ver=planos">' + ic("plus") + " Novo pacote</a></div>" +
        (PP === undefined ? carregando() : falhou(PP) || (PP.length ? '<div class="peds">' + PP.map(function (p) { var est = EST_PED[p.estado] || [p.estado, ""];
          return '<article class="ped"><div><span class="lux__k">' + esc(NOME_PLANO[p.plano]) + "</span><h3>" + esc(alvoPedido(p) || NOME_PLANO[p.plano]) + '</h3><div class="small">Ref. ' + esc(p.referencia) + " · " + esc(fCurta.format(new Date(p.criado_em))) + (p.plano === "destaque" ? " · " + p.qtd + " dias" : p.plano === "pro" || p.plano === "anuncio" ? " · " + p.qtd + (p.qtd === 1 ? " mês" : " meses") : "") + (p.fim && p.estado === "activo" ? " · até " + esc(fCurta.format(new Date(p.fim))) : "") + "</div>" + (p.nota_admin ? '<div class="small">' + esc(p.nota_admin) + "</div>" : "") + "</div>" +
            '<div class="ped__r"><span class="badge ' + est[1] + '">' + esc(est[0]) + "</span>" + (p.valor ? "<b>" + esc(kz(p.valor)) + "</b>" : "") +
            (p.estado === "por_pagar" ? '<button class="btn btn--sm" type="button" data-act="pedver" data-id="' + p.id + '">Pagar</button>' : '<button class="btn btn--sm btn--line" type="button" data-act="pedver" data-id="' + p.id + '">Detalhes</button>') +
            (["orcamento", "por_pagar", "em_verificacao"].indexOf(p.estado) >= 0 ? '<button class="linkbtn small" type="button" data-act="pedcancel" data-id="' + p.id + '">Cancelar</button>' : "") + "</div></article>"; }).join("") + "</div>"
          : '<div class="empty">Ainda não tem pacotes. <a class="link" href="#/publicar?ver=planos">Ver os planos</a></div>'));
    } else if (tab === "perfil") {
      corpo = '<div style="max-width:620px"><h2>Perfil</h2><form class="form" data-form="perfil">' +
        '<label>Email<input value="' + esc(u.email || "") + '" disabled></label>' + camposPerfil(u) + '<div><button class="btn" type="submit">Guardar</button></div></form>' +
        '<h2 style="margin-top:30px">Alterar palavra-passe</h2><form class="form" data-form="nova-pw"><label>Nova palavra-passe<input name="pw" type="password" minlength="6" required autocomplete="new-password"></label><div><button class="btn btn--line" type="submit">Alterar</button></div></form></div>';
    } else {
      corpo = '<div class="points" style="margin-bottom:22px"><b>' + pontos() + '</b><div><strong style="color:#f2dfab">Pontos de liderança</strong><br><span class="small" style="color:#d8c8a6">Participações, grupos, grupos que organiza e perfil completo. Os membros mais activos são indicados à Comissão dos Prémios Líderes Angola.</span></div></div>' +
        "<h2>Próximos (" + prox.length + ")</h2>" +
        (prox.length ? prox.map(function (e) {
          var r = rsvp(e.id), ok = r.estado === "confirmado", porPagar = ok && r.pagamento === "pendente", valido = ok && !porPagar;
          var badge = !ok ? '<span class="badge badge--line">Lista de espera</span>' : porPagar ? '<span class="badge badge--gold">Por pagar</span>' : r.pagamento === "pago" ? '<span class="badge badge--ok">' + ic("check") + " Pago</span>" : '<span class="badge badge--ok">Confirmado</span>';
          return '<div class="ticket"><a class="ratio" href="#/evento/' + e.id + '">' + capa(catEvento(e), e.id, e.oficial, e.imagem, e.imagem ? e.cidade : '') + "</a><div>" + badge +
            '<div class="when" style="margin-top:6px">' + esc(quando(e.inicio, tzDe(e))) + '</div><h3 style="margin:2px 0"><a href="#/evento/' + e.id + '">' + esc(e.titulo) + '</a></h3><div class="small">' + esc(lugarTxt(e)) + "</div>" +
            ((r.tipo || r.valor) ? '<div class="small"><b>' + esc(r.tipo || "Geral") + "</b>" + (r.valor ? " · " + esc(kz(r.valor, e.moeda)) : "") + "</div>" : "") +
            '<div class="code" style="margin:6px 0">' + esc(r.codigo) + "</div>" +
            (porPagar && r.expira ? '<div class="small">Pague até ' + esc(fCurta.format(dt(r.expira)) + " " + fHora.format(dt(r.expira))) + "</div>" : "") +
            '<div class="btns">' + (porPagar ? '<button class="btn btn--sm" type="button" data-act="pagar" data-id="' + e.id + '">' + ic("ticket") + " Pagar</button>" : "") + '<button class="btn btn--line btn--sm" type="button" data-act="ics" data-id="' + e.id + '">Calendário</button><button class="btn btn--line btn--sm" type="button" data-act="cancelar" data-id="' + e.id + '">Cancelar</button></div></div>' +
            (valido ? '<div class="qr" data-qr="' + esc(r.codigo + "|" + e.id) + '" role="img" aria-label="Código QR de entrada"></div>' : porPagar ? '<div class="qr qr--off" aria-label="QR disponível após o pagamento">QR após o pagamento</div>' : "<div></div>") + "</div>";
        }).join("") : '<div class="empty">Sem eventos marcados. <a class="link" href="#/procurar">Encontrar eventos</a></div>') +
        (pass.length ? '<h2 style="margin-top:28px">Passados</h2>' + pass.map(itemEvento).join("") : "");
    }
    main.innerHTML = '<div class="wrap"><div class="phead">' + av(u.nome || u.email, "av--xl") + '<div><h1 style="margin:0">' + esc(u.nome || u.email) + '</h1><div class="muted">' + esc([u.cargo, u.organizacao].filter(Boolean).join(" · ")) + '</div><div class="small">' + esc(u.cidade || "") + " · " + Object.keys(ST.membros).length + " grupos · " + prox.length + " próximos eventos" + (isAdmin() ? ' · <a class="link" href="#/admin">Administrador</a>' : "") + "</div></div></div>" +
      '<div class="tabs"><a href="#/conta" class="' + (tab === "eventos" ? "on" : "") + '">Os meus eventos</a><a href="#/conta?tab=grupos" class="' + (tab === "grupos" ? "on" : "") + '">Os meus grupos</a><a href="#/conta?tab=pacotes" class="' + (tab === "pacotes" ? "on" : "") + '">Pacotes</a><a href="#/conta?tab=perfil" class="' + (tab === "perfil" ? "on" : "") + '">Perfil</a></div>' +
      '<div style="padding:10px 0 40px">' + corpo + "</div></div>";
    desenharQRs(main);
  }

  /* ================= administração ================= */
  function adminNav(t) {
    return '<div class="adminhead"><div class="wrap"><div class="adminhead__t">' + ic("shield") + ' Administração</div><div class="tabs">' +
      [["", "Resumo"], ["vendas", "Vendas"], ["grupos", "Grupos"], ["eventos", "Eventos"], ["utilizadores", "Utilizadores"], ["pagamentos", "Pagamentos"], ["moderacao", "Moderação"], ["destaques", "Destaques"], ["pacotes", "Pacotes"]].map(function (x) { return '<a href="#/admin' + (x[0] ? "/" + x[0] : "") + '" class="' + (t === x[0] ? "on" : "") + '">' + x[1] + "</a>"; }).join("") + "</div></div></div>";
  }
  function pgAdmin(sub, q) {
    if (!ST.user) { main.innerHTML = '<div class="wrap--n wiz"><h1>Administração</h1><p class="muted">Entre com uma conta de administrador.</p><button class="btn" type="button" data-act="entrar" data-then="#/admin">Entrar</button></div>'; return; }
    if (!isAdmin()) return semPermissao("Esta área é só para administradores.");
    var corpo = "";
    if (!sub) {
      var R = need("admin:resumo", API.adminResumo), G = need("admin:grupos", API.adminGrupos);
      var pend = Array.isArray(G) ? G.filter(function (g) { return g.estado === "pendente"; }) : [];
      var prox = proximos().slice(0, 6);
      corpo = (R === undefined ? carregando() : falhou(R) || '<div class="stats">' + [["utilizadores", "membros registados"], ["novos7", "novos nos últimos 7 dias"], ["grupos", "grupos activos"], ["pendentes", "grupos por aprovar"], ["eventos", "próximos eventos"], ["inscricoes", "participações confirmadas"], ["presencas", "presenças registadas"]].map(function (k) { return '<div class="stat"><b>' + (R[k[0]] || 0) + "</b><span>" + k[1] + "</span></div>"; }).join("") + "</div>") +
        '<div class="sec__head" style="margin-top:26px"><h2>Grupos por aprovar (' + pend.length + ")</h2></div>" +
        (G === undefined ? carregando() : pend.length ? pend.map(linhaGrupoPendente).join("") : '<div class="empty">Nenhum grupo à espera de aprovação.</div>') +
        '<div class="sec__head" style="margin-top:26px"><h2>Próximos eventos</h2><a class="btn btn--sm" href="#/admin/novo-evento">' + ic("plus") + " Novo evento</a></div>" +
        (prox.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Data</th><th>Evento</th><th>Inscritos</th><th></th></tr></thead><tbody>' + prox.map(function (e) { return "<tr><td>" + esc(quando(e.inicio, tzDe(e))) + '</td><td><a class="link" href="#/evento/' + e.id + '">' + esc(e.titulo) + '</a><div class="small">' + esc((grupo(e.grupo) || {}).nome || "") + "</div></td><td>" + e.nConfirmados + " / " + e.vagas + '</td><td><a class="btn btn--line btn--sm" href="#/gerir/' + e.id + '">Inscrições</a></td></tr>'; }).join("") + "</tbody></table></div>" : '<div class="empty">Sem eventos marcados.</div>');
    } else if (sub === "grupos") {
      var GG = need("admin:grupos", API.adminGrupos), est = q.e || "", f = (q.f || "").toLowerCase();
      var lg = Array.isArray(GG) ? GG.filter(function (g) { return (!est || g.estado === est) && (!f || (g.nome + " " + g.cidade).toLowerCase().indexOf(f) >= 0); }) : [];
      corpo = '<div class="filters"><input id="aF" type="search" placeholder="Procurar grupo" value="' + esc(q.f || "") + '" aria-label="Procurar grupo"><select id="aE" aria-label="Estado"><option value="">Todos os estados</option>' + [["pendente", "Em análise"], ["aprovado", "Aprovados"], ["rejeitado", "Rejeitados"]].map(function (o) { return '<option value="' + o[0] + '"' + (est === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + '</select><a class="btn btn--sm" href="#/criar-grupo">' + ic("plus") + " Novo grupo</a></div>" +
        (GG === undefined ? carregando() : falhou(GG) || (lg.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Grupo</th><th>Cidade</th><th>Membros</th><th>Estado</th><th>Acções</th></tr></thead><tbody>' + lg.map(function (g) {
          return '<tr><td><a class="link" href="#/grupo/' + g.id + '">' + esc(g.nome) + '</a><div class="small">' + esc(cat(g.categoria).nome) + (g.destaque ? " · ★ destaque" : "") + "</div></td><td>" + esc(g.cidade) + "</td><td>" + g.nMembros + "</td><td>" + estadoBadge(g.estado) + '</td><td class="acts">' +
            (g.estado !== "aprovado" ? '<button class="btn btn--sm" type="button" data-act="aprovar" data-id="' + g.id + '">Aprovar</button>' : "") + (g.estado === "pendente" ? '<button class="btn btn--line btn--sm" type="button" data-act="rejeitar" data-id="' + g.id + '">Rejeitar</button>' : "") +
            '<button class="btn btn--line btn--sm" type="button" data-act="destaque" data-id="' + g.id + '" data-v="' + (g.destaque ? "0" : "1") + '">' + (g.destaque ? "Tirar destaque" : "Destacar") + '</button><a class="btn btn--line btn--sm" href="#/grupo/' + g.id + '/editar">Editar</a></td></tr>';
        }).join("") + "</tbody></table></div>" : '<div class="empty">Nenhum grupo.</div>'));
    } else if (sub === "eventos") {
      var EE = need("admin:eventos", API.adminEventos), fe = (q.f || "").toLowerCase(), periodo = q.p || "futuros";
      var le = Array.isArray(EE) ? EE.filter(function (e) { var fut = futuro(e); return (periodo === "todos" || (periodo === "futuros" ? fut : !fut)) && (!fe || (e.titulo + " " + e.cidade).toLowerCase().indexOf(fe) >= 0); }) : [];
      if (periodo === "futuros") le.sort(porData);
      corpo = '<div class="filters"><input id="aF" type="search" placeholder="Procurar evento" value="' + esc(q.f || "") + '" aria-label="Procurar evento"><select id="aP" aria-label="Período"><option value="futuros"' + (periodo === "futuros" ? " selected" : "") + '>Próximos</option><option value="passados"' + (periodo === "passados" ? " selected" : "") + '>Passados</option><option value="todos"' + (periodo === "todos" ? " selected" : "") + '>Todos</option></select><a class="btn btn--sm" href="#/admin/novo-evento">' + ic("plus") + " Novo evento</a></div>" +
        (EE === undefined ? carregando() : falhou(EE) || (le.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Data</th><th>Evento</th><th>Inscritos</th><th>Estado</th><th>Acções</th></tr></thead><tbody>' + le.map(function (e) {
          var g = grupo(e.grupo) || {};
          return "<tr><td>" + esc(fCurta.format(dt(e.inicio))) + '<div class="small">' + esc(fHora.format(dt(e.inicio))) + '</div></td><td><a class="link" href="#/evento/' + e.id + '">' + esc(e.titulo) + "</a>" + (e.oficial ? ' <span class="badge badge--gold">Oficial</span>' : "") + '<div class="small">' + esc(g.nome || e.grupo) + " · " + esc(e.formato === "online" ? "Online" : e.cidade) + "</div></td><td>" + e.nConfirmados + " / " + e.vagas + "</td><td>" + estadoBadge(e.estado) + '</td><td class="acts"><a class="btn btn--sm" href="#/gerir/' + e.id + '">Inscrições</a><a class="btn btn--line btn--sm" href="#/evento/' + e.id + '/editar">Editar</a></td></tr>';
        }).join("") + "</tbody></table></div>" : '<div class="empty">Nenhum evento.</div>'));
    } else if (sub === "utilizadores") {
      var qq = q.f || "", UU = need("admin:users:" + qq, function () { return API.adminUtilizadores(qq); });
      corpo = '<form class="filters" id="uF"><input name="f" type="search" placeholder="Procurar por nome, email ou telefone" value="' + esc(qq) + '" aria-label="Procurar utilizador" style="flex:1 1 260px"><button class="btn btn--sm" type="submit">Procurar</button><button class="btn btn--line btn--sm" type="button" data-act="csv-users">' + ic("download") + " Exportar CSV</button></form>" +
        (UU === undefined ? carregando() : falhou(UU) || (UU.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Nome</th><th>Contacto</th><th class="hide-s">Cidade</th><th>Participações</th><th>Papel</th></tr></thead><tbody>' + UU.map(function (u) {
          return "<tr><td><b>" + esc(u.nome || "—") + '</b><div class="small">' + esc([u.cargo, u.organizacao].filter(Boolean).join(" · ")) + '</div><div class="small">Desde ' + esc(fCurta.format(dt(u.criado_em))) + "</div></td><td>" + esc(u.email || "") + '<br><span class="small">' + esc(u.telefone || "") + '</span></td><td class="hide-s">' + esc(u.cidade || "") + "</td><td>" + (u.n_inscricoes || 0) + ' <span class="small">(' + (u.n_presencas || 0) + " presenças)</span></td><td>" +
            (u.demo ? '<span class="small">exemplo</span>' : '<select data-papel="' + esc(u.id) + '" aria-label="Papel de ' + esc(u.nome) + '"' + (ST.user.id === u.id ? " disabled" : "") + '><option value="membro"' + (u.papel === "membro" ? " selected" : "") + '>Membro</option><option value="admin"' + (u.papel === "admin" ? " selected" : "") + ">Administrador</option></select>") + "</td></tr>";
        }).join("") + "</tbody></table></div>" : '<div class="empty">Nenhum utilizador.</div>'));
    } else if (sub === "pacotes") {
      var pe = q.e || "", AP = need("admin:ped:" + pe, function () { return API.adminPedidos(pe); }), PR = ST.planos || {};
      var fv = function (k) { return PR[k] == null ? "" : esc(String(PR[k])); };
      corpo = '<div class="box" style="margin-bottom:22px"><h2 style="margin-top:0">Preços dos pacotes</h2><p class="small">Com o preço preenchido, o cliente vê o valor e paga logo. Vazio = a equipa indica o valor em cada pedido.</p>' +
        '<form class="form" data-form="planos-precos"><div class="two"><label>Destaque (Kz por dia)<input name="destaque_dia" type="number" min="0" step="100" value="' + fv("destaque_dia") + '"></label><label>Organizador Pro (Kz por mês)<input name="pro_mes" type="number" min="0" step="100" value="' + fv("pro_mes") + '"></label></div>' +
        '<div class="two"><label>Anúncio (Kz por mês)<input name="anuncio_mes" type="number" min="0" step="100" value="' + fv("anuncio_mes") + '"></label><label>Bilheteira GiLF (% por bilhete)<input name="bilheteira_taxa" type="number" min="0" max="50" step="0.5" value="' + fv("bilheteira_taxa") + '"></label></div><div><button class="btn" type="submit">Guardar preços</button></div></form></div>' +
        (function () { var BL = need("admin:bil", function () { return API.bilheteiraResumo(null); });
          return '<div class="box" style="margin-bottom:22px"><h2 style="margin-top:0">Bilheteira GiLF: vendas e transferências</h2>' + (BL === undefined ? carregando() : falhou(BL) || (BL.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Evento</th><th>Vendas</th><th>Taxa GiLF</th><th>Para o organizador</th><th>Por transferir</th><th></th></tr></thead><tbody>' +
            BL.map(function (b) { return '<tr><td><a class="link" href="#/gerir/' + esc(b.evento_id) + '">' + esc(b.titulo) + '</a><div class="small">' + esc(b.grupo || "") + (b.iban_org ? " · IBAN " + esc(b.iban_org) + (b.titular_org ? " (" + esc(b.titular_org) + ")" : "") : " · sem IBAN") + "</div></td><td>" + esc(kz(b.bruto)) + '<div class="small">' + b.bilhetes + " bilhetes</div></td><td>" + esc(String(b.taxa).replace(".", ",")) + "% · " + esc(kz(b.comissao)) + "</td><td>" + esc(kz(b.liquido)) + '<div class="small">transferido ' + esc(kz(b.liquidado)) + "</div></td><td><b>" + esc(kz(b.por_liquidar)) + "</b></td><td>" + (b.por_liquidar > 0 ? '<button class="btn btn--sm" type="button" data-act="liquidar" data-id="' + esc(b.evento_id) + '" data-v="' + b.por_liquidar + '">Registar transferência</button>' : "") + "</td></tr>"; }).join("") + "</tbody></table></div>"
            : '<div class="empty">Nenhum evento com Bilheteira GiLF activa.</div>')) + "</div>"; })() +
        '<div class="filters"><select id="apE" aria-label="Estado"><option value="">Todos os pedidos</option>' + Object.keys(EST_PED).map(function (k) { return '<option value="' + k + '"' + (pe === k ? " selected" : "") + ">" + esc(EST_PED[k][0]) + "</option>"; }).join("") + "</select></div>" +
        (AP === undefined ? carregando() : falhou(AP) || (AP.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Pedido</th><th>Cliente</th><th>Valor</th><th>Pagamento</th><th>Estado</th><th></th></tr></thead><tbody>' + AP.map(function (p) { var est = EST_PED[p.estado] || [p.estado, ""], d = p.detalhes || {};
          return "<tr><td><b>" + esc(NOME_PLANO[p.plano]) + "</b> · " + esc(p.plano === "destaque" ? p.qtd + " dias" : p.plano === "bilheteira" ? "" : p.qtd + " mês(es)") + '<div class="small">' + esc(p.evento || p.grupo || d.empresa || "") + (d.alvo ? " · " + esc(d.alvo) : "") + "</div>" + (d.imagem ? '<div class="small"><a class="link" href="' + esc(d.imagem) + '" target="_blank" rel="noopener">Ver banner</a></div>' : "") + (d.nota ? '<div class="small">«' + esc(d.nota) + "»</div>" : "") + '<div class="small">Ref. ' + esc(p.referencia) + " · " + esc(fCurta.format(new Date(p.criado_em))) + "</div></td>" +
            "<td>" + esc(p.nome || "") + '<div class="small">' + esc(p.email || "") + (p.telefone ? " · " + esc(p.telefone) : "") + "</div></td>" +
            "<td>" + (p.valor != null ? esc(kz(p.valor)) : "—") + (["orcamento", "por_pagar"].indexOf(p.estado) >= 0 && p.plano !== "bilheteira" ? '<div><button class="linkbtn small" type="button" data-act="pvalor" data-id="' + p.id + '" data-v="' + (p.valor == null ? "" : p.valor) + '">' + (p.valor == null ? "Indicar valor" : "Alterar") + "</button></div>" : "") + "</td>" +
            "<td>" + (p.comprovativo ? esc(p.comprovativo) + '<div class="small">' + (p.pago_em ? esc(fCurta.format(new Date(p.pago_em))) : "") + "</div>" : '<span class="small">—</span>') + "</td>" +
            '<td><span class="badge ' + est[1] + '">' + esc(est[0]) + "</span>" + (p.fim && p.estado === "activo" ? '<div class="small">até ' + esc(fCurta.format(new Date(p.fim))) + "</div>" : "") + "</td>" +
            "<td>" + (["orcamento", "por_pagar", "em_verificacao"].indexOf(p.estado) >= 0 ? '<button class="btn btn--sm" type="button" data-act="pdec" data-id="' + p.id + '" data-v="1">' + (p.plano === "bilheteira" ? "Aprovar" : "Confirmar pagamento e activar") + '</button> <button class="btn btn--line btn--sm" type="button" data-act="pdec" data-id="' + p.id + '" data-v="0">Recusar</button>' : "") + "</td></tr>"; }).join("") + "</tbody></table></div>"
          : '<div class="empty">Nenhum pedido.</div>'));
    } else if (sub === "destaques") {
      var est2 = q.e || "pendente", AD = need("admin:dest:" + est2, function () { return API.adminDestaques(est2); });
      corpo = '<div class="filters"><select id="adE" aria-label="Estado">' + [["pendente", "Sugestões por aprovar"], ["publicado", "Publicados"], ["oculto", "Ocultos"]].map(function (o) { return '<option value="' + o[0] + '"' + (est2 === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></div>" +
        '<p class="small">A pesquisa automática (IA) acrescenta eventos todos os dias. Aqui aprova as sugestões dos utilizadores e oculta eventos com erros.</p>' +
        (AD === undefined ? carregando() : falhou(AD) || (AD.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Data</th><th>Evento</th><th>Local</th><th>Origem</th><th>Cliques</th><th></th></tr></thead><tbody>' + AD.map(function (d) {
          return "<tr><td>" + esc(fCurta.format(dD(d.inicio))) + '</td><td><a class="link" href="' + esc(d.url) + '" target="_blank" rel="noopener">' + esc(d.titulo) + "</a></td><td>" + esc([d.cidade, d.pais].filter(Boolean).join(", ")) + "</td><td>" + esc(d.origem) + "</td><td>" + d.cliques + "</td><td>" +
            (d.estado !== "publicado" ? '<button class="btn btn--sm" type="button" data-act="dmod" data-id="' + d.id + '" data-e="publicado">Publicar</button> ' : "") +
            (d.estado !== "oculto" ? '<button class="btn btn--line btn--sm" type="button" data-act="dmod" data-id="' + d.id + '" data-e="oculto">Ocultar</button>' : "") + ' <button class="btn btn--line btn--sm" type="button" data-act="dimg" data-id="' + d.id + '" data-u="' + esc(d.imagem || "") + '">' + (d.imagem ? "Mudar foto" : "Pôr foto") + "</button></td></tr>";
        }).join("") + "</tbody></table></div>" : '<div class="empty">Nada aqui.</div>'));
    } else if (sub === "moderacao") {
      var MM = need("admin:recentes", API.adminRecentes);
      corpo = '<p class="muted">Comentários em eventos e publicações em grupos, mais recentes primeiro.</p>' + (MM === undefined ? carregando() : falhou(MM) || (MM.length ? '<div class="box">' + MM.map(function (m) {
        return '<div class="comment">' + av(m.nome) + "<div><b>" + esc(m.nome) + '</b> <span class="small">' + esc(haQuanto(m.quando)) + " · " + (m.tipo === "comentario" ? 'comentário em <a class="link" href="#/evento/' + esc(m.onde) + '">' + esc((evento(m.onde) || {}).titulo || m.onde) + "</a>" : 'publicação em <a class="link" href="#/grupo/' + esc(m.onde) + '?tab=discussoes">' + esc((grupo(m.onde) || {}).nome || m.onde) + "</a>") +
          '</span> <button class="linkbtn" type="button" data-act="' + (m.tipo === "comentario" ? "apagar-com" : "apagar-post") + '" data-id="' + esc(m.id) + '" data-ev="' + esc(m.onde) + '" data-g="' + esc(m.onde) + '">Apagar</button><div>' + esc(m.t) + "</div></div></div>";
      }).join("") + "</div>" : '<div class="empty">Sem conteúdos.</div>'));
    } else if (sub === "vendas") {
      var V = need("admin:vendas", API.adminVendas);
      if (V === undefined) corpo = carregando();
      else if (V.erro) corpo = falhou(V);
      else {
        var activos = (V.por_evento || []).filter(function (x) { return x.vendidos || x.pagos || x.receita; });
        corpo = '<div class="sec__head"><h2>Vendas de bilhetes</h2><button class="btn btn--line btn--sm" type="button" data-act="csv-vendas">' + ic("download") + " Exportar CSV</button></div>" +
          '<div class="stats">' +
            '<div class="stat stat--ok"><b>' + esc(kz(V.receita || 0)) + "</b><span>receita confirmada</span></div>" +
            '<div class="stat stat--gold"><b>' + esc(kz(V.pendente || 0)) + "</b><span>por receber (reservas)</span></div>" +
            '<div class="stat"><b>' + (V.pagos || 0) + "</b><span>bilhetes pagos</span></div>" +
            '<div class="stat"><b>' + (V.por_pagar || 0) + "</b><span>reservas por pagar</span></div>" +
            '<div class="stat"><b>' + (V.gratis || 0) + "</b><span>inscrições gratuitas</span></div>" +
            '<div class="stat"><b>' + (V.espera || 0) + "</b><span>em lista de espera</span></div>" +
            '<div class="stat"><b>' + (V.pagos ? esc(kz(Math.round((V.receita || 0) / V.pagos))) : "—") + "</b><span>valor médio por bilhete</span></div>" +
          "</div>" +
          '<div class="box chartbox"><h3>Receita confirmada por dia · últimos 30 dias</h3>' + grafico(V.por_dia || []) + "</div>" +
          '<h2 style="margin-top:26px">Por evento</h2>' +
          (activos.length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Evento</th><th>Vendidos</th><th>Pagos</th><th>Por pagar</th><th>Receita</th><th>Por receber</th><th class="hide-s">Presenças</th><th></th></tr></thead><tbody>' +
            activos.map(function (x) { return '<tr><td><a class="link" href="#/evento/' + esc(x.id) + '">' + esc(x.titulo) + '</a><div class="small">' + esc(fCurta.format(dt(x.inicio))) + "</div></td><td>" + x.vendidos + " / " + x.vagas + "</td><td>" + x.pagos + "</td><td>" + x.por_pagar + '</td><td class="num">' + esc(kz(x.receita, (evento(x.id) || {}).moeda)) + '</td><td class="num">' + esc(kz(x.pendente, (evento(x.id) || {}).moeda)) + '</td><td class="hide-s">' + x.presencas + '</td><td><a class="btn btn--line btn--sm" href="#/gerir/' + esc(x.id) + '">Gerir</a></td></tr>'; }).join("") + "</tbody></table></div>" : '<div class="empty">Ainda sem vendas.</div>') +
          '<div class="two2" style="margin-top:26px"><div><h2>Por tipo de bilhete</h2>' +
            ((V.por_tipo || []).length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Tipo</th><th>Vendidos</th><th>Receita</th></tr></thead><tbody>' + V.por_tipo.map(function (x) { return "<tr><td>" + esc(x.tipo) + "</td><td>" + x.vendidos + '</td><td class="num">' + esc(kz(x.receita)) + "</td></tr>"; }).join("") + "</tbody></table></div>" : '<div class="empty">Sem dados.</div>') +
          "</div><div><h2>Por método de pagamento</h2>" +
            ((V.por_metodo || []).length ? '<div class="tablewrap"><table class="tbl"><thead><tr><th>Método</th><th>Pagamentos</th><th>Receita</th></tr></thead><tbody>' + V.por_metodo.map(function (x) { return "<tr><td>" + esc(x.metodo) + "</td><td>" + x.n + '</td><td class="num">' + esc(kz(x.receita)) + "</td></tr>"; }).join("") + "</tbody></table></div>" : '<div class="empty">Sem pagamentos confirmados.</div>') +
          "</div></div>";
      }
    } else if (sub === "pagamentos") {
      var P = ST.pagamento || {};
      corpo = '<div style="max-width:680px"><h2>Dados de pagamento</h2><p class="muted">Aparecem a quem reserva um bilhete pago. Pode alterá-los a qualquer momento.</p><form class="form" data-form="pagamentos">' +
        '<label>Titular da conta<input name="titular" value="' + esc(P.titular || "") + '" placeholder="Ex.: Luadeira Digital Angola, Lda."></label>' +
        '<div class="two"><label>Banco<input name="banco" value="' + esc(P.banco || "") + '"></label><label>IBAN<input name="iban" value="' + esc(P.iban || "") + '" placeholder="AO06 ..."></label></div>' +
        '<div class="two"><label>Número Multicaixa Express<input name="mcx" value="' + esc(P.mcx || "") + '" placeholder="9xx xxx xxx"></label><label>WhatsApp para comprovativos<input name="whatsapp" value="' + esc(P.whatsapp || "") + '" placeholder="244 9xx xxx xxx"></label></div>' +
        '<label>Prazo para pagar (horas)<input name="prazo" type="number" min="1" max="720" value="' + esc(P.prazo_horas || 48) + '"><span class="hint">Depois deste prazo, a reserva não paga expira e o lugar passa à lista de espera.</span></label>' +
        '<label>Instruções adicionais<textarea name="instrucoes" maxlength="600">' + esc(P.instrucoes || "") + "</textarea></label>" +
        '<div><button class="btn btn--lg" type="submit">Guardar</button></div></form>' +
        '<p class="note" style="margin-top:20px">O pagamento automático online (Multicaixa / EMIS) exige um contrato com um agregador de pagamentos, por exemplo a ProxyPay. Até lá, a organização confirma cada pagamento em <b>Inscrições</b> do evento, e a confirmação valida o bilhete.</p></div>';
    } else if (sub === "novo-evento") {
      var gsel = ST.grupos.filter(function (g) { return g.estado === "aprovado"; });
      corpo = '<div style="max-width:760px"><h2>Novo evento</h2>' + (gsel.length ? formEvento(null, null, gsel) : '<div class="empty">Crie primeiro um grupo.</div>') + "</div>";
    } else return pgNada();
    main.innerHTML = adminNav(sub === "novo-evento" ? "eventos" : sub) + '<div class="wrap" style="padding:24px 0 50px">' + corpo + "</div>";
    if (sub === "novo-evento") ligarFormEvento();
    var apE = document.getElementById("apE"); if (apE) apE.addEventListener("change", function () { location.hash = "#/admin/pacotes" + (apE.value ? "?e=" + apE.value : ""); });
    var adE = document.getElementById("adE"); if (adE) adE.addEventListener("change", function () { location.hash = "#/admin/destaques?e=" + adE.value; });
    var aF = document.getElementById("aF"); if (aF) aF.addEventListener("change", function () { var o = copia(q); o.f = aF.value; location.hash = "#/admin/" + sub + qsBuild(o); });
    var aE = document.getElementById("aE"); if (aE) aE.addEventListener("change", function () { var o = copia(q); o.e = aE.value; location.hash = "#/admin/" + sub + qsBuild(o); });
    var aP = document.getElementById("aP"); if (aP) aP.addEventListener("change", function () { var o = copia(q); o.p = aP.value; location.hash = "#/admin/" + sub + qsBuild(o); });
    var uF = document.getElementById("uF"); if (uF) uF.addEventListener("submit", function (ev) { ev.preventDefault(); location.hash = "#/admin/utilizadores" + qsBuild({ f: new FormData(uF).get("f") }); });
    main.querySelectorAll("[data-papel]").forEach(function (s) { s.addEventListener("change", function () {
      var id = s.dataset.papel, v = s.value;
      if (v === "admin" && !confirm("Dar acesso de administrador a esta pessoa? Poderá aprovar grupos, editar eventos e ver contactos.")) { s.value = "membro"; return; }
      acao(function () { return API.adminPapel(id, v); }, "Papel actualizado", ["admin:users"]).catch(function () {});
    }); });
  }
  function grafico(dias) {
    if (!dias.length || !dias.some(function (d2) { return d2.receita > 0; })) return '<div class="empty">Ainda sem pagamentos confirmados nos últimos 30 dias.</div>';
    var W = 720, H = 220, pl = 58, pr = 10, pt = 14, pb = 26, n = dias.length, max = Math.max.apply(null, dias.map(function (d2) { return d2.receita; }));
    var pot = Math.pow(10, Math.floor(Math.log10(max))), top = Math.ceil(max / pot) * pot, iw = W - pl - pr, ih = H - pt - pb, bw = iw / n, base = pt + ih;
    var svg = '<svg class="chart" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Receita confirmada por dia nos últimos 30 dias">';
    [0, 0.5, 1].forEach(function (f2) { var y = base - ih * f2; svg += '<line class="chart__grid" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y + '" y2="' + y + '"/><text class="chart__lab" x="' + (pl - 8) + '" y="' + (y + 4) + '" text-anchor="end">' + esc(kzCurto(top * f2)) + "</text>"; });
    dias.forEach(function (d2, i) {
      var x = pl + i * bw + 1, w = Math.max(2, bw - 2), h = d2.receita ? Math.max(3, ih * d2.receita / top) : 0, y = base - h, r2 = Math.min(4, w / 2, h);
      var dd = new Date(d2.dia + "T12:00"), tip = fCurta.format(dd) + " · " + kz(d2.receita) + " · " + d2.reservas + (d2.reservas === 1 ? " reserva" : " reservas");
      svg += '<g class="chart__col" data-tip="' + esc(tip) + '"><rect class="chart__hit" x="' + (pl + i * bw) + '" y="' + pt + '" width="' + bw + '" height="' + ih + '"/>' +
        (h ? '<path class="chart__bar" d="M' + x + "," + base + "V" + (y + r2) + "Q" + x + "," + y + " " + (x + r2) + "," + y + "H" + (x + w - r2) + "Q" + (x + w) + "," + y + " " + (x + w) + "," + (y + r2) + "V" + base + 'Z"/>' : "") + "<title>" + esc(tip) + "</title></g>";
      if (i % 7 === 0 || (i === n - 1 && (n - 1) % 7 >= 3)) svg += '<text class="chart__lab" x="' + (pl + i * bw + bw / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + esc(P2(dd.getDate()) + "/" + P2(dd.getMonth() + 1)) + "</text>";
    });
    svg += '<line class="chart__axis" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + base + '" y2="' + base + '"/></svg>';
    return '<div class="chartwrap">' + svg + '<div class="chart__tip" hidden></div></div>';
  }
  document.addEventListener("pointerover", function (ev) {
    var col = ev.target.closest && ev.target.closest(".chart__col"), wrap = col && col.closest(".chartwrap"); if (!wrap) return;
    var tipEl = wrap.querySelector(".chart__tip"), r1 = wrap.getBoundingClientRect(), r2 = col.getBoundingClientRect();
    tipEl.textContent = col.dataset.tip; tipEl.hidden = false;
    tipEl.style.left = Math.min(r1.width - 180, Math.max(0, r2.left - r1.left + r2.width / 2 - 90)) + "px";
  });
  document.addEventListener("pointerout", function (ev) { var wrap = ev.target.closest && ev.target.closest(".chartwrap"); if (wrap && !wrap.contains(ev.relatedTarget)) wrap.querySelector(".chart__tip").hidden = true; });
  function linhaGrupoPendente(g) {
    return '<div class="box pend"><div class="gmini"><div class="ratio">' + capa(g.categoria, g.id) + '</div><div><a class="link" href="#/grupo/' + g.id + '"><b>' + esc(g.nome) + '</b></a><div class="small">' + esc(g.cidade) + " · " + esc(cat(g.categoria).nome) + '</div></div></div><p class="small" style="margin:10px 0;white-space:pre-line">' + esc(g.descricao) + '</p><div class="btns"><button class="btn btn--sm" type="button" data-act="aprovar" data-id="' + g.id + '">Aprovar</button><button class="btn btn--line btn--sm" type="button" data-act="rejeitar" data-id="' + g.id + '">Rejeitar</button></div></div>';
  }
  function estadoBadge(s) { var m = { aprovado: ["badge--ok", "Aprovado"], publicado: ["badge--ok", "Publicado"], pendente: ["badge--gold", "Em análise"], rascunho: ["badge--line", "Rascunho"], rejeitado: ["badge--brand", "Rejeitado"], cancelado: ["badge--brand", "Cancelado"] }[s] || ["badge--line", s]; return '<span class="badge ' + m[0] + '">' + m[1] + "</span>"; }

  function semPermissao(t) { main.innerHTML = '<div class="wrap--n wiz"><h1>Sem acesso</h1><p class="muted">' + esc(t || "Não tem permissão para ver esta página.") + '</p><a class="link" href="#/">Voltar ao início</a></div>'; }
  function pgNada() { main.innerHTML = '<div class="wrap--n wiz"><h1>Página não encontrada</h1><p class="muted">O evento ou grupo pode ter sido removido.</p><a class="link" href="#/">Voltar ao início</a></div>'; }
  function pgNovaPw() { main.innerHTML = '<div class="wrap--n wiz" style="max-width:480px"><h1>Nova palavra-passe</h1><form class="form" data-form="nova-pw"><label>Nova palavra-passe<input name="pw" type="password" minlength="6" required autocomplete="new-password"></label><button class="btn btn--lg" type="submit">Guardar</button></form></div>'; }

  /* ================= modais ================= */
  function abrir(html) { mBody.innerHTML = html; modal.hidden = false; var f = mBody.querySelector("input:not([disabled]),select,button:not([data-close])"); if (f) f.focus(); desenharQRs(mBody); }
  function fechar() { modal.hidden = true; mBody.innerHTML = ""; motivoConta = ""; }
  function camposPerfil(u) {
    u = u || {};
    return '<label>Nome completo<input name="nome" required autocomplete="name" value="' + esc(u.nome || "") + '"></label>' +
      '<div class="two"><label>WhatsApp<input name="telefone" type="tel" autocomplete="tel" placeholder="+244 9xx xxx xxx" value="' + esc(u.telefone || "") + '"></label>' +
      '<label>Cidade<input name="cidade" list="dl-cidades" value="' + esc(u.cidade || "") + '"></label></div>' +
      '<div class="two"><label>Cargo<input name="cargo" value="' + esc(u.cargo || "") + '"></label><label>Organização<input name="organizacao" value="' + esc(u.organizacao || "") + '"></label></div>';
  }
  var depoisConta = null;
  var motivoConta = "";
  function abrirConta(modo, depois, motivo) {
    if (depois !== undefined) depoisConta = depois;
    if (motivo !== undefined) motivoConta = motivo || "";
    var cab = function (t, alt) { return '<div style="text-align:center;margin-bottom:14px"><img src="img/gilf-mark.png" alt="" style="width:48px;height:48px;border-radius:10px;margin:0 auto 10px;background:#fff"><h2 id="mTitle" style="margin:0">' + t + '</h2><p class="small" style="margin:4px 0 0">' + alt + "</p></div>"; };
    if (modo === "recuperar") {
      abrir(cab("Recuperar palavra-passe", "Enviamos-lhe um link por email.") + '<form class="form" data-form="recuperar"><label>Email<input name="email" type="email" required autocomplete="email"></label><button class="btn btn--lg btn--block" type="submit">Enviar link</button><p class="small" style="text-align:center;margin:0"><button class="linkbtn" type="button" data-act="entrar">Voltar a entrar</button></p></form>');
    } else if (modo === "entrar") {
      abrir(cab("Entrar no GiLF Eventos", 'Ainda não tem conta? <button class="linkbtn" type="button" data-act="registar">Registar</button>') +
        '<form class="form" data-form="entrar"><label>Email<input name="email" type="email" required autocomplete="email"></label><label>Palavra-passe<input name="pw" type="password" required autocomplete="current-password"></label><button class="btn btn--lg btn--block" type="submit">Entrar</button>' +
        '<p class="small" style="text-align:center;margin:0"><button class="linkbtn" type="button" data-act="recuperar">Esqueci-me da palavra-passe</button></p></form>');
    } else {
      abrir(cab("Registar no GiLF Eventos", 'Já tem conta? <button class="linkbtn" type="button" data-act="entrar">Entrar</button>') + (motivoConta ? '<div class="motivo">' + esc(motivoConta) + "</div>" : "") +
        '<form class="form" data-form="registar"><label>Nome completo<input name="nome" required autocomplete="name"></label><label>Email<input name="email" type="email" required autocomplete="email"></label>' +
        '<div class="two"><label>WhatsApp<input name="telefone" type="tel" autocomplete="tel" placeholder="+244 9xx xxx xxx"></label><label>Cidade<input name="cidade" list="dl-cidades" value="Luanda"></label></div>' +
        '<label>Palavra-passe<input name="pw" type="password" minlength="6" required autocomplete="new-password"><span class="hint">Mínimo 6 caracteres</span></label>' +
        '<label class="check"><input type="checkbox" name="aceito" required> Aceito que o meu nome apareça nas listas de participantes e membros, e que a organização me contacte sobre os eventos.</label>' +
        '<button class="btn btn--lg btn--block" type="submit">Criar conta</button>' + (API.live ? "" : '<p class="small" style="margin:0;text-align:center">Modo demonstração: a primeira conta criada fica administradora.</p>') + "</form>");
    }
  }
  function precisaConta(depois, motivo) { if (ST.user) return true; abrirConta("registar", depois || null, motivo || ""); return false; }

  function abrirParticipar(e, pre) {
    var g = grupo(e.grupo) || {}, full = cheio(e), B = bilAtivos(e), prim = -1, NORM = {};
    pacotes(e).forEach(function (p) { NORM[p.t.id] = p.normal; });
    B.forEach(function (t, i) { if (pre && t.id === pre && restante(e, t) !== 0) prim = i; });
    B.forEach(function (t, i) { if (prim < 0 && restante(e, t) !== 0) prim = i; });
    var tipos = B.length ? '<fieldset class="tipos"><legend>Tipo de bilhete</legend>' + B.map(function (t, i) {
      var rest = restante(e, t), esg = rest === 0;
      return '<label class="tipo' + (esg ? " tipo--off" : "") + '"><input type="radio" name="tipo" value="' + esc(t.id) + '"' + (esg ? " disabled" : "") + (i === prim ? " checked" : "") + ' required>' +
        '<span class="tipo__n"><b>' + esc(t.pacote || t.nome) + "</b>" + (t.lote ? '<small class="tipo__lote">' + esc(t.lote) + (t.ate ? " · até " + esc(fDia(t.ate)) : "") + "</small>" : "") + (t.descricao ? "<small>" + esc(t.descricao) + "</small>" : "") + '</span><span class="tipo__p">' + (NORM[t.id] ? "<s>" + esc(kz(NORM[t.id], e.moeda)) + "</s>" : "") + "<b>" + esc(precoBil(t, e)) + "</b>" + (rest != null ? "<small>" + (esg ? "Esgotado" : rest + " restantes") + "</small>" : "") + "</span></label>";
    }).join("") + "</fieldset>" : "";
    var prazo = (ST.pagamento && ST.pagamento.prazo_horas) || 48;
    abrir('<h2 id="mTitle">' + (full ? "Entrar na lista de espera" : ePago(e) ? "Comprar bilhete" : "Confirmar participação") + '</h2><p class="small">' + esc(e.titulo) + " · " + esc(quando(e.inicio, tzDe(e))) + "</p>" +
      '<form class="form" data-form="participar" data-id="' + e.id + '">' + tipos +
      '<label>O que procura neste evento?<select name="objectivo"><option>Networking</option><option>Encontrar investidores</option><option>Encontrar clientes</option><option>Encontrar parceiros ou fornecedores</option><option>Emprego ou talento</option><option>Aprender</option></select></label>' +
      '<label class="check"><input type="checkbox" name="b2b" checked> Quero sugestões de reuniões B2B</label>' +
      (!souMembro(g.id) ? '<p class="note">Ao participar junta-se também ao grupo <b>' + esc(g.nome) + "</b>.</p>" : "") +
      (ePago(e) && !full ? '<p class="note">O lugar fica reservado por ' + prazo + " horas. No passo seguinte recebe os dados para pagar (" + esc(pagTxt(e)) + "). O bilhete com QR fica válido quando a organização confirmar o pagamento.</p>" : "") +
      '<button class="btn btn--lg btn--block" type="submit">' + (full ? "Entrar na lista de espera" : ePago(e) ? "Reservar bilhete" : "Confirmar") + "</button></form>");
  }
  function instrucoesPagamento(e, r, nova) {
    abrir('<div class="loading"><span></span>A preparar os dados de pagamento…</div>');
    var base = viaGilf(e) ? (ST.pagamento || {}) : {};
    (API.pagamentoEvento ? API.pagamentoEvento(e.id) : Promise.resolve(base)).catch(function () { return base; }).then(function (P) { P = P || {}; desenharPagamento(e, r, nova, P); });
  }
  function desenharPagamento(e, r, nova, P) {
    var valor = r.valor > 0 ? kz(r.valor, e.moeda) : "A indicar pela organização", temDados = P.mcx || P.iban, gilf = P.quem === "gilf" || viaGilf(e);
    var quem = gilf ? (P.titular || "Luadeira Digital Angola") : (P.titular || P.organizador || "a organização");
    abrir('<div class="okmark okmark--gold">' + ic("ticket") + '</div><h2 id="mTitle">' + (nova ? "Reserva feita: falta pagar" : "Pagar bilhete") + "</h2>" +
      '<div class="paybox"><div><span>Valor</span><b>' + esc(valor) + '</b></div><div><span>Bilhete</span><b>' + esc(r.tipo || "Geral") + '</b></div><div><span>Código da reserva</span><b class="code">' + esc(r.codigo) + "</b></div></div>" +
      (e.bilheteira ? '<p class="small">' + ic("check") + " Pagamento seguro pela <b>Bilheteira GiLF</b>: paga à Luadeira Digital Angola e o bilhete é confirmado pela equipa GiLF.</p>" : "") +
      (temDados ? '<div class="paymeth">' +
        (P.mcx ? '<div><h3>Multicaixa Express</h3><p>Transferir para o número <b>' + esc(P.mcx) + "</b> (" + esc(quem) + ")</p></div>" : "") +
        (P.iban ? '<div><h3>Transferência bancária</h3><p>IBAN <b class="code">' + esc(P.iban) + "</b>" + (P.banco ? "<br>" + esc(P.banco) : "") + "<br>Titular: " + esc(quem) + "</p></div>" : "") +
        '<p class="small">Use o código <b>' + esc(r.codigo) + "</b> como descritivo do pagamento.</p></div>"
        : '<p class="note">A organização ainda não indicou os dados de pagamento na plataforma. Guarde o seu código; os dados aparecem aqui em «Pagar bilhete» assim que estiverem disponíveis.</p>') +
      (r.expira ? '<p class="note">Pague até <b>' + esc(fLong.format(dt(r.expira)) + ", " + fHora.format(dt(r.expira))) + "</b>. Depois dessa hora a reserva expira e o lugar passa à lista de espera.</p>" : "") +
      (P.instrucoes ? '<p class="small">' + esc(P.instrucoes) + "</p>" : "") +
      (temDados ? '<form class="form" data-form="bilpago" data-id="' + esc(e.id) + '"><label>Já pagou? Indique o número da operação<input name="nota" required maxlength="300" placeholder="N.º do talão ou referência do banco"></label><div class="btns"><button class="btn" type="submit">Já paguei</button><a class="btn btn--line" href="#/conta" data-close>Os meus bilhetes</a></div></form>'
        : '<div class="btns"><a class="btn btn--line" href="#/conta" data-close>Os meus bilhetes</a></div>'));
  }
  function sucesso(e, r) {
    if (r.estado === "confirmado" && r.pagamento === "pendente") return instrucoesPagamento(e, r, true);
    var ok = r.estado === "confirmado", d = dt(e.inicio);
    var msg = (ok ? "Confirmo a minha participação" : "Inscrevi-me na lista de espera") + " — GiLF Eventos\n\n" + e.titulo + "\n" + fLong.format(d) + ", " + fHora.format(d) + "\n" + lugarTxt(e) + "\n\nNome: " + (ST.user ? ST.user.nome : "") + "\nCódigo: " + r.codigo;
    abrir('<div class="okmark">' + ic("check") + '</div><h2 id="mTitle">' + (ok ? "Vai participar!" : "Está na lista de espera") + "</h2>" +
      '<p class="small">' + (ok ? "O bilhete fica em «Os meus eventos». Mostre o código QR à entrada." : "Se alguém cancelar, o lugar passa automaticamente para si e aparece em «Os meus eventos»." + (ePago(e) ? " Nessa altura recebe os dados para pagar." : "")) + "</p>" +
      (ok ? '<div style="display:flex;gap:14px;align-items:center;margin:14px 0"><div class="qr" data-qr="' + esc(r.codigo + "|" + e.id) + '"></div><div><div class="code">' + esc(r.codigo) + '</div><div class="small">' + esc((r.tipo ? r.tipo + " · " : "") + quando(e.inicio, tzDe(e))) + "</div></div></div>" : '<p class="code">' + esc(r.codigo) + "</p>") +
      '<div class="btns"><a class="btn btn--wa" target="_blank" rel="noopener" href="' + wa(msg) + '">Enviar à organização</a><button class="btn btn--line" type="button" data-act="ics" data-id="' + e.id + '">Calendário</button></div>');
  }
  var qrPromessa = null;
  function desenharQRs(root) {
    if (!root.querySelector("[data-qr]")) return;
    if (!window.qrcode) { qrPromessa = qrPromessa || new Promise(function (ok, ko) { var sc = document.createElement("script"); sc.src = "vendor/qrcode.js"; sc.onload = ok; sc.onerror = ko; document.head.appendChild(sc); }); qrPromessa.then(function () { desenharQRs(root); }); return; }
    root.querySelectorAll("[data-qr]").forEach(function (el) {
      try { var q = window.qrcode(0, "M"); q.addData(el.dataset.qr); q.make(); el.innerHTML = q.createSvgTag({ cellSize: 3, margin: 0, scalable: true }); }
      catch (x) { el.textContent = el.dataset.qr.split("|")[0]; }
    });
  }
  function baixarIcs(e) {
    function f(s) { return new Date(s).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); }
    function x(s) { return String(s || "").replace(/[\\,;]/g, "\\$&").replace(/\n/g, "\\n"); }
    var ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//GiLF Eventos//PT", "BEGIN:VEVENT", "UID:" + e.id + "@gilfeventos", "DTSTAMP:" + f(new Date()), "DTSTART:" + f(e.inicio), "DTEND:" + f(e.fim || e.inicio), "SUMMARY:" + x(e.titulo), "LOCATION:" + x(lugarTxt(e)), "DESCRIPTION:" + x(e.descricao + "\n\n" + location.href.split("#")[0] + "#/evento/" + e.id), "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" })); a.download = e.id + ".ics"; document.body.appendChild(a); a.click(); a.remove();
  }

  /* ================= cliques ================= */
  document.addEventListener("click", function (ev) { var l = ev.target.closest("[data-clique]"); if (l) API.clique(+l.getAttribute("data-clique")); }, true);
  document.addEventListener("click", function (ev) {
    var t = ev.target.closest("[data-act],[data-close],[data-go],[data-goto],[data-scroll]");
    if (!t) { var m = document.getElementById("meMenu"); if (m && !ev.target.closest(".me")) m.classList.remove("on"); if (ev.target === modal) fechar(); return; }
    if (t.hasAttribute("data-close")) return fechar();
    if (t.dataset.go) { location.hash = t.dataset.go; return; }
    if (t.dataset.goto) { ev.preventDefault(); var alvo = t.dataset.goto; if (location.hash !== "#/" && location.hash !== "") { location.hash = "#/"; setTimeout(function () { var el = document.getElementById(alvo); if (el) el.scrollIntoView(); }, 80); } else { var el2 = document.getElementById(alvo); if (el2) el2.scrollIntoView({ behavior: "smooth" }); } return; }
    if (t.dataset.scroll) { ev.preventDefault(); var sc = document.getElementById(t.dataset.scroll); if (sc) sc.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    var a = t.dataset.act, id = t.dataset.id;
    if (a === "sugerir") { if (!precisaConta(abrirSugerir)) return; return abrirSugerir(); }
    if (a === "dlink") { var dd = DMAP[+id]; if (!dd) return;
      if (!precisaConta(function () { API.interesse(dd.id, true).catch(function () {}); abrirLinkDest(dd); }, "Crie a sua conta gratuita para ver os detalhes e a inscrição deste evento. Avisamos quando a data se aproximar.")) return;
      API.clique(dd.id); API.interesse(dd.id, true).catch(function () {}); window.open(dd.url, "_blank", "noopener"); return; }
    if (a === "interesse") { var di = +id, qq = t.dataset.q === "1"; if (!precisaConta(function () { acao(function () { return API.interesse(di, true); }, "Guardado nos seus interesses", ["dest", "dest:meus"]); }, "Crie a sua conta gratuita para guardar este evento nos seus interesses e receber os lembretes.")) return;
      acao(function () { return API.interesse(di, qq); }, qq ? "Guardado nos seus interesses" : "Removido dos interesses", ["dest", "dest:meus"]); return; }
    if (a === "liquidar") { var nl = prompt("Registar a transferência de " + kz(+t.dataset.v) + " ao organizador. Referência da transferência (opcional):", ""); if (nl === null) return;
      acao(function () { return API.adminLiquidar(id, nl); }, "Transferência registada", ["admin:bil", "bil:"]).catch(function () {}); return; }
    if (a === "plano") { if (!precisaConta(function () { abrirPlano(id); }, "Crie a sua conta gratuita para escolher um pacote. O pedido e o pagamento são feitos aqui na plataforma.")) return; abrirPlano(id); return; }
    if (a === "pedver") { var lp = C["ped:meus"], pp = Array.isArray(lp) ? lp.filter(function (x) { return x.id === id; })[0] : null; if (pp) abrir(pagamentoHTML(pp)); return; }
    if (a === "pedcancel") { if (!confirm("Cancelar este pedido?")) return; acao(function () { return API.cancelarPedido(id); }, "Pedido cancelado", ["ped:"]).catch(function () {}); return; }
    if (a === "pvalor") { var vv = prompt("Valor do pedido em Kz:", t.dataset.v || ""); if (vv === null) return; vv = parseInt(String(vv).replace(/\D/g, ""), 10); if (isNaN(vv)) { toast("Indique um número", true); return; }
      acao(function () { return API.adminValorPedido(id, vv); }, "Valor indicado ao cliente", ["admin:ped"]).catch(function () {}); return; }
    if (a === "pdec") { var sim = t.dataset.v === "1", nota = sim ? "" : prompt("Motivo da recusa (o cliente vê esta nota):", ""); if (!sim && nota === null) return; if (sim && !confirm("Confirmar o pagamento e activar o pacote agora?")) return;
      acao(function () { return API.adminDecidirPedido(id, sim, nota || ""); }, sim ? "Pacote activado" : "Pedido recusado", ["admin:ped", "ped:"]).catch(function () {}); return; }
    if (a === "dimg") { var nu = prompt("Endereço (https://…) da fotografia oficial do evento. Deixe vazio para tirar.", t.dataset.u || ""); if (nu === null) return; nu = nu.trim();
      if (nu && !/^https:\/\//.test(nu)) { toast("O endereço tem de começar por https://", true); return; }
      acao(function () { return API.imagemDestaque(+id, nu); }, "Fotografia actualizada", ["dest", "admin:dest"]); return; }
    if (a === "dmod") { acao(function () { return API.moderarDestaque(+id, t.dataset.e); }, "Actualizado", ["dest", "admin:dest"]); return; }
    if (a === "tier-tab") { document.querySelectorAll("[data-act=tier-tab]").forEach(function (b) { b.setAttribute("aria-selected", String(b === t)); }); document.querySelectorAll("[data-tiers]").forEach(function (x) { x.hidden = x.getAttribute("data-tiers") !== id; }); return; }
    if (t.tagName === "A") ev.preventDefault();
    if (a === "menu") { var mm = document.getElementById("meMenu"); mm.classList.toggle("on"); t.setAttribute("aria-expanded", mm.classList.contains("on")); return; }
    if (a === "entrar" || a === "registar" || a === "recuperar") { var then = t.dataset.then; abrirConta(a, then ? function () { location.hash = then; render(); } : undefined); return; }
    if (a === "sair") { acao(function () { return API.sair(); }, "Sessão terminada", [""]).then(function () { location.hash = "#/"; }).catch(function () {}); return; }
    if (a === "participar") { var e = evento(id), tp = t.dataset.tipo; if (!precisaConta(function () { abrirParticipar(e, tp); })) return; return abrirParticipar(e, tp); }
    if (a === "cancelar") { if (!confirm("Cancelar a participação? O lugar passa para a próxima pessoa da lista de espera.")) return; acao(function () { return API.cancelar(id); }, "Participação cancelada", ["part:" + id]).catch(function () {}); return; }
    if (a === "juntar") { var fazer = function () { return acao(function () { return API.juntar(id); }, "Bem-vindo ao grupo!", ["memb:" + id]).catch(function () {}); }; if (!precisaConta(fazer)) return; fazer(); return; }
    if (a === "sair-grupo") { if (!confirm("Sair deste grupo?")) return; acao(function () { return API.sairGrupo(id); }, "Saiu do grupo", ["memb:" + id]).catch(function () {}); return; }
    if (a === "partilhar-grupo") { var g = grupo(id); window.open("https://wa.me/?text=" + encodeURIComponent("Junte-se ao grupo " + g.nome + " no GiLF Eventos: " + location.href.split("?")[0]), "_blank", "noopener"); return; }
    if (a === "ics") { baixarIcs(evento(id)); return; }
    if (a === "limpar") { location.hash = "#/procurar" + (/tipo=grupos/.test(location.hash) ? "?tipo=grupos" : ""); return; }
    if (a === "apagar-com") { if (!confirm("Apagar este comentário?")) return; acao(function () { return API.apagarComentario(id); }, "Comentário apagado", ["com:" + t.dataset.ev, "admin:recentes"]).catch(function () {}); return; }
    if (a === "apagar-post") { if (!confirm("Apagar esta publicação?")) return; acao(function () { return API.apagarPublicacao(id); }, "Publicação apagada", ["posts:" + t.dataset.g, "admin:recentes"]).catch(function () {}); return; }
    if (a === "aprovar" || a === "rejeitar") { acao(function () { return API.editarGrupo(id, { estado: a === "aprovar" ? "aprovado" : "rejeitado" }); }, a === "aprovar" ? "Grupo aprovado" : "Grupo rejeitado", ["admin:"]).catch(function () {}); return; }
    if (a === "destaque") { acao(function () { return API.editarGrupo(id, { destaque: t.dataset.v === "1" }); }, "Guardado", ["admin:"]).catch(function () {}); return; }
    if (a === "apagar-grupo") { if (!confirm("Apagar este grupo e TODOS os seus eventos e inscrições? Não pode ser desfeito.")) return; acao(function () { return API.apagarGrupo(id); }, "Grupo apagado", ["admin:"]).then(function () { location.hash = "#/admin/grupos"; }).catch(function () {}); return; }
    if (a === "apagar-evento") { if (!confirm("Apagar este evento e todas as inscrições? Para avisar os inscritos, prefira mudar o estado para «Cancelado».")) return; acao(function () { return API.apagarEvento(id); }, "Evento apagado", ["admin:"]).then(function () { location.hash = isAdmin() ? "#/admin/eventos" : "#/conta"; }).catch(function () {}); return; }
    if (a === "pagar") { var ep = evento(id), rp = rsvp(id); if (ep && rp) instrucoesPagamento(ep, rp, false); return; }
    if (a === "conf-pag") {
      abrir('<h2 id="mTitle">Confirmar pagamento</h2><p class="small">' + esc(t.dataset.nome || "") + '</p><form class="form" data-form="conf-pag" data-id="' + esc(id) + '" data-ev="' + esc(t.dataset.ev) + '">' +
        '<label>Método<select name="metodo"><option>Multicaixa Express</option><option>Transferência bancária</option><option>Numerário</option><option>Outro</option></select></label>' +
        '<label>Valor recebido (Kz)<input name="valor" type="number" min="0" step="100" value="' + esc(t.dataset.valor || "") + '" required></label>' +
        '<p class="note">Confirme só depois de ver o dinheiro na conta. O bilhete com QR fica imediatamente válido.</p><button class="btn btn--lg btn--block" type="submit">' + ic("check") + " Confirmar pagamento</button></form>");
      return;
    }
    if (a === "anular-pag") { if (!confirm("Anular este pagamento? O bilhete volta a ficar por pagar.")) return; acao(function () { return API.confirmarPagamento(id, false, "", null); }, "Pagamento anulado", ["insc:" + t.dataset.ev, "admin:vendas"]).catch(function () {}); return; }
    if (a === "bil-add") { document.getElementById("bilRows").insertAdjacentHTML("beforeend", linhaBilhete({})); var rows = document.querySelectorAll(".bilrow"); rows[rows.length - 1].querySelector("input[name=b_nome]").focus(); return; }
    if (a === "bil-del") { var row = t.closest(".bilrow"); if (row) row.remove(); return; }
    if (a === "csv-vendas") {
      var VV = C["admin:vendas"]; if (!VV || !VV.por_evento) return;
      csv([["Evento", "Data", "Lugares", "Vendidos", "Pagos", "Por pagar", "Receita (Kz)", "Por receber (Kz)", "Presenças"]].concat(VV.por_evento.map(function (x) { return [x.titulo, fCurta.format(dt(x.inicio)), x.vagas, x.vendidos, x.pagos, x.por_pagar, x.receita, x.pendente, x.presencas]; })), "vendas-gilf-eventos.csv"); return;
    }
    if (a === "camera") { abrirCamera(id); return; }
    if (a === "parar-camera") { pararCamera(); var cb = document.getElementById("camBox"); if (cb) cb.hidden = true; return; }
    if (a === "csv-insc") {
      var L = C["insc:" + id]; if (!Array.isArray(L)) return; var ee = evento(id);
      csv([["Nome", "Email", "Telefone", "Cargo", "Organização", "Estado", "Bilhete", "Valor (Kz)", "Pagamento", "Método", "Pago em", "Código", "Procura", "B2B", "Presente", "Inscrito em"]].concat(L.map(function (i) { return [i.nome, i.email, i.telefone, i.cargo, i.organizacao, i.estado, i.tipo_bilhete || "Geral", i.valor || 0, i.pagamento, i.metodo || "", i.pago_em ? fCurta.format(dt(i.pago_em)) : "", i.codigo, i.objectivo, i.quer_b2b ? "sim" : "não", i.check_in_em ? "sim" : "não", fCurta.format(dt(i.criado_em))]; })), "inscricoes-" + ee.id + ".csv"); return;
    }
    if (a === "csv-users") {
      var k = Object.keys(C).filter(function (x) { return x.indexOf("admin:users:") === 0; })[0], U = k && C[k]; if (!Array.isArray(U)) return;
      csv([["Nome", "Email", "Telefone", "Cidade", "Cargo", "Organização", "Papel", "Participações", "Presenças", "Registado em"]].concat(U.filter(function (u) { return !u.demo; }).map(function (u) { return [u.nome, u.email, u.telefone, u.cidade, u.cargo, u.organizacao, u.papel, u.n_inscricoes, u.n_presencas, fCurta.format(dt(u.criado_em))]; })), "membros-gilf-eventos.csv"); return;
    }
    if (a === "repor-demo") { if (!confirm("Apagar todos os dados de demonstração deste browser e começar de novo?")) return; API.reporDemo(); limpar(); carregar().then(function () { desenharTopo(); location.hash = "#/"; render(); }); return; }
  });

  /* ================= formulários ================= */
  var TRATADO = { perfil: 1, participar: 1, comentar: 1, post: 1, "editar-grupo": 1, evento: 1, organizador: 1, "conf-pag": 1, pagamentos: 1 };
  document.addEventListener("submit", async function (ev) {
    var f = ev.target, k = f.dataset && f.dataset.form; if (!k) return;
    ev.preventDefault(); var fd = new FormData(f), id = f.dataset.id, btn = f.querySelector("[type=submit]");
    function val(n) { return String(fd.get(n) || "").trim(); }
    if (btn) btn.disabled = true;
    if (k === "bilpago") {
      try { await API.marcarBilhetePago(id, val("nota")); fechar(); toast("Obrigado! O pagamento vai ser confirmado e o bilhete fica válido."); }
      catch (e5) { toast(e5.message, true); } finally { if (btn) btn.disabled = false; }
      return;
    }
    if (k === "plano") {
      try {
        var det = { nota: val("nota"), empresa: val("empresa"), alvo: val("alvo"), imagem: val("imagem"), link: val("link") };
        var pr = await API.pedirPlano(id, val("evento"), val("grupo"), Number(fd.get("qtd")) || 1, det);
        limpar("ped:"); limpar("admin:ped"); abrir(pagamentoHTML(pr)); toast("Pedido criado: " + pr.referencia);
      } catch (e2) { toast(e2.message, true); } finally { if (btn) btn.disabled = false; }
      return;
    }
    if (k === "pedpago") {
      try { await API.marcarPedidoPago(id, val("comp")); limpar("ped:"); limpar("admin:ped"); var l2 = await API.meusPedidos(); C["ped:meus"] = l2; var p2 = l2.filter(function (x) { return x.id === id; })[0]; if (p2) abrir(pagamentoHTML(p2)); toast("Obrigado! Vamos confirmar o pagamento."); }
      catch (e3) { toast(e3.message, true); } finally { if (btn) btn.disabled = false; }
      return;
    }
    if (k === "planos-precos") {
      try { var o = {}; ["destaque_dia", "pro_mes", "anuncio_mes", "bilheteira_taxa"].forEach(function (n) { var v = val(n); o[n] = v === "" ? null : Number(v); });
        await API.guardarPlanos(o); ST.planos = o; toast("Preços guardados"); render(); }
      catch (e4) { toast(e4.message, true); } finally { if (btn) btn.disabled = false; }
      return;
    }
    if (k === "mkq") { if (btn) btn.disabled = false; location.hash = "#/destaques" + qsBuild({ q: val("q"), r: val("r") }); return; }
    try {
      if (k === "registar") {
        var r = await API.registar({ nome: val("nome"), email: val("email"), telefone: val("telefone"), cidade: val("cidade"), password: fd.get("pw") });
        if (r.confirmar) { abrir('<div class="okmark">' + ic("check") + '</div><h2 id="mTitle">Confirme o seu email</h2><p class="muted">Enviámos um link para <b>' + esc(val("email")) + "</b>. Abra-o para activar a conta e depois entre aqui. Veja também a pasta de spam.</p>"); return; }
        limpar(); await carregar(); desenharTopo(); fechar(); toast("Bem-vindo, " + val("nome").split(" ")[0]);
        var cb = depoisConta; depoisConta = null; if (cb) cb(); else render(); return;
      }
      if (k === "entrar") {
        await API.entrar(val("email"), fd.get("pw")); limpar(); await carregar(); desenharTopo(); fechar(); toast("Sessão iniciada");
        var cb2 = depoisConta; depoisConta = null; if (cb2) cb2(); else render(); return;
      }
      if (k === "recuperar") { await API.recuperar(val("email")); abrir('<div class="okmark">' + ic("check") + '</div><h2 id="mTitle">Verifique o seu email</h2><p class="muted">Se existir uma conta com <b>' + esc(val("email")) + "</b>, recebe um link para definir uma nova palavra-passe.</p>"); return; }
      if (k === "nova-pw") { await API.novaPassword(fd.get("pw")); toast("Palavra-passe alterada"); f.reset(); if (location.hash.indexOf("nova-password") >= 0) location.hash = "#/conta"; return; }
      if (k === "perfil") { await acao(function () { return API.guardarPerfil({ nome: val("nome"), telefone: val("telefone"), cidade: val("cidade"), cargo: val("cargo"), organizacao: val("organizacao") }); }, "Perfil guardado"); return; }
      if (k === "participar") {
        var e = evento(id), res = await acao(function () { return API.participar(id, val("tipo"), val("objectivo"), !!fd.get("b2b")); }, null, ["part:" + id, "memb:" + e.grupo, "admin:vendas", "insc:" + id]);
        sucesso(evento(id) || e, res); return;
      }
      if (k === "sugerir") {
        await acao(function () { return API.sugerirDestaque({ titulo: val("titulo"), inicio: val("inicio"), cidade: val("cidade"), pais: val("pais"), local: val("local"), url: val("url"), categoria: val("categoria"), resumo: val("resumo") }); }, null, ["admin:dest"]);
        abrir('<div class="okmark">' + ic("check") + '</div><h2 id="mTitle">Obrigado!</h2><p class="small">A sugestão vai ser verificada pela equipa GiLF e aparece nos Destaques depois de aprovada.</p><button class="btn btn--line" type="button" data-close>Fechar</button>'); return;
      }
      if (k === "comentar") { if (!precisaConta()) return; await acao(function () { return API.comentar(id, val("t")); }, null, ["com:" + id]); return; }
      if (k === "post") { await acao(function () { return API.publicar(id, val("t")); }, "Publicado", ["posts:" + id]); return; }
      if (k === "checkin") { await fazerCheckIn(id, val("codigo")); var inp = document.querySelector('[data-form=checkin] input'); if (inp) { inp.value = ""; inp.focus(); } return; }
      if (k === "conf-pag") {
        var vv = val("valor"); fechar();
        await acao(function () { return API.confirmarPagamento(id, true, val("metodo"), vv === "" ? null : Number(vv)); }, "Pagamento confirmado: bilhete válido", ["insc:" + f.dataset.ev, "admin:vendas"]); return;
      }
      if (k === "pagamentos") {
        await acao(function () { return API.guardarPagamento({ titular: val("titular"), banco: val("banco"), iban: val("iban"), mcx: val("mcx"), whatsapp: val("whatsapp").replace(/\D/g, ""), prazo_horas: Math.max(1, Number(val("prazo")) || 48), instrucoes: val("instrucoes") }); }, "Dados de pagamento guardados"); return;
      }
      if (k === "organizador") { await acao(function () { return API.adminOrganizador(id, val("email"), true); }, "Organizador adicionado", ["memb:" + id]); return; }
      if (k === "editar-grupo") {
        var o = { nome: val("nome"), cidade: val("cidade"), categoria: val("categoria"), descricao: val("descricao") };
        if (f.querySelector("[name=p_iban]")) o.pagamento = { titular: val("p_titular"), banco: val("p_banco"), iban: val("p_iban"), mcx: val("p_mcx"), instrucoes: val("p_instrucoes") };
        if (isAdmin()) { o.estado = val("estado"); o.destaque = !!fd.get("destaque"); }
        await acao(function () { return API.editarGrupo(id, o); }, "Grupo guardado", ["admin:"]); location.hash = "#/grupo/" + id; return;
      }
      if (k === "evento") {
        if (val("hf") <= val("hi")) { toast("A hora de fim tem de ser depois do início", true); return; }
        var online = val("formato") === "online", gid = val("grupo") || f.dataset.g, g = grupo(gid) || {};
        var ini = new Date(val("data") + "T" + val("hi")), fimD = new Date(val("data") + "T" + val("hf"));
        var dados = { titulo: val("titulo"), inicio: ini.toISOString(), fim: fimD.toISOString(), formato: val("formato"), local: online ? "" : val("local") || "A confirmar", endereco: online ? "" : val("endereco"),
          cidade: online ? "Online" : val("cidade") || (g.cidade !== "Online" ? g.cidade : ""), vagas: Number(val("vagas")) || 40, descricao: val("descricao"), link: val("link"), certificado: !!fd.get("certificado"), moeda: val("moeda") || "AOA", imagem: val("imagem") };
        var bn = fd.getAll("b_nome"), bp = fd.getAll("b_preco"), bl = fd.getAll("b_lot"), bd = fd.getAll("b_desc"), bi = fd.getAll("b_id"), bpac = fd.getAll("b_pac"), blo = fd.getAll("b_lote"), bde = fd.getAll("b_desde"), bat = fd.getAll("b_ate"), usados = {};
        dados.bilhetes = [];
        bn.forEach(function (n, x) {
          n = String(n).trim(); if (!n) return;
          var bid = String(bi[x] || "").trim() || slugJs(n), k2 = 2, base = bid; while (usados[bid]) bid = base + "-" + k2++; usados[bid] = 1;
          dados.bilhetes.push({ id: bid, nome: n, preco: String(bp[x]).trim() === "" ? null : Math.max(0, Number(bp[x])), lotacao: String(bl[x]).trim() === "" ? null : Math.max(1, Number(bl[x])), descricao: String(bd[x] || "").trim() });
          var tb = dados.bilhetes[dados.bilhetes.length - 1];
          if (String(bpac[x] || "").trim()) tb.pacote = String(bpac[x]).trim();
          if (String(blo[x] || "").trim()) tb.lote = String(blo[x]).trim();
          if (bde[x]) tb.desde = String(bde[x]); if (bat[x]) tb.ate = String(bat[x]);
        });
        var nums = dados.bilhetes.map(function (t) { return t.preco; }).filter(function (v) { return v != null; });
        dados.preco = !dados.bilhetes.length ? 0 : nums.length ? Math.min.apply(null, nums) : null;
        if (isAdmin()) { dados.oficial = !!fd.get("oficial"); dados.patrocinado = !!fd.get("patrocinado"); }
        if (id) { dados.estado = val("estado") || "publicado"; await acao(function () { return API.editarEvento(id, dados); }, "Evento guardado", ["admin:"]); location.hash = "#/evento/" + id; }
        else { dados.grupo = gid; var nid = await acao(function () { return API.criarEvento(dados); }, "Evento publicado", ["admin:"]); location.hash = "#/evento/" + nid; }
        return;
      }
    } catch (e) { if (!TRATADO[k]) toast(e.message, true); }
    finally { if (btn && document.body.contains(btn)) btn.disabled = false; }
  });

  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !modal.hidden) fechar(); });
  document.getElementById("hsearch").addEventListener("submit", function (ev) { ev.preventDefault(); var f = new FormData(this); location.hash = "#/procurar" + qsBuild({ q: f.get("q"), cidade: f.get("cidade") }); });

  /* ================= router ================= */
  function desenharTabbar() {
    var tb = document.getElementById("tabbar"); if (!tb) return;
    var h = location.hash || "#/", ativo = /^#\/(destaques|procurar)/.test(h) ? "agenda" : /^#\/publicar/.test(h) ? "publicar" : /^#\/conta\?tab=perfil/.test(h) ? "conta" : /^#\/conta/.test(h) ? "bilhetes" : /^#\/?$/.test(h) ? "inicio" : "";
    var it = function (id, href, icn, txt, act) { return (act ? '<button type="button" data-act="' + act + '"' : '<a href="' + href + '"') + ' class="tb__i' + (ativo === id ? " on" : "") + (id === "publicar" ? " tb__i--plus" : "") + '"' + (ativo === id ? ' aria-current="page"' : "") + "><span>" + ic(icn) + "</span>" + txt + (act ? "</button>" : "</a>"); };
    tb.innerHTML = it("inicio", "#/", "home", "Início") + it("agenda", "#/destaques", "cal", "Agenda") + it("publicar", "#/publicar", "plus", "Publicar") +
      (ST.user ? it("bilhetes", "#/conta", "ticket", "Bilhetes") + it("conta", "#/conta?tab=perfil", "user", "Conta") : it("bilhetes", "", "ticket", "Bilhetes", "entrar") + it("conta", "", "user", "Entrar", "registar"));
  }
  function render() {
    setTimeout(desenharTabbar, 0);
    var h = location.hash.replace(/^#\/?/, ""), parts = h.split("?"), seg = parts[0].split("/"), q = qsParse(parts[1]);
    if (seg[0] !== "gerir") pararCamera();
    document.body.classList.remove("has-bar");
    var mm = document.getElementById("meMenu"); if (mm) mm.classList.remove("on");
    promo(); setTimeout(tickCd, 0);
    switch (seg[0]) {
      case "": pgInicio(); break;
      case "procurar": pgProcurar(q); break;
      case "destaques": pgDestaques(q); break;
      case "gilf": pgGilf(); break;
      case "publicar": case "organizar": pgPublicar(); break;
      case "evento": if (seg[2] === "editar") pgEditarEvento(seg[1]); else pgEvento(seg[1]); break;
      case "grupo": if (seg[2] === "novo-evento") pgNovoEvento(seg[1]); else if (seg[2] === "editar") pgEditarGrupo(seg[1]); else pgGrupo(seg[1], q); break;
      case "criar-grupo": pgCriarGrupo(); break;
      case "gerir": pgGerir(seg[1], q); break;
      case "conta": pgConta(q); break;
      case "admin": pgAdmin(seg[1] || "", q); break;
      case "nova-password": pgNovaPw(); break;
      default: pgNada();
    }
  }
  var ultimo = location.hash;
  window.addEventListener("hashchange", function () {
    var mesma = ultimo.split("?")[0] === location.hash.split("?")[0] && /^#\/(procurar|grupo|conta|admin|gerir)/.test(location.hash);
    ultimo = location.hash; fechar(); render(); if (!mesma) window.scrollTo(0, 0);
  });
  API.onAuth(function (ev) {
    if (ev === "PASSWORD_RECOVERY") { location.hash = "#/nova-password"; return; }
    if (ev === "SIGNED_OUT") { try { localStorage.removeItem(CK); } catch (e) {} carregar().then(function () { desenharTopo(); if (modal.hidden) render(); }); }
  });

  /* ================= arranque ================= */
  var demo = document.getElementById("demo");
  if (!API.live) { demo.hidden = false; demo.innerHTML = 'Modo demonstração: dados de exemplo guardados só neste browser. A primeira conta criada fica administradora. <button class="linkbtn" type="button" data-act="repor-demo">Repor dados</button>'; }
  document.getElementById("fMarca").textContent = "© GiLF Eventos · " + D.org.marca;
  document.getElementById("fWa").href = "https://wa.me/" + D.org.whatsapp;
  document.getElementById("dl-cidades").innerHTML = ["Online"].concat(D.cidades).map(function (c) { return '<option value="' + esc(c) + '">'; }).join("");
  (function () {
    var b = document.getElementById("temaBtn"), html = document.documentElement, mq = window.matchMedia("(prefers-color-scheme: dark)");
    function escuro() { var t = html.getAttribute("data-theme"); return t ? t === "dark" : mq.matches; }
    function sync() { var d = escuro(); b.classList.toggle("is-dark", d); b.setAttribute("aria-label", d ? "Mudar para modo claro" : "Mudar para modo escuro"); var m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = d ? "#121212" : "#ffffff"; }
    b.addEventListener("click", function () { var n = escuro() ? "light" : "dark"; html.classList.add("tema-anim"); html.setAttribute("data-theme", n); try { localStorage.setItem("ge:tema", n); } catch (e) {} sync(); setTimeout(function () { html.classList.remove("tema-anim"); }, 400); });
    if (mq.addEventListener) mq.addEventListener("change", sync); sync();
  })();
  var CA = lerCache();
  if (API.live && API.destaques && !CA) { PEND.dest = 1; API.destaques().then(function (v) { C.dest = v; guardarCache(); }, function (e) { C.dest = { erro: e.message }; }).then(function () { delete PEND.dest; if (pronto && modal.hidden && !ocupado()) render(); }); }
  var pronto = false;
  function ocupado() { var a = document.activeElement; return a && a !== document.body && main.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName); }
  if (CA && CA.st) {
    ST = CA.st; if (CA.dest) C.dest = CA.dest; desenharTopo(); render(); pronto = true;
    if (API.destaques) API.destaques().then(function (v) { C.dest = v; guardarCache(); }).catch(function () {});
    carregar().then(function () { desenharTopo(); if (modal.hidden && !ocupado()) { var y = window.scrollY; render(); window.scrollTo(0, y); } });
  } else {
    main.innerHTML = '<div class="wrap" style="padding:60px 0">' + carregando() + "</div>";
    carregar().then(function () { desenharTopo(); render(); pronto = true; });
  }
})();
