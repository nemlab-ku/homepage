/* Achievement report (#/report): papers and patents of a chosen period as one Excel file.
   Uses the page's own data (mergedPapers, jcr, RAW.patents) and data/report_ref.js. The .xlsx is written here, without outside libraries. */
(() => {
const REF = window.REPORT_REF || {papers:{}, jcr:{}};
const nf = n => Number(n || 0).toLocaleString("en-US");
const x = s => String(s ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const plain = t => clean(t).replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/\s+/g, " ").trim();
const jk = s => { const k = String(s || "").toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, ""); return /^appliedcatalysisbenviron/.test(k) ? "appliedcatalysisb" : k; };
const doiKey = d => { try { d = decodeURIComponent(d || ""); } catch(e) {} return String(d || "").toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, ""); };

/* ---------- 1. rows ---------- */
let BASE = null;
async function base(){
  if (BASE) return BASE;
  await getPapers();
  // extra facts from OpenAlex: corresponding author, volume, citations per year (the report still works without them)
  const X = new Map(), cy = {}; let live = false;
  try {
    const me = await (await fetch(`https://api.openalex.org/authors/orcid:${ORCID}?select=id`)).json();
    const get = async (f, k) => { const r = await fetch(`https://api.openalex.org/works?filter=${f},type:article|review|letter&per-page=200&select=doi,title,biblio,corresponding_author_ids,counts_by_year&page=${k}`); if (!r.ok) throw new Error(r.status); return (await r.json()).results; };
    const parts = await Promise.all([1,2,3,4,5,6].map(k => get("author.orcid:" + ORCID, k)));
    parts.flat().forEach(w => X.set(w.doi ? doiKey(w.doi) : tk(w.title), { corr: (w.corresponding_author_ids || []).includes(me.id), any: (w.corresponding_author_ids || []).length > 0, vol: (w.biblio || {}).volume || "", cy: w.counts_by_year || [] }));
    live = true;
  } catch(e) { console.warn("report: extra facts not loaded", e.message); }
  const star = new Map();                                  // "*" marks on the lab's old publication board
  (window.ARCHIVE || []).forEach(([c]) => { const m = c.match(/[“"](.+?)[”"]/); if (!m) return; const a = c.slice(0, m.index);
    if (/[*∗]/.test(a)) star.set(tk(m[1]), /kang[\s+†]*[*∗]/i.test(a.replace(/[^,]*\bkang\b[^,]*/gi, s => /yun|y\.?\s*-?\s*c/i.test(s) ? s : "-"))); });
  const H = new Map(), put = (n, y, v) => { const k = jk(n); if (!H.has(k)) H.set(k, {}); const o = H.get(k); if (!o[y] || v.over) o[y] = { ...(o[y] || {}), ...v }; };
  Object.entries(REF.hist || {}).forEach(([n, o]) => Object.entries(o).forEach(([y, v]) => put(n, y, { if: v[0], pct: Math.round(1e4 * v[1] / v[2]) / 100, rank: v[1] + "/" + v[2], cat: v[3] || "", src: "공식 JCR " + y })));
  Object.entries(REF.jcr).forEach(([n, v]) => put(n, 2023, { if: v[0], pct: v[1], src: "JCR 2023 (연구실 실적 파일)" }));
  (RAW.ifs || []).forEach(r => { if (r.if || r.rank) put(r.journal, r.year, { ...(r.if ? { if: +r.if } : {}), ...(r.rank ? { pct: +r.rank, rank: "", cat: "" } : {}), src: "관리 페이지 입력", over: !!r.rank }); });
  const P = mergedPapers().map(p => {
    const keys = [tk(p.t), p.ak].filter(Boolean), r = keys.map(k => REF.papers[k]).find(Boolean), s = keys.map(k => star.get(k)).find(v => v !== undefined), o = X.get(p.doi ? doiKey(p.doi) : tk(p.t)) || {};
    let role = "미확인", rs = "근거 없음 · 직접 확인";
    if (r) { role = r[1] ? "교신" : "참여"; rs = r[3] ? "자료끼리 다름 · 확인 필요" : "실적 파일 · 옛 홈페이지"; }
    else if (s !== undefined) { role = s ? "교신" : "참여"; rs = "옛 홈페이지 * 표시"; }
    else if (o.any) { role = o.corr ? "교신" : "참여"; rs = "OpenAlex 자동 · 확인 필요"; }
    let ym, ds;
    if (r && r[0] % 100) { ym = r[0]; ds = "게재년월(실적 파일)"; }
    else if (p.d && !(r && Math.floor(r[0] / 100) !== p.y)) { ym = +p.d.slice(0, 7).replace("-", ""); ds = "OpenAlex 출판일"; }
    else { ym = (r ? Math.floor(r[0] / 100) : p.y || 0) * 100 + 1; ds = "연도만 확인 · 월 미확인"; }
    (o.cy || []).forEach(c => cy[c.year] = (cy[c.year] || 0) + c.cited_by_count);
    const j = (JFIX[p.j] || p.j || "").replace(/,?\s*\d+\s*(\(\d+\))?\s*$/, "").replace(/[,.\s]+$/, m => /\./.test(m) ? "." : "").trim();
    return { ym, t: plain(p.t), a: (p.la || p.a || []).join(", "), j, jk: jk(j), vol: (r && r[2]) || o.vol || "", role, rs, ds, c: p.c, doi: p.doi ? "https://doi.org/" + doiKey(p.doi) : "", url: p.doi || "", ifp: impact(p), sci: r ? "SCI" : "미확인" };
  }).filter(p => p.ym > 190000).sort((a, b) => b.ym - a.ym || a.t.localeCompare(b.t));
  // journals without any value: use the IF written next to the paper (rank stays unknown)
  const none = new Set(P.map(p => p.jk).filter(k => !H.has(k)));
  P.forEach(p => { if (p.ifp && none.has(p.jk)) put(p.j, Math.floor(p.ym / 100), { if: +p.ifp, pct: "", src: "논문에 적힌 IF" }); });
  // an IF typed in without a rank must not hide a ranked year of the same journal
  H.forEach(o => { const ok = v => v.pct !== "" && v.pct !== undefined; if (Object.values(o).some(ok)) Object.keys(o).forEach(y => { if (!ok(o[y])) delete o[y]; }); });
  const cs = P.map(p => p.c || 0).sort((a, b) => b - a), h = cs.filter((c, i) => c >= i + 1).length;
  return BASE = { P, H, cy, h, cites: cs.reduce((a, b) => a + b, 0), live, when: new Date() };
}
const add = (ym, m) => { const n = Math.floor(ym / 100) * 12 + ym % 100 - 1 + m; return Math.floor(n / 12) * 100 + n % 12 + 1; };
const now = () => { const d = new Date(); return d.getFullYear() * 100 + d.getMonth() + 1; };
// JCR year used for a paper: "pub" = the year it came out (first later year if there is none yet for that journal, else the newest one), "new" = the newest JCR
function pick(b, basis){ b.basis = basis; b.P.forEach(p => { const o = b.H.get(p.jk), ys = o ? Object.keys(o).map(Number).sort((x, y) => x - y) : [], y = Math.floor(p.ym / 100);
  p.jy = !ys.length ? "" : basis === "new" ? ys[ys.length - 1] : ys.find(v => v >= y) ?? ys[ys.length - 1]; p.q = p.jy ? o[p.jy] : { if: "", pct: "" }; p.off = basis === "pub" && p.jy !== "" && p.jy !== y; }); }
