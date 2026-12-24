// Collect content/*.json (edited on the admin page) into data/site_data.js, read by index.html.
// Runs automatically on the hosting server after every save; locally:  node tools/build_site.mjs
import fs from "node:fs";
import path from "node:path";
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const C = path.join(ROOT, "content");
const read = f => JSON.parse(fs.readFileSync(f, "utf8"));
const list = dir => { const d = path.join(C, dir); return fs.existsSync(d)
  ? fs.readdirSync(d).filter(f => f.endsWith(".json")).map(f => ({ ...read(path.join(d, f)), _id: f.replace(/\.json$/, "") })) : []; };
const img = p => (p || "").replace(/^\/+/, "");               // "/assets/uploads/x.jpg" -> "assets/uploads/x.jpg"
const imgs = a => (a || []).map(x => img(typeof x === "string" ? x : x.image)).filter(Boolean);
const byDate = (a, b) => String(b.date).localeCompare(String(a.date));
const day = d => String(d || "").slice(0, 10);

// People order (automatic):
//  current members: no admission date first (existing members, by "order"), then by admission month, earliest first
//  alumni: graduation month, most recent first; alumni without a date follow, by "order"
const ym = v => (/^\d{4}-\d{2}/.test(String(v || "")) ? String(v).slice(0, 7) : "");
const tie = (a, b) => (a.order ?? 999) - (b.order ?? 999) || a.name.localeCompare(b.name);
const all = list("people");
const current = all.filter(p => p.status !== "alumni")
  .sort((a, b) => (!!ym(a.joined) - !!ym(b.joined)) || ym(a.joined).localeCompare(ym(b.joined)) || tie(a, b));
const alumni = all.filter(p => p.status === "alumni")
  .sort((a, b) => (!!ym(b.graduated) - !!ym(a.graduated)) || ym(b.graduated).localeCompare(ym(a.graduated)) || tie(a, b));
const people = [...current, ...alumni]
  .map(p => ({ id: p._id, aliases: p.aliases || "", name: p.name, status: p.status || "current", position: p.position || "", photo: img(p.photo),
               research: p.research || "", email: p.email || "", scholar: /^https?:\/\/scholar\.google\./.test(p.scholar || "") ? p.scholar : "", career: p.career || "", now: p.now || "",
               joined: ym(p.joined), graduated: ym(p.graduated),
               education: (p.education || []).filter(e => e && e.degree).map(e => ({ degree: e.degree, detail: e.detail || "" })) }));
// IF: one entry per year with a table of journals (older one-journal entries still work).
// "JCR 순위" may be written as "7/180" (rank / journals in the category) or directly as the top-% number.
const pct = v => { v = String(v || "").trim(); const m = v.match(/^(\d+)\s*\/\s*(\d+)$/);
  return m ? (100 * +m[1] / +m[2]).toFixed(1) : (/^\d+(\.\d+)?%?$/.test(v) ? v.replace("%", "") : ""); };
const readIfs = () => list("impact_factors").flatMap(e => (e.journals || [e]).map(r => ({ journal: r.journal, year: Number(e.year || r.year), if: String(r.if || "").trim(), rank: pct(r.rank) })))
  .filter(r => r.journal && r.year && (r.if || r.rank));
const readGa = () => list("graphical_abstracts").map(r => ({ title: r.title || "", doi: String(r.doi || "").toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, ""), image: img(r.image) }))
  .filter(r => r.image);                                                        // blanks waiting for a picture are skipped
