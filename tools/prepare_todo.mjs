// Prepare the blanks in the admin page so nobody has to type titles, DOIs or journal names:
//  - Graphical Abstract: one entry per recent paper that has no picture yet (title, DOI, year, journal filled in; only the picture is left)
//  - Impact Factor: one entry per year, listing every journal of that year whose IF is still unknown (only the numbers are left)
// Never changes or removes what a person entered. Entries it made itself (auto: true) are removed once the picture turns up elsewhere.
// Runs inside tools/build_site.mjs; also on its own:  node tools/prepare_todo.mjs
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/(\w:)/, "$1")), "..");
const C = path.join(ROOT, "content");
const readJ = f => JSON.parse(fs.readFileSync(f, "utf8"));
const writeJ = (f, o) => fs.writeFileSync(f, JSON.stringify(o, null, 2) + "\n");
const files = dir => { const d = path.join(C, dir); fs.mkdirSync(d, { recursive: true });
  return fs.readdirSync(d).filter(f => f.endsWith(".json")).map(f => ({ file: path.join(d, f), data: readJ(path.join(d, f)) })); };

// load the browser data files (window.X = ...) as plain objects
const win = {}; vm.createContext({ window: win });
for (const f of ["papers_openalex.js", "papers_archive.js", "ga_map.js", "ga_doi.js"]) {
  const p = path.join(ROOT, "data", f); if (fs.existsSync(p)) vm.runInContext(fs.readFileSync(p, "utf8"), vm.createContext({ window: win }));
}
const ARCHIVE = win.ARCHIVE || [], GA = win.GA || {}, GADOI = win.GADOI || {};

// same matching rules as index.html (nk, tk, words, akOf, isKang)
const nk = s => String(s || "").toLowerCase().normalize("NFKD").replace(/[^a-z]/g, "");
const tk = s => nk(s).slice(0, 60);
const words = t => new Set(String(t || "").replace(/<[^>]+>/g, " ").toLowerCase().normalize("NFKD").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(w => w.length > 2));
const isKang = n => /yun[\s-]*chan\s+kang|kang,?\s*yun[\s-]*chan|y\.?\s*-?\s*c\.?\s+kang/i.test(n);
const doiOf = d => String(d || "").toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, "").trim();
const ARK = new Map(), IFT = new Map(), IFJ = new Map();
ARCHIVE.forEach(([c]) => { const m = c.match(/[“"](.+?)[”"]/); if (!m) return;
  const rest = c.slice(m.index + m[0].length), y = (rest.match(/\((\d{4})\)/) || [])[1];
  ARK.set(tk(m[1]), { w: words(m[1]), y: y ? +y : null });
  const f = c.match(/<\s*IF\s*:?\s*([\d.]+)\s*>/i);
  if (f) { IFT.set(tk(m[1]), f[1]); if (y) IFJ.set(nk(rest.replace(/^[,\s]+/, "").replace(/[,\s]*\d*\s*\(\d{4}\).*$/, "")) + "|" + y, f[1]); } });
function akOf(p) {
  const k = tk(p.t); if (ARK.has(k)) return k;
  const w = words(p.t); let best = "", bs = 0;
  ARK.forEach((v, key) => { if (p.y && v.y && Math.abs(p.y - v.y) > 1) return;
    let n = 0; w.forEach(x => { if (v.w.has(x)) n++; }); const d = 2 * n / (w.size + v.w.size || 1); if (d > bs) { bs = d; best = key; } });
  return bs >= 0.8 ? best : "";
}

const papers = ((win.PAPERS_SNAPSHOT || {}).list || []).filter(p => p.t && (p.a || []).some(isKang));
if (!papers.length) { console.log("prepare_todo: no paper list, skipped"); }
else {
  const newest = Math.max(...papers.map(p => p.y || 0)), from = newest - 2;      // the last three publication years
  const recent = papers.filter(p => (p.y || 0) >= from);

  // ---- Graphical Abstract blanks ----
  const gaEntries = files("graphical_abstracts");
  const hasUpload = new Set(), byDoi = new Map();
  gaEntries.forEach(e => { const d = doiOf(e.data.doi); if (d) byDoi.set(d, e); if (e.data.image) { if (d) hasUpload.add("doi:" + d); if (e.data.title) hasUpload.add(tk(e.data.title)); } });
  const hasPic = p => { const d = doiOf(p.doi); return hasUpload.has("doi:" + d) || hasUpload.has(tk(p.t)) || GADOI[d] || GA[akOf(p) || tk(p.t)]; };
  let made = 0, dropped = 0;
  for (const p of recent) {
    const d = doiOf(p.doi); if (!d) continue;
    const e = byDoi.get(d);
    if (hasPic(p)) { if (e && e.data.auto && !e.data.image) { fs.unlinkSync(e.file); dropped++; } continue; }
    if (e) continue;                                                            // a blank (or a person's entry) is already there
    const slug = `${p.y}-${tk(p.t).slice(0, 40)}`;
    writeJ(path.join(C, "graphical_abstracts", slug + ".json"),
      { title: p.t.replace(/<[^>]+>/g, ""), doi: d, year: p.y, journal: p.j || "", image: "", auto: true });
    made++;
  }

  // ---- Impact Factor blanks (one entry per year) ----
  const ifEntries = files("impact_factors");
  const known = new Map();                                                      // journal|year -> has IF from a person
  ifEntries.forEach(e => (e.data.journals || [e.data]).forEach(r => { if (r && r.journal && String(r.if || "").trim()) known.set(nk(r.journal) + "|" + (e.data.year || r.year), 1); }));
  const need = new Map();                                                       // year -> Set(journal)
  for (const p of recent) {
    if (!p.j) continue;
    if (IFT.get(akOf(p) || tk(p.t)) || IFJ.get(nk(p.j) + "|" + p.y) || known.get(nk(p.j) + "|" + p.y)) continue;
    if (!need.has(p.y)) need.set(p.y, new Map()); need.get(p.y).set(nk(p.j), p.j);
  }
  let rows = 0;
  for (const [y, js] of need) {
    const f = path.join(C, "impact_factors", `${y}.json`);
    const cur = fs.existsSync(f) ? readJ(f) : { year: y, journals: [] };
    cur.journals = cur.journals || [];
    const have = new Set(cur.journals.map(r => nk(r.journal)));
    for (const [k, name] of js) if (!have.has(k)) { cur.journals.push({ journal: name, if: "", rank: "" }); rows++; }
    cur.journals.sort((a, b) => a.journal.localeCompare(b.journal));
    writeJ(f, cur);
  }
  console.log(`prepare_todo: GA blanks +${made} (removed ${dropped} now covered), IF rows +${rows}`);
}