const pct = (b, p) => { const v = p.q.pct; return v === "" || v === undefined ? null : v; };
const band = v => v === null ? "미확인" : v <= 5 ? "상위 5%" : v <= 10 ? "상위 10%" : v <= 20 ? "상위 20%" : v <= 30 ? "상위 30%" : v <= 50 ? "상위 50%" : "50% 초과";
function stat(b, L){ const C = L.filter(p => p.role === "교신"), v = C.map(p => pct(b, p));
  return { n: L.length, c: C.length, t10: v.filter(z => z !== null && z <= 10).length, t5: v.filter(z => z !== null && z <= 5).length, u: v.filter(z => z === null).length, r: L.filter(p => /확인/.test(p.role + p.rs)).length }; }
const inside = (L, a, z) => L.filter(p => p.ym >= a && p.ym <= z);
const f7 = n => `${Math.floor(n / 100)}-${String(n % 100).padStart(2, "0")}`;
const roleP = p => p.role === "대표발명자" ? "대표발명자" : p.role ? "공동발명자" : "미확인";
const order = p => { const a = p.inv.split(/,\s*/), i = a.findIndex(n => /강윤찬|yun-?\s?chan\s+kang/i.test(n)); return i < 0 ? "" : `${i + 1} / ${a.length}`; };