const ifs = readIfs(), ga = readGa();
const SITE = { ifs, ga,
  built: new Date().toISOString(),
  settings: fs.existsSync(path.join(C, "settings.json")) ? read(path.join(C, "settings.json")) : {},
  people,
  honors: list("honors").sort(byDate).map(h => ({ date: day(h.date), title: h.title, photos: imgs(h.photos), news: !!h.news })),
  events: list("gallery").sort(byDate).map(g => ({ date: day(g.date), title: g.title, photos: imgs(g.photos) })).filter(g => g.photos.length),
  records: list("records").sort((a, b) => (a.order ?? 999) - (b.order ?? 999)).map(r => ({ title: r.title, text: r.text || "", photo: img(r.photo) })),
  covers: list("covers").sort(byDate).map(c => ({ date: day(c.date), title: c.title, image: img(c.image) })),
  popups: (fs.existsSync(path.join(C, "popups.json")) ? read(path.join(C, "popups.json")).slides || [] : [])
    .filter(x => x && x.show).slice(0, 5).map(x => ({ kind: x.kind === "recruit" ? "recruit" : "custom", label: x.label || "", title: x.title || "",
      body: x.body || "", image: img(x.image), link: x.link || "", link_text: x.link_text || "" })),
  patents: list("patents").sort(byDate).map(p => ({ ko: p.title_ko || "", en: p.title_en || "", c: p.country || "KR", n: p.number || "", date: day(p.date), filed: day(p.filed),
    inv: p.inventors || "", asg: p.assignees || "", role: p.role || "", url: /^https?:\/\//.test(p.url || "") ? p.url : "" })),
  news: list("news").sort(byDate).map(n => ({ date: day(n.date), title: n.title, category: n.category || "Notice", body: n.body || "", link: n.link || "" })),
};

// OpenAlex files some papers of other people (Y. C. Kang, Yun Kang, Yong Soo Kang ...) under the professor's ORCID.
// Keep a paper when the printed name is "Yun Chan Kang", or when it is only initials and the affiliation is one of the professor's own.
// The same function is in index.html and tools/build_site.mjs; change both together.
const isProf = (w, orcid) => { const A = w.authorships.filter(a => String(a.author.orcid || "").endsWith(orcid));
  return !A.length || A.some(a => { const n = a.raw_author_name || a.author.display_name || "", f = (a.raw_affiliation_strings || []).concat((a.institutions || []).map(i => i.display_name)).join(" ");
    if (/yun[\s.\-‐–]*chang?\b|강윤찬/i.test(n)) return true;
    return /^\s*y[\s.\-‐–]*(c[\s.]*)?kang\s*$/i.test(n) && (!f.trim() || /korea univ|kon[\s-]?kuk|kaist|korea advanced institute|hiroshima|krict|research institute of chemical/i.test(f)); }); };

// Some new papers are not linked to the ORCID in OpenAlex at all. They are searched by name and kept only when
// the printed name is exactly "Yun Chan Kang", the affiliation is the professor's own, and there is a DOI.
const byName = w => !!w.doi && w.authorships.some(a => /^\s*yun[\s.\-‐–]*chan\s+kang\s*$/i.test(a.raw_author_name || "") &&
  /korea univ|고려대|kon[\s-]?kuk|건국대/i.test((a.raw_affiliation_strings || []).concat((a.institutions || []).map(i => i.display_name)).join(" ")));

// OpenAlex sometimes swaps an author for another person ("Gunhee Park" -> "G. D. Park"). When the full name printed on the paper differs, show the printed one.
const authorName = a => { const r = (a.raw_author_name || "").trim(), d = a.author.display_name || r, n = s => s.toLowerCase().normalize("NFKD").replace(/[^a-z]/g, "");
  return (n(r) === n(d) || d.replace(/[^A-Za-z]/g, "") === "YunChanKang" || !/^[A-Za-z][A-Za-z.\-‐–' ]+$/.test(r) || r.split(/\s+/).filter(x => /[a-z]{2}/.test(x)).length < 2 ? d : r).replace(/[\u2010\u2011]/g, "-"); };
// Refresh the paper snapshot from OpenAlex (keeps the old one if the request fails).
try {
  const orcid = (SITE.settings.orcid || "0000-0001-5769-5761").trim(), out = [];
  const row = w => ({ y: w.publication_year, d: w.publication_date, t: w.title, doi: w.doi,
      j: ((w.primary_location || {}).source || {}).display_name || "", a: w.authorships.map(authorName), c: w.cited_by_count });
  const oa = (f, k) => `https://api.openalex.org/works?filter=${f},type:article|review|letter&sort=publication_date:desc&per-page=200&select=doi,title,publication_year,publication_date,primary_location,authorships,cited_by_count&page=${k}`;
  for (let k = 1; k <= 10; k++) {
    const r = await fetch(oa(`author.orcid:${orcid}`, k)); if (!r.ok) throw new Error("HTTP " + r.status);
    const j = await r.json();
    for (const w of j.results) if (isProf(w, orcid)) out.push(row(w));
    if (j.results.length < 200) break;
  }
  { const r = await fetch(oa(`raw_author_name.search:"Yun Chan Kang",author.orcid:!${orcid}`, 1)); if (!r.ok) throw new Error("HTTP " + r.status);
    for (const w of (await r.json()).results) if (byName(w)) out.push(row(w)); }
  const seen = new Set(), list = out.filter(p => { const k = (p.t || "").toLowerCase().replace(/[^a-z0-9]/g, ""); if (!k || seen.has(k)) return false; seen.add(k); return true; });
  if (list.length > 100) {
    fs.writeFileSync(path.join(ROOT, "data", "papers_openalex.js"), "/* generated by tools/build_site.mjs */\nwindow.PAPERS_SNAPSHOT = " + JSON.stringify({ t: Date.now(), list }) + ";\n");
    console.log("papers snapshot:", list.length);
  }
} catch (e) { console.warn("paper snapshot not refreshed:", e.message); }

// New Elsevier papers: fetch the graphical abstract the publisher exposes as an image (ars.els-cdn.com, PII from Crossref).
// Only papers from the last two years that have no image yet; others are added in the admin page.
try {
  const snap = fs.readFileSync(path.join(ROOT, "data", "papers_openalex.js"), "utf8");
  const list = JSON.parse(snap.slice(snap.indexOf("{"), snap.lastIndexOf("}") + 1)).list;
  const mapF = path.join(ROOT, "data", "ga_doi.js"), mt = fs.existsSync(mapF) ? fs.readFileSync(mapF, "utf8") : "window.GADOI = {};";
  const M = JSON.parse(mt.slice(mt.indexOf("{"), mt.lastIndexOf("}") + 1));
  const gm = fs.readFileSync(path.join(ROOT, "data", "ga_map.js"), "utf8"), GA = JSON.parse(gm.slice(gm.indexOf("{"), gm.lastIndexOf("}") + 1));
  const tk = t => String(t || "").toLowerCase().normalize("NFKD").replace(/[^a-z]/g, "").slice(0, 60);
  const upl = new Set(ga.map(g => g.doi));
  const yr = new Date().getFullYear(); let n = 0;
  for (const p of list) {
    const doi = String(p.doi || "").toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, "");
    if (!doi.startsWith("10.1016/") || p.y < yr - 1 || M[doi] || GA[tk(p.t)] || upl.has(doi)) continue;
    if (!(p.a || []).some(a => /yun[\s-]*chan\s+kang/i.test(a))) continue;
    try {
      const meta = (await (await fetch("https://api.crossref.org/works/" + encodeURIComponent(doi))).json()).message;
      const pii = (meta["alternative-id"] || []).find(x => /^S\d{4}/.test(x)); if (!pii) continue;
      const r = await fetch(`https://ars.els-cdn.com/content/image/1-s2.0-${pii}-ga1_lrg.jpg`); if (!r.ok) continue;
      const name = doi.replace(/[^a-z0-9]+/g, "_") + ".jpg";
      fs.mkdirSync(path.join(ROOT, "assets", "ga", "doi"), { recursive: true });
      fs.writeFileSync(path.join(ROOT, "assets", "ga", "doi", name), Buffer.from(await r.arrayBuffer()));
      M[doi] = "assets/ga/doi/" + name; n++;
    } catch (e) { /* skip this one */ }
  }
  if (n) fs.writeFileSync(mapF, "// graphical abstracts fetched from publishers by DOI\nwindow.GADOI = " + JSON.stringify(M) + ";\n");
  console.log("new publisher graphical abstracts:", n);
} catch (e) { console.warn("graphical abstracts not checked:", e.message); }

// Shrink uploaded photos that are too large (only when the optional "sharp" package is installed).
try {
  const { default: sharp } = await import("sharp");
  const up = path.join(ROOT, "assets", "uploads");
  for (const f of fs.existsSync(up) ? fs.readdirSync(up) : []) {
    if (!/\.(jpe?g|png|webp)$/i.test(f)) continue;
    const p = path.join(up, f), meta = await sharp(p).metadata();
    if ((meta.width || 0) > 1800 || (meta.height || 0) > 1800 || fs.statSync(p).size > 900e3) {
      const buf = await sharp(p).rotate().resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
        .toFormat(/png$/i.test(f) ? "png" : /webp$/i.test(f) ? "webp" : "jpeg", { quality: 82 }).toBuffer();
      fs.writeFileSync(p, buf); console.log("resized", f);
    }
  }
} catch (e) { if (e.code !== "ERR_MODULE_NOT_FOUND") console.warn("photo resize skipped:", e.message); }

// Prepare blanks in the admin page (recent papers without a picture, journals without an IF), then re-read them.
try { await import("./prepare_todo.mjs"); SITE.ifs = readIfs(); SITE.ga = readGa(); }
catch (e) { console.warn("admin blanks not prepared:", e.message); }

fs.writeFileSync(path.join(ROOT, "data", "site_data.js"),
  "/* generated by tools/build_site.mjs from content/ - edit on the admin page, not here */\nwindow.SITE = " + JSON.stringify(SITE) + ";\n");
console.log("site_data.js:", Object.fromEntries(Object.entries(SITE).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.length])));