/* ---------- 2. page ---------- */
window.openReport = async el => {
  const b = await base(); if (!el || !el.isConnected) return;
  const end = now(), first = b.P[b.P.length - 1].ym, last = Math.max(end, b.P[0].ym);
  const S = { from: add(end, -59), to: last, all: true, pre: "5", basis: "pub" }; pick(b, S.basis);
  el.innerHTML = `<style>
    #rep .rbox{border:1px solid var(--line);border-radius:18px;padding:26px 28px;margin-bottom:26px;background:#fff}
    #rep h3{font-size:1.1rem;font-weight:800;margin:0 0 14px;color:var(--ink)}
    #rep .rrow{display:flex;flex-wrap:wrap;gap:12px;align-items:center}
    #rep input[type=month]{border:1px solid var(--line);border-radius:10px;padding:10px 12px;font:600 .95rem inherit}
    #rep label{display:inline-flex;gap:8px;align-items:center;font-size:.94rem}
    #rep .seg{margin:0 0 16px}
    #rep .tw{overflow-x:auto}
    #rep table{width:100%;border-collapse:collapse;font-size:.94rem;min-width:620px}
    #rep th,#rep td{padding:12px 10px;border-bottom:1px solid var(--line);text-align:center}
    #rep th{font-weight:700;color:var(--ink);border-bottom:2px solid var(--ink)}
    #rep td:first-child,#rep th:first-child{text-align:left;font-weight:700}
    #rep .go{border:0;border-radius:999px;background:var(--c1);color:#fff;font:800 1.02rem inherit;padding:16px 34px;cursor:pointer}
    #rep .go:disabled{opacity:.5;cursor:default}
    #rep .nt{font-size:.88rem;color:var(--body);line-height:1.7;margin:14px 0 0}
  </style>
  <div class="rbox"><h3>1. 기간 고르기</h3>
    <div class="seg" id="rpre">${[["3","최근 3년"],["5","최근 5년"],["10","최근 10년"],["0","전체"]].map(([k, t]) => `<button data-k="${k}">${t}</button>`).join("")}</div>
    <div class="rrow"><input type="month" id="rfrom" aria-label="시작 월"> <span>부터</span> <input type="month" id="rto" aria-label="끝 월"> <span>까지</span></div>
    <p class="nt" style="margin-bottom:8px"><b>JCR 기준</b></p><div class="seg" id="rbas" style="margin:0"><button data-k="pub">논문이 나온 해의 JCR</button><button data-k="new">최신 JCR로 통일</button></div>
    <p class="nt"><label><input type="checkbox" id="rall" checked> 특허는 기간과 관계없이 모두 넣기</label></p></div>
  <div class="rbox"><h3>2. 미리 보기</h3><div class="tw" id="rtab"></div><p class="nt" id="rnote"></p></div>
  <div class="rbox"><h3>3. 내려받기</h3><button class="go" id="rgo">Excel 파일 받기</button>
    <p class="nt">요약 · 논문 목록 · 특허 목록 · 연도별 · 저널별 · 저널 IF·JCR · 안내, 7개 시트입니다. 노란 칸은 확인이 필요한 값입니다. Excel에서 역할이나 IF·JCR을 고치면 요약 숫자도 함께 바뀝니다.</p></div>`;
  const q = s => el.querySelector(s);
  const draw = () => {
    q("#rfrom").value = f7(S.from); q("#rto").value = f7(S.to);
    q("#rpre").querySelectorAll("button").forEach(z => z.classList.toggle("on", z.dataset.k === S.pre));
    if (b.basis !== S.basis) pick(b, S.basis);
    q("#rbas").querySelectorAll("button").forEach(z => z.classList.toggle("on", z.dataset.k === S.basis));
    const L = inside(b.P, S.from, S.to), bad = !L.length, off = L.filter(p => p.off).length;
    q("#rtab").innerHTML = bad ? "이 기간에 해당하는 논문이 없습니다." : `<table><tr><th>기간</th><th>총 논문</th><th>교신저자</th><th>교신 상위 10%</th><th>교신 상위 5%</th></tr>${spans(S).map(([t, a, z]) => { const s = stat(b, inside(L, a, z)), r = n => s.c ? ` (${Math.round(100 * n / s.c)}%)` : "";
      return `<tr><td>${t}<br><small style="font-weight:500;color:var(--muted)">${f7(a)} ~ ${f7(z)}</small></td><td>${nf(s.n)}</td><td>${nf(s.c)}</td><td>${s.t10}${r(s.t10)}</td><td>${s.t5}${r(s.t5)}</td></tr>`; }).join("")}</table>`;
    const s = stat(b, L), pt = pats(S);
    q("#rnote").innerHTML = `특허 ${pt.length}건 · 총 피인용 ${nf(b.cites)}회 · H-index ${b.h} (OpenAlex 기준, Google Scholar보다 작게 나옵니다)<br>확인이 필요한 것: 역할 ${s.r}편, 교신 논문 중 JCR 순위를 모르는 것 ${s.u}편. JCR 순위를 모르는 논문은 상위 10%·5% 편수에 들어가지 않습니다.${off ? `<br>논문이 나온 해의 JCR이 아직 없거나 자료가 없어 가장 가까운 해의 값을 쓴 논문: ${off}편 (Excel에 노란 칸으로 표시)` : ""}${b.live ? "" : "<br>OpenAlex에 연결하지 못해 교신 여부와 피인용 일부가 빠져 있습니다. 잠시 뒤 새로고침해 주세요."}`;
    q("#rgo").disabled = bad;
  };
  const spans = S => [["선택 기간", S.from, S.to], ...[[5, "최근 5년"], [3, "최근 3년"]].map(([n, t]) => [t, add(Math.min(S.to, end), 1 - 12 * n), S.to]).filter(v => v[1] > S.from)];
  const pats = S => RAW.patents.filter(p => S.all || (+p.date.slice(0, 7).replace("-", "") >= S.from && +p.date.slice(0, 7).replace("-", "") <= S.to));
  q("#rpre").addEventListener("click", e => { const z = e.target.closest("button"); if (!z) return; S.pre = z.dataset.k; S.to = last; S.from = +S.pre ? add(end, 1 - 12 * S.pre) : first; draw(); });
  const own = () => { const a = +q("#rfrom").value.replace("-", ""), z = +q("#rto").value.replace("-", ""); if (a > 190000 && z > 190000) { S.pre = ""; S.from = Math.min(a, z); S.to = Math.max(a, z); draw(); } };
  q("#rfrom").addEventListener("change", own); q("#rto").addEventListener("change", own);
  q("#rbas").addEventListener("click", e => { const z = e.target.closest("button"); if (z) { S.basis = z.dataset.k; draw(); } });
  q("#rall").addEventListener("change", e => { S.all = e.target.checked; draw(); });
  q("#rgo").addEventListener("click", () => {
    const blob = new Blob([book(b, S, spans(S), pats(S))], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = `강윤찬_연구실적_${f7(S.from)}_${f7(S.to)}_${S.basis === "pub" ? "게재연도JCR" : "최신JCR"}.xlsx`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast("Excel 파일을 만들었습니다. 다운로드 폴더를 확인해 주세요.");
  });
  window.REPORT_TEST = (o = {}) => { Object.assign(S, o); draw(); return book(b, S, spans(S), pats(S)); };
  draw();
};

/* ---------- 3. workbook ---------- */
function book(b, S, spans, pats){
  const L = inside(b.P, S.from, S.to), N = L.length;
  const INK = "FF1F2937", RED = "FF8B0029", LINE = "FFD9DDE3", HEAD = "FF8B0029", SOFT = "FFF7F1F3", YEL = "FFFFF4C2";
  const W = xlsx();
  const T = { title: { b: 1, sz: 16, color: RED }, sub: { color: "FF6B7280" }, h: { b: 1, color: "FFFFFFFF", fill: HEAD, al: "center", wrap: 1, bd: LINE }, h2: { b: 1, sz: 12, color: INK },
    c: { bd: LINE, al: "center" }, l: { bd: LINE, wrap: 1 }, n: { bd: LINE, al: "center", nf: "#,##0" }, p: { bd: LINE, al: "center", nf: "0%" }, ym: { bd: LINE, al: "center", nf: '0000"-"00' }, d1: { bd: LINE, al: "center", nf: "0.0" },
    k: { bd: LINE, b: 1, fill: SOFT }, link: { bd: LINE, color: "FF1D4ED8", u: 1 }, yel: { bd: LINE, al: "center", fill: YEL }, big: { bd: LINE, al: "center", b: 1, sz: 12, nf: "#,##0" } };
  const c = (v, s, o) => ({ v, s: T[s] || s, ...o }), fx = (f, v, s) => ({ f, v, s: T[s] || s });
  const h = a => a.map(t => c(t, "h"));
  // --- papers
  const R0 = 5, R1 = R0 + N + 199;                              // spare rows so that papers added by hand are counted too
  const rg = k => `'논문 목록'!$${k}$${R0}:$${k}$${R1}`;
  const BN = S.basis === "pub" ? "논문이 나온 해의 JCR 기준" : "최신 JCR로 통일한 기준";
  const JL = [...new Map(L.map(p => [p.jk, p])).values()].map(p => { const o = b.H.get(p.jk) || {}, y = Math.max(0, ...Object.keys(o).map(Number)); return { k: p.jk, j: p.j, y: y || "", if: "", pct: "", ...(o[y] || {}) }; }).sort((a, z) => (z.if || 0) - (a.if || 0) || a.j.localeCompare(z.j));
  const jname = new Map(JL.map(r => [r.k, r.j]));
  const used = new Set(L.map(p => p.jk + "|" + p.jy)), y0 = Math.floor(S.from / 100);
  const IL = JL.flatMap(r => Object.entries(b.H.get(r.k) || {}).filter(([y]) => +y >= y0 || used.has(r.k + "|" + y)).sort((a, z) => z[0] - a[0]).map(([y, v]) => ({ j: r.j, y: +y, ...v }))), I1 = 5 + IL.length + 79;
  const jr = k => `'저널 IF·JCR'!$${k}$5:$${k}$${I1}`, get = (k, a, y) => { const f = `INDEX(${jr(k)},MATCH(${a}&"|"&${y},${jr("H")},0))`; return `IFERROR(IF(${f}="","",${f}),"")`; };
  const rowsP = [[c("논문 목록", "title")], [c(`${f7(S.from)} ~ ${f7(S.to)} · ${BN} · IF와 JCR은 K열(JCR 연도)에 맞춰 ‘저널 IF·JCR’ 시트에서 가져옵니다`, "sub")], [],
    h(["번호", "게재년월", "논문 제목", "저자", "학술지", "권", "역할", "IF", "JCR 상위 %", "구간", "JCR 연도", "피인용", "DOI", "게재 당시 IF", "등재", "역할 근거", "날짜 근거"]),
    ...L.map((p, i) => { const r = R0 + i, v = pct(b, p), look = k => get(k, "E" + r, "K" + r);
      return [c(i + 1, "c"), c(p.ym, "ym"), c(p.t, "l"), c(p.a, "l"), c(jname.get(p.jk), "l"), c(p.vol, "c"), c(p.role, /확인/.test(p.role + p.rs) ? "yel" : "c"), fx(look("C"), p.q.if ?? "", "d1"), fx(look("D"), v ?? "", "d1"),
        fx(`IF(I${r}="","미확인",IF(I${r}<=5,"상위 5%",IF(I${r}<=10,"상위 10%",IF(I${r}<=20,"상위 20%",IF(I${r}<=30,"상위 30%",IF(I${r}<=50,"상위 50%","50% 초과"))))))`, band(v), "c"), c(p.jy, p.off || p.jy === "" ? "yel" : "c"),
        c(p.c ?? "", "n"), p.url ? c(p.doi, "link", { link: p.url }) : c("", "l"), c(p.ifp ? +p.ifp : "", "d1"), c(p.sci, "c"), c(p.rs, "c"), c(p.ds, "c")]; })];
  // --- patents
  const Q0 = 5, Q1 = Q0 + pats.length + 49;
  const rowsT = [[c("특허 목록", "title")], [c(`등록 특허 · ${S.all ? "전체 기간" : f7(S.from) + " ~ " + f7(S.to)} · 역할이 노란 칸이면 실적 파일에 없던 특허라 확인이 필요합니다`, "sub")], [],
    h(["번호", "발명의 명칭 (국문)", "발명의 명칭 (영문)", "등록번호", "국가", "등록일", "출원일", "발명자", "권리자", "역할", "발명자 순서", "원문"]),
    ...pats.map((p, i) => [c(i + 1, "c"), c(p.ko, "l"), c(p.en, "l"), c(p.n, "c"), c({ KR: "한국", US: "미국", EP: "유럽", CN: "중국", JP: "일본", PCT: "PCT" }[p.c] || p.c, "c"), c(p.date, "c"), c(p.filed, "c"), c(p.inv, "l"), c(p.asg, "l"), c(roleP(p), p.role ? "c" : "yel"), c(order(p), "c"), p.url ? c("열기", { ...T.link, al: "center" }, { link: p.url }) : c("", "c")])];
  // --- by year
  const ys = []; for (let y = Math.floor(S.to / 100); y >= Math.floor(S.from / 100); y--) ys.unshift(y);
  const upto = y => b.P.filter(p => Math.floor(p.ym / 100) <= y).length, Y0 = 5, YE = Y0 + ys.length - 1;
  const rowsY = [[c("연도별 실적", "title")], [c("누적 편수는 고른 기간과 관계없이 전체 논문 기준 · 피인용은 OpenAlex 기준이며 기록이 없는 해는 빈칸입니다", "sub")], [],
    h(["연도", "논문 편수", "교신저자 편수", "교신 상위 10% 편수", "누적 논문 편수 (전체)", "그 해 피인용 횟수", "등록 특허 (목록 기준)"]),
    ...ys.map((y, i) => { const r = Y0 + i, l = L.filter(p => Math.floor(p.ym / 100) === y), s = stat(b, l), B = `${rg("B")},">="&A${r}*100,${rg("B")},"<="&A${r}*100+12`;
      return [c(y, "c"), fx(`COUNTIFS(${B})`, s.n, "n"), fx(`COUNTIFS(${B},${rg("G")},"교신")`, s.c, "n"), fx(`COUNTIFS(${B},${rg("G")},"교신",${rg("I")},"<=10")`, s.t10, "n"), c(upto(y), "n"), c(b.cy[y] ?? "", "n"),
        fx(`SUMPRODUCT(--(LEFT('특허 목록'!$F$${Q0}:$F$${Q1},4)=A${r}&""))`, pats.filter(p => +p.date.slice(0, 4) === y).length, "n")]; }),
    [c("합계", "k"), ...["B", "C", "D"].map((k, i) => fx(`SUM(${k}${Y0}:${k}${YE})`, [N, stat(b, L).c, stat(b, L).t10][i], "big")), c("", "k"), fx(`SUM(F${Y0}:F${YE})`, ys.reduce((a, y) => a + (b.cy[y] || 0), 0), "big"), fx(`SUM(G${Y0}:G${YE})`, pats.filter(p => ys.includes(+p.date.slice(0, 4))).length, "big")]];
  // --- by journal
  const cnt = (k, only, f) => L.filter(p => p.jk === k && (!only || p.role === "교신") && (!f || f(p))).length;
  const rowsJ = [[c("저널별 실적", "title")], [c(`최신 IF가 높은 순서 · 상위 10% 편수는 ${BN}`, "sub")], [], h(["학술지", "최신 IF", "최신 JCR 상위 %", "JCR 연도", "총 논문", "교신저자", "교신 상위 10%"]),
    ...JL.map((r, i) => { const n = 5 + i, B = `${rg("E")},A${n}`; return [c(r.j, "l"), fx(get("C", "A" + n, "D" + n), r.if, "d1"), fx(get("D", "A" + n, "D" + n), r.pct ?? "", "d1"), c(r.y, "c"), fx(`COUNTIFS(${B})`, cnt(r.k), "n"), fx(`COUNTIFS(${B},${rg("G")},"교신")`, cnt(r.k, 1), "n"), fx(`COUNTIFS(${B},${rg("G")},"교신",${rg("I")},"<=10")`, cnt(r.k, 1, p => pct(b, p) !== null && pct(b, p) <= 10), "n")]; })];
  const rowsI = [[c("저널 IF·JCR", "title")], [c("여기 숫자를 고치면 모든 시트가 함께 바뀝니다. 새 JCR은 맨 아래 빈 줄에 학술지·연도·IF·순위를 적고, 논문 목록의 JCR 연도를 바꾸면 됩니다. 노란 칸은 값이 없습니다.", "sub")], [], h(["학술지", "JCR 연도", "IF", "JCR 상위 %", "순위", "가장 높은 분야", "출처", "찾기용 (자동)"]),
    ...Array.from({ length: I1 - 4 }, (_, i) => { const r = IL[i] || { j: "", y: "", if: "", pct: "", src: "" }, n = 5 + i, o = !!IL[i], em = v => v === "" || v === undefined || v === null;
      return [c(r.j, "l"), c(r.y, "c"), c(r.if, o && em(r.if) ? "yel" : "d1"), c(r.pct ?? "", o && em(r.pct) ? "yel" : "d1"), c(r.rank || "", "c"), c(r.cat || "", "l"), c(r.src, "c"), fx(`IF(A${n}="","",A${n}&"|"&B${n})`, o ? r.j + "|" + r.y : "", "sub")]; })];
  // --- summary
  const hi = r => L.filter(p => p.jk === r.k && p.role === "교신" && p.q.if >= 10), top = JL.map(r => ({ r, a: hi(r) })).filter(t => t.a.length).map(t => ({ ...t, m: t.a.reduce((s, p) => s + p.q.if, 0) / t.a.length })).sort((a, z) => z.m - a.m).slice(0, 15), s0 = stat(b, L), kr = pats.filter(p => p.c === "KR").length;
  const rowsS = [[c("강윤찬 교수 연구실적 요약", "title")], [c(`고려대학교 신소재공학부 · Nano Energy Materials Lab · 만든 날 ${b.when.toLocaleDateString("ko-KR")}`, "sub")], [],
    [c(`1. 논문 실적 (${BN})`, "h2")], h(["기간", "시작", "끝", "총 논문", "교신저자 편수", "교신 상위 10% 편수", "비율", "교신 상위 5% 편수", "비율", "교신 중 JCR 미확인"]),
    ...spans.map(([t, a, z], i) => { const r = 6 + i, s = stat(b, inside(L, a, z)), B = `${rg("B")},">="&B${r},${rg("B")},"<="&C${r}`, C = `${B},${rg("G")},"교신"`;
      return [c(t, "k"), c(a, "ym"), c(z, "ym"), fx(`COUNTIFS(${B})`, s.n, "big"), fx(`COUNTIFS(${C})`, s.c, "big"), fx(`COUNTIFS(${C},${rg("I")},"<=10")`, s.t10, "big"), fx(`IF(E${r}=0,"",F${r}/E${r})`, s.c ? s.t10 / s.c : "", "p"), fx(`COUNTIFS(${C},${rg("I")},"<=5")`, s.t5, "big"), fx(`IF(E${r}=0,"",H${r}/E${r})`, s.c ? s.t5 / s.c : "", "p"), fx(`COUNTIFS(${C},${rg("J")},"미확인")`, s.u, s.u ? "yel" : "n")]; }), []];
  const r2 = rowsS.length + 1;
  rowsS.push([c("2. 전체 지표", "h2")], h(["전체 논문", "총 피인용", "H-index", "등록 특허", "국내", "해외"]), [c(b.P.length, "big"), c(b.cites, "big"), c(b.h, "big"), fx(`COUNTA('특허 목록'!$D$${Q0}:$D$${Q1})`, pats.length, "big"), fx(`COUNTIFS('특허 목록'!$E$${Q0}:$E$${Q1},"한국")`, kr, "big"), fx(`D${r2 + 2}-E${r2 + 2}`, pats.length - kr, "big")],
    [c("전체 논문·피인용·H-index는 고른 기간과 관계없는 전체 값이며 OpenAlex 기준입니다. Google Scholar 값과 다릅니다.", "sub")], [], [c("3. IF 10 이상으로 실린 교신저자 논문", "h2")], h(["학술지", "평균 IF", "편수"]));
  const r3 = rowsS.length + 1;
  top.forEach(({ r, a, m }) => { const n = 5 + JL.indexOf(r), w = rowsS.length + 1, B = `${rg("E")},A${w},${rg("G")},"교신",${rg("H")},">=10"`; rowsS.push([fx(`'저널별'!A${n}`, r.j, "l"), fx(`IFERROR(AVERAGEIFS(${rg("H")},${B}),"")`, m, "d1"), fx(`COUNTIFS(${B})`, a.length, "n")]); });
  if (!top.length) rowsS.push([c("해당 없음", "l"), c("", "c"), c("", "c")]);
  // --- notes
  const note = [["자료 출처", ""], ["논문", "OpenAlex(교수님 ORCID와 이름), 연구실 옛 홈페이지 논문 게시판, 연구업적_SCI 논문 파일(2024년)"], ["역할(교신/참여)", "2024년 실적 파일 두 개(SCI 논문 목록, 2018~2024 최종)와 옛 홈페이지 저자의 * 표시를 비교해 많은 쪽을 따랐습니다. 자료가 서로 다르거나 OpenAlex 자동 판정만 있는 논문은 노란 칸으로 표시했습니다."],
    ["게재년월", "2024년 실적 파일에 있는 논문은 그 값, 나머지는 OpenAlex 출판일입니다. 온라인 게재일이라 호가 나온 달과 다를 수 있습니다."], ["IF · JCR", (S.basis === "pub" ? "논문마다 나온 해의 JCR을 썼습니다(2022년 논문은 JCR 2022). 그 해 JCR이 아직 없거나 자료가 없으면 가장 가까운 해의 값을 쓰고 JCR 연도를 노란 칸으로 표시했습니다. " : "저널마다 가장 최근 JCR 하나로 통일했습니다. ") + "상위 %는 순위 ÷ 분야 저널 수이고, 여러 분야 중 가장 높은 것입니다. 공식 JCR 사이트에서 읽은 값을 먼저 쓰고, 없으면 2024년 실적 파일의 JCR 2023 값, 관리 페이지 값, 논문에 적힌 IF를 썼습니다. 저널이 JCR에 처음 실린 해의 순위 중 최하위권인 9건은 뺐습니다."], ["게재 당시 IF", "옛 홈페이지에 적힌 값 또는 관리 페이지에 입력한 값입니다."],
    ["등재", "2024년 SCI 논문 실적 파일에 있으면 SCI, 없으면 미확인입니다."], ["특허", "연구업적_특허 파일과 Google Patents 공개 자료를 대조했습니다. 역할은 특허 파일의 표기를 따랐습니다."], ["피인용 · H-index", "OpenAlex 기준입니다. 제출처가 Google Scholar나 Web of Science 값을 요구하면 직접 확인해 바꿔 주세요."],
    ["제출 전 확인", `역할 확인 ${s0.r}편 · 교신 논문 중 JCR 미확인 ${s0.u}편 · 특허 역할 미확인 ${pats.filter(p => !p.role).length}건`]];
  const rowsN = [[c("안내", "title")], [], ...note.map(([k, v]) => [c(k, "k"), c(v, "l")])];
  W.sheet("요약", rowsS, { w: [30, 12, 12, 12, 14, 18, 10, 18, 10, 18], charts: [
    { at: [4, r3 - 2, 10, r3 + 14], title: "연도별 및 누적 논문 편수", cat: `'연도별'!$A$${Y0}:$A$${YE}`, bar: ["논문 편수", `'연도별'!$B$${Y0}:$B$${YE}`], line: ["누적 편수", `'연도별'!$E$${Y0}:$E$${YE}`] },
    { at: [4, r3 + 15, 10, r3 + 31], title: "연도별 피인용 횟수", cat: `'연도별'!$A$${Y0}:$A$${YE}`, bar: ["피인용 횟수", `'연도별'!$F$${Y0}:$F$${YE}`] }], fit: 1, one: 1 });
  W.sheet("논문 목록", rowsP, { w: [6, 10, 60, 44, 28, 8, 8, 7, 10, 11, 9, 8, 34, 10, 9, 24, 24], freeze: 4, filter: `A4:Q${R0 + N - 1}`, dv: [`G${R0}:G${R1}`, "교신,참여,미확인"], fit: 1 });
  W.sheet("특허 목록", rowsT, { w: [6, 48, 48, 20, 8, 12, 12, 30, 28, 12, 11, 8], freeze: 4, filter: `A4:L${Q0 + pats.length - 1}`, dv: [`J${Q0}:J${Q1}`, "대표발명자,공동발명자,미확인"], fit: 1 });
  W.sheet("연도별", rowsY, { w: [10, 12, 14, 18, 20, 18, 20], freeze: 4 });
  W.sheet("저널별", rowsJ, { w: [54, 10, 14, 10, 10, 10, 14], freeze: 4, filter: `A4:G${4 + JL.length}` });
  W.sheet("저널 IF·JCR", rowsI, { w: [50, 10, 9, 12, 10, 46, 28, 30], freeze: 4, filter: `A4:H${4 + IL.length}` });
  W.sheet("안내", rowsN, { w: [22, 110] });
  return W.done();
}

/* ---------- 4. minimal .xlsx writer: styles, formulas with stored results, links, filters, drop-downs, charts ---------- */
function xlsx(){
  const S = [], fonts = [], fills = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'], bds = ["<border><left/><right/><top/><bottom/><diagonal/></border>"], nfs = [], xfs = [], seen = new Map();
  const idx = (a, v) => { let i = a.indexOf(v); if (i < 0) i = a.push(v) - 1; return i; };
  const st = o => { const k = JSON.stringify(o || {}); if (seen.has(k)) return seen.get(k); o = o || {};
    const f = idx(fonts, `<font>${o.b ? "<b/>" : ""}${o.u ? "<u/>" : ""}<sz val="${o.sz || 10}"/><color rgb="${o.color || "FF1F2937"}"/><name val="맑은 고딕"/><family val="2"/></font>`);
    const l = o.fill ? idx(fills, `<fill><patternFill patternType="solid"><fgColor rgb="${o.fill}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
    const e = o.bd ? idx(bds, `<border>${["left", "right", "top", "bottom"].map(s => `<${s} style="thin"><color rgb="${o.bd}"/></${s}>`).join("")}<diagonal/></border>`) : 0;
    const n = o.nf ? 164 + idx(nfs, o.nf) : 0;
    const i = xfs.push(`<xf numFmtId="${n}" fontId="${f}" fillId="${l}" borderId="${e}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center"${o.al ? ` horizontal="${o.al}"` : ""}${o.wrap ? ' wrapText="1"' : ""}/></xf>`) - 1; seen.set(k, i); return i; };
  st();
  const col = i => { let s = ""; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
  const cell = (z, r, i) => { const a = `r="${col(i)}${r}" s="${st(z.s)}"`, num = typeof z.v === "number" && isFinite(z.v);
    if (z.f) return num ? `<c ${a}><f>${x(z.f)}</f><v>${z.v}</v></c>` : `<c ${a} t="str"><f>${x(z.f)}</f><v>${x(z.v)}</v></c>`;
    if (z.v === "" || z.v === null || z.v === undefined) return `<c ${a}/>`;
    return num ? `<c ${a}><v>${z.v}</v></c>` : `<c ${a} t="inlineStr"><is><t xml:space="preserve">${x(z.v)}</t></is></c>`; };
  const NS = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"', X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', RT = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/";
  const val = (S, ref) => { const [, n, a, b, e] = ref.match(/^'(.+)'!\$([A-Z])\$(\d+):\$[A-Z]\$(\d+)$/), sh = S.find(s => s.name === n), k = a.charCodeAt(0) - 65; return sh.rows.slice(b - 1, e).map(r => (r[k] || {}).v); };
  const chart = (h, S) => { const D = (tag, ref) => { const v = val(S, ref); return `<c:${tag}><c:numRef><c:f>${x(ref)}</c:f><c:numCache><c:formatCode>General</c:formatCode><c:ptCount val="${v.length}"/>${v.map((q, i) => typeof q === "number" ? `<c:pt idx="${i}"><c:v>${q}</c:v></c:pt>` : "").join("")}</c:numCache></c:numRef></c:${tag}>`; };
    const nm = n => `<c:tx><c:strRef><c:f></c:f><c:strCache><c:ptCount val="1"/><c:pt idx="0"><c:v>${n}</c:v></c:pt></c:strCache></c:strRef></c:tx>`.replace(/<c:strRef>.*<\/c:strRef>/, `<c:v>${n}</c:v>`);
    const fill = c => `<a:solidFill><a:srgbClr val="${c}"/></a:solidFill>`, ln = '<c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="D9DDE3"/></a:solidFill></a:ln></c:spPr>';
    const ax = (id, cr, pos, del, extra) => `<c:valAx><c:axId val="${id}"/><c:scaling><c:orientation val="minMax"/><c:min val="0"/></c:scaling><c:delete val="${del}"/><c:axPos val="${pos}"/>${pos === "l" ? `<c:majorGridlines>${ln}</c:majorGridlines>` : ""}<c:numFmt formatCode="#,##0" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="${cr}"/><c:crosses val="${extra || "autoZero"}"/></c:valAx>`;
    const cx = (id, cr, del) => `<c:catAx><c:axId val="${id}"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="${del}"/><c:axPos val="b"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="${cr}"/><c:crosses val="autoZero"/></c:catAx>`;
    return `${X}<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${RT.slice(0, -1)}"><c:roundedCorners val="0"/><c:chart><c:title><c:tx><c:rich><a:bodyPr/><a:p><a:pPr><a:defRPr sz="1200" b="1"/></a:pPr><a:r><a:rPr lang="ko-KR" sz="1200" b="1"/><a:t>${h.title}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>
<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/><c:ser><c:idx val="0"/><c:order val="0"/>${nm(h.bar[0])}<c:spPr>${fill("8B0029")}</c:spPr><c:invertIfNegative val="0"/>${D("cat", h.cat)}${D("val", h.bar[1])}</c:ser><c:gapWidth val="60"/><c:axId val="101"/><c:axId val="102"/></c:barChart>
${h.line ? `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/><c:ser><c:idx val="1"/><c:order val="1"/>${nm(h.line[0])}<c:spPr><a:ln w="28575">${fill("6B7280")}</a:ln></c:spPr><c:marker><c:symbol val="circle"/><c:size val="5"/><c:spPr>${fill("6B7280")}</c:spPr></c:marker>${D("cat", h.cat)}${D("val", h.line[1])}<c:smooth val="0"/></c:ser><c:marker val="1"/><c:axId val="103"/><c:axId val="104"/></c:lineChart>` : ""}
${cx(101, 102, 0)}${ax(102, 101, "l", 0)}${h.line ? cx(103, 104, 1) + ax(104, 103, "r", 0, "max") : ""}</c:plotArea>${h.line ? '<c:legend><c:legendPos val="b"/><c:overlay val="0"/></c:legend>' : ""}<c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>`; };
  return {
    sheet(name, rows, o = {}){ S.push({ name, rows, o }); },
    done(){
      const F = [], put = (n, s) => F.push([n, new TextEncoder().encode(s)]), types = []; let nc = 0;
      S.forEach((s, i) => { const { rows, o } = s, rel = [], links = [];
        const body = rows.map((r, a) => { if (!r.length) return ""; r.forEach((z, k) => { if (z.link) { rel.push(`<Relationship Id="rId${rel.length + 1}" Type="${RT}hyperlink" Target="${x(z.link)}" TargetMode="External"/>`); links.push(`<hyperlink ref="${col(k)}${a + 1}" r:id="rId${rel.length}"/>`); } });
          return `<row r="${a + 1}"${a === 0 ? ' ht="30" customHeight="1"' : ""}>${r.map((z, k) => cell(z, a + 1, k)).join("")}</row>`; }).join("");
        let dr = "";
        if (o.charts) { const dn = i + 1; rel.push(`<Relationship Id="rId${rel.length + 1}" Type="${RT}drawing" Target="../drawings/drawing${dn}.xml"/>`); dr = `<drawing r:id="rId${rel.length}"/>`; types.push([`/xl/drawings/drawing${dn}.xml`, "application/vnd.openxmlformats-officedocument.drawing+xml"]);
          const cr = o.charts.map((h, k) => { nc++; put(`xl/charts/chart${nc}.xml`, chart(h, S)); types.push([`/xl/charts/chart${nc}.xml`, "application/vnd.openxmlformats-officedocument.drawingml.chart+xml"]); return `<Relationship Id="rId${k + 1}" Type="${RT}chart" Target="../charts/chart${nc}.xml"/>`; });
          const P = (t, c, r) => `<xdr:${t}><xdr:col>${c}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${r}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:${t}>`;
          put(`xl/drawings/drawing${dn}.xml`, `${X}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">${o.charts.map((h, k) => `<xdr:twoCellAnchor>${P("from", h.at[0], h.at[1])}${P("to", h.at[2], h.at[3])}<xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${k + 2}" name="chart${k + 1}" descr="${h.title}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="${RT.slice(0, -1)}" r:id="rId${k + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:twoCellAnchor>`).join("")}</xdr:wsDr>`);
          put(`xl/drawings/_rels/drawing${dn}.xml.rels`, `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${cr.join("")}</Relationships>`); }
        put(`xl/worksheets/sheet${i + 1}.xml`, `${X}<worksheet ${NS}>${o.fit ? '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' : ""}<sheetViews><sheetView showGridLines="0" workbookViewId="0"${i ? "" : ' tabSelected="1"'}>${o.freeze ? `<pane ySplit="${o.freeze}" topLeftCell="A${o.freeze + 1}" activePane="bottomLeft" state="frozen"/>` : ""}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="17"/><cols>${o.w.map((w, k) => `<col min="${k + 1}" max="${k + 1}" width="${w}" customWidth="1"/>`).join("")}</cols><sheetData>${body}</sheetData>${o.filter ? `<autoFilter ref="${o.filter}"/>` : ""}${o.dv ? `<dataValidations count="1"><dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="${o.dv[0]}"><formula1>"${o.dv[1]}"</formula1></dataValidation></dataValidations>` : ""}${links.length ? `<hyperlinks>${links.join("")}</hyperlinks>` : ""}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape"${o.fit ? ` fitToWidth="1" fitToHeight="${o.one ? 1 : 0}"` : ""}/>${dr}</worksheet>`);
        types.push([`/xl/worksheets/sheet${i + 1}.xml`, "application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"]);
        if (rel.length) put(`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rel.join("")}</Relationships>`); });
      const li = (t, a) => `<${t} count="${a.length}">${a.join("")}</${t}>`;
      put("xl/styles.xml", `${X}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${nfs.length ? li("numFmts", nfs.map((n, i) => `<numFmt numFmtId="${164 + i}" formatCode="${x(n)}"/>`)) : ""}${li("fonts", fonts)}${li("fills", fills)}${li("borders", bds)}<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>${li("cellXfs", xfs)}<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
      put("xl/workbook.xml", `${X}<workbook ${NS}><sheets>${S.map((s, i) => `<sheet name="${x(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets><definedNames>${S.map((s, i) => s.o.filter ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${x(s.name)}'!${s.o.filter.replace(/([A-Z]+)(\d+)/g, "$$$1$$$2")}</definedName>` : "").join("")}${S.map((s, i) => s.o.freeze ? `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${x(s.name)}'!$${s.o.freeze}:$${s.o.freeze}</definedName>` : "").join("")}</definedNames><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`);
      put("xl/_rels/workbook.xml.rels", `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${S.map((s, i) => `<Relationship Id="rId${i + 1}" Type="${RT}worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${S.length + 1}" Type="${RT}styles" Target="styles.xml"/></Relationships>`);
      put("_rels/.rels", `${X}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${RT}officeDocument" Target="xl/workbook.xml"/></Relationships>`);
      put("[Content_Types].xml", `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${types.map(([p, t]) => `<Override PartName="${p}" ContentType="${t}"/>`).join("")}</Types>`);
      F.unshift(F.pop());
      return zip(F);
    } };
}
function zip(files){                                           // stored (uncompressed) zip
  const tb = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = d => { let c = ~0; for (const v of d) c = tb[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const out = [], cen = []; let off = 0;
  const rec = (sig, a) => { const n = a.reduce((s, [w]) => s + w, 4), v = new DataView(new ArrayBuffer(n)); v.setUint32(0, sig, true); let p = 4; a.forEach(([w, q]) => { w === 2 ? v.setUint16(p, q, true) : v.setUint32(p, q, true); p += w; }); return new Uint8Array(v.buffer); };
  files.forEach(([n, d]) => { const nm = new TextEncoder().encode(n), c = crc(d), m = [[2, 20], [2, 0x800], [2, 0], [2, 0], [2, 0x21], [4, c], [4, d.length], [4, d.length], [2, nm.length], [2, 0]], hd = rec(0x04034b50, m);
    out.push(hd, nm, d); cen.push(rec(0x02014b50, [[2, 20], ...m, [2, 0], [2, 0], [2, 0], [4, 0], [4, off]]), nm); off += hd.length + nm.length + d.length; });
  const size = cen.reduce((s, z) => s + z.length, 0), all = [...out, ...cen, rec(0x06054b50, [[2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, off], [2, 0]])], r = new Uint8Array(all.reduce((s, z) => s + z.length, 0)); let p = 0;
  all.forEach(z => { r.set(z, p); p += z.length; }); return r;
}
})();
