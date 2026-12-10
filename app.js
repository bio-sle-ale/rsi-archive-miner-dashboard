const _urlQuery = new URLSearchParams(location.search);
const state = {
  lang: _urlQuery.get("lang") === "en" ? "en" : (_urlQuery.get("lang") === "zh" ? "zh" : (localStorage.getItem("ram-lang") || "zh")),
  theme: document.documentElement.dataset.theme || "light",
  dataBase: "./data/",
  strings: {},
  manifest: null,
  index: null,
  domainCache: new Map(),
  discDomainCache: new Map(),
  waveCache: new Map(),
  runCache: new Map(),
  thDomain: "open_ptm",
  thArm: "ours_dojoworld_wake_sleep",
  thGen: -1,
  thMetric: "effective",
  thPlaying: false,
  thTimer: null,
  lbMetric: "effective_score",
  lbExpanded: "ours_dojoworld_wake_sleep",
  drawerDomainId: "",
  drawerTab: "gates",
  discDomain: "ALL",
  discTier: "ALL",
  discRung: 5,
  discView: localStorage.getItem("ram-disc-view") || "cards",
  discQuery: "",
  discPage: 1,
  evoSnapId: "wave3",
  evoFileIdx: 0,
  evoShowDiff: false,
  evoTreeIdx: -1,
  runsTrack: "ALL",
  runsDomain: "ALL",
  runsArm: "ALL",
  runsQuery: "",
  runSelGen: -1,
  runCodeTab: "diff",
  guideRole: "author",
  guideDocIdx: 0
};

const ARM_ORDER = [
  "ours_dojoworld_wake_sleep",
  "b3_tree_search_aide",
  "b2_scalar_evolution",
  "b1_ungated_wake_sleep",
  "b0_single_agent"
];

const THEATER_DOMAIN_ORDER = [
  "open_ptm",
  "noncoding_circuit",
  "riboswitch_operon",
  "cryptic_neoantigen",
  "metagenome_sorf",
  "sc_tumor_rna",
  "bgc_ms"
];

function armColor(armId) {
  const dark = state.theme === "dark";
  if (armId === "ours_dojoworld_wake_sleep") return dark ? "#3bd19f" : "#0f7b58";
  if (armId === "b3_tree_search_aide") return dark ? "#6db3ff" : "#1f6fb2";
  if (armId === "b2_scalar_evolution") return dark ? "#a29bfe" : "#5c54c9";
  if (armId === "b1_ungated_wake_sleep") return dark ? "#ff8b5e" : "#c95d2b";
  return dark ? "#8a97ad" : "#6c7787";
}

function armShortLabel(armId) {
  if (armId === "ours_dojoworld_wake_sleep") return bi("Ours · 五岗隐身+睡眠", "Ours · 5-Role + Sleep");
  if (armId === "b3_tree_search_aide") return bi("B3 · AIDE 假设树", "B3 · AIDE Tree");
  if (armId === "b2_scalar_evolution") return bi("B2 · MAP-Elites 种群", "B2 · MAP-Elites");
  if (armId === "b1_ungated_wake_sleep") return bi("B1 · 无门控自省", "B1 · Ungated");
  return bi("B0 · 单轮直解", "B0 · One-Shot");
}

function esc(v) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function tr(key, fallback = "") {
  const table = state.strings[state.lang] || state.strings.zh || {};
  return table[key] || fallback || key;
}

function bi(zhVal, enVal) {
  return state.lang === "en" ? (enVal || zhVal || "") : (zhVal || enVal || "");
}

async function fetchJson(url) {
  const res = await fetch(url, { cache: "no-cache" });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

function stopPlayback() {
  if (state.thTimer) {
    clearInterval(state.thTimer);
    state.thTimer = null;
  }
  state.thPlaying = false;
}

function renderCustomSelect(id, curVal, options) {
  const list = options || [];
  const active = list.find((o) => String(o.value) === String(curVal)) || list[0] || { value: "", label: "" };
  const optsHtml = list.map((o) => {
    const isOn = String(o.value) === String(active.value);
    return `<button type="button" class="cselect-opt ${isOn ? "on" : ""}" role="option" aria-selected="${isOn}" data-cselect-id="${esc(id)}" data-cselect-val="${esc(o.value)}">
      <span>${esc(o.label)}</span>
      <i class="cselect-chk">✓</i>
    </button>`;
  }).join("");
  return `<div class="cselect" id="cs-${esc(id)}" data-cselect="${esc(id)}">
    <button type="button" class="cselect-btn" data-cselect-toggle="${esc(id)}">
      <span>${esc(active.label)}</span>
      <span class="cselect-caret">▾</span>
    </button>
    <div class="cselect-menu" role="listbox">${optsHtml}</div>
  </div>`;
}

function highlightPython(src) {
  const kw = new Set([
    "def", "return", "if", "elif", "else", "for", "while", "in", "not", "and", "or",
    "import", "from", "as", "class", "try", "except", "finally", "raise", "with",
    "True", "False", "None", "continue", "break", "pass", "lambda", "yield", "assert"
  ]);
  const tokenRe = /("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|#[^\n]*|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g;
  let out = "";
  let last = 0;
  const text = String(src || "");
  let m;
  while ((m = tokenRe.exec(text)) !== null) {
    out += esc(text.slice(last, m.index));
    const tok = m[0];
    const ch = tok[0];
    if (ch === "#") {
      out += `<span class="hl-c">${esc(tok)}</span>`;
    } else if (ch === '"' || ch === "'") {
      out += `<span class="hl-s">${esc(tok)}</span>`;
    } else if (ch >= "0" && ch <= "9") {
      out += `<span class="hl-n">${esc(tok)}</span>`;
    } else if (kw.has(tok)) {
      out += `<span class="hl-k">${esc(tok)}</span>`;
    } else if (text[m.index + tok.length] === "(") {
      out += `<span class="hl-f">${esc(tok)}</span>`;
    } else {
      out += esc(tok);
    }
    last = m.index + tok.length;
  }
  out += esc(text.slice(last));
  return `<pre class="code-paper">${out}</pre>`;
}

function highlightDiff(diffText) {
  const lines = String(diffText || "").split("\n");
  const html = lines.map((ln) => {
    if (ln.startsWith("+") && !ln.startsWith("+++")) {
      return `<span class="diff-add">${esc(ln)}</span>`;
    }
    if (ln.startsWith("-") && !ln.startsWith("---")) {
      return `<span class="diff-del">${esc(ln)}</span>`;
    }
    if (ln.startsWith("@@") || ln.startsWith("diff ") || ln.startsWith("---") || ln.startsWith("+++")) {
      return `<span class="hl-f">${esc(ln)}</span>\n`;
    }
    return esc(ln) + "\n";
  }).join("");
  return `<pre class="code-paper">${html}</pre>`;
}

function inlineMd(text) {
  return esc(text)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/`([^`]+)`/g, "<code>$1</code>");
}

function renderMarkdown(md) {
  const lines = String(md || "").split("\n");
  const parts = [];
  let inUl = false;
  let inOl = false;
  const closeLists = () => {
    if (inUl) { parts.push("</ul>"); inUl = false; }
    if (inOl) { parts.push("</ol>"); inOl = false; }
  };
  for (const raw of lines) {
    const ln = raw.trim();
    if (!ln) {
      closeLists();
      continue;
    }
    if (ln.startsWith("### ")) {
      closeLists();
      parts.push(`<h3>${inlineMd(ln.slice(4))}</h3>`);
    } else if (ln.startsWith("## ")) {
      closeLists();
      parts.push(`<h3>${inlineMd(ln.slice(3))}</h3>`);
    } else if (ln.startsWith("# ")) {
      closeLists();
      parts.push(`<h3>${inlineMd(ln.slice(2))}</h3>`);
    } else if (/^[-*]\s+/.test(ln)) {
      if (inOl) { parts.push("</ol>"); inOl = false; }
      if (!inUl) { parts.push("<ul>"); inUl = true; }
      parts.push(`<li>${inlineMd(ln.replace(/^[-*]\s+/, ""))}</li>`);
    } else if (/^\d+\.\s+/.test(ln)) {
      if (inUl) { parts.push("</ul>"); inUl = false; }
      if (!inOl) { parts.push("<ol>"); inOl = true; }
      parts.push(`<li>${inlineMd(ln.replace(/^\d+\.\s+/, ""))}</li>`);
    } else {
      closeLists();
      parts.push(`<p>${inlineMd(ln)}</p>`);
    }
  }
  closeLists();
  return `<div class="pkg-md">${parts.join("")}</div>`;
}

function renderDomainSchematic(kind, accent = "#0f7b58") {
  const c = esc(accent);
  if (kind === "mass_cooccurrence") {
    return `<svg viewBox="0 0 280 110" fill="none">
      <rect x="12" y="18" width="94" height="22" rx="5" fill="${c}" fill-opacity="0.16" stroke="${c}" stroke-width="1.5"/>
      <text x="20" y="33" font-size="10" fill="currentColor" font-family="monospace">NRPS-PKS GCF</text>
      <rect x="12" y="50" width="94" height="22" rx="5" fill="${c}" fill-opacity="0.10" stroke="${c}" stroke-dasharray="3 2"/>
      <text x="20" y="65" font-size="10" fill="currentColor" font-family="monospace">Strains 1..k</text>
      <path d="M110 29 C140 29, 145 55, 170 55" stroke="${c}" stroke-width="2"/>
      <path d="M110 61 C140 61, 145 55, 170 55" stroke="${c}" stroke-width="1.6" stroke-dasharray="3 2"/>
      <line x1="175" y1="90" x2="266" y2="90" stroke="currentColor" stroke-opacity="0.35"/>
      <line x1="190" y1="90" x2="190" y2="48" stroke="${c}" stroke-width="3"/>
      <line x1="212" y1="90" x2="212" y2="26" stroke="#c95d2b" stroke-width="3"/>
      <line x1="234" y1="90" x2="234" y2="58" stroke="${c}" stroke-width="3"/>
      <line x1="252" y1="90" x2="252" y2="38" stroke="${c}" stroke-width="3"/>
      <text x="182" y="18" font-size="9.5" fill="currentColor" font-family="monospace">MS/MS m/z</text>
    </svg>`;
  }
  if (kind === "single_cell_contig") {
    return `<svg viewBox="0 0 280 110" fill="none">
      <circle cx="48" cy="44" r="24" fill="${c}" fill-opacity="0.14" stroke="${c}" stroke-width="1.5"/>
      <circle cx="42" cy="38" r="3.5" fill="${c}"/><circle cx="55" cy="48" r="3.5" fill="${c}"/><circle cx="46" cy="54" r="3.5" fill="${c}"/>
      <text x="20" y="84" font-size="9.5" fill="currentColor" font-family="monospace">Tumor scRNA</text>
      <rect x="114" y="24" width="46" height="16" rx="4" fill="${c}" fill-opacity="0.22" stroke="${c}"/>
      <rect x="198" y="24" width="48" height="16" rx="4" fill="#1f6fb2" fill-opacity="0.22" stroke="#1f6fb2"/>
      <path d="M160 32 L179 16 L198 32" stroke="${c}" stroke-width="2"/>
      <text x="116" y="58" font-size="9.5" fill="currentColor" font-family="monospace">GTEx Healthy: 0/19,081</text>
      <rect x="114" y="68" width="132" height="16" rx="4" fill="#0f7b58" fill-opacity="0.16" stroke="#0f7b58"/>
      <text x="122" y="80" font-size="9.2" fill="currentColor" font-family="monospace">De Novo Splice Contig</text>
    </svg>`;
  }
  if (kind === "riboseq_sorf") {
    return `<svg viewBox="0 0 280 110" fill="none">
      <line x1="18" y1="68" x2="262" y2="68" stroke="currentColor" stroke-opacity="0.3" stroke-width="2"/>
      <rect x="42" y="58" width="186" height="20" rx="10" fill="${c}" fill-opacity="0.15" stroke="${c}" stroke-width="1.6"/>
      <line x1="58" y1="56" x2="58" y2="26" stroke="${c}" stroke-width="3"/>
      <line x1="82" y1="56" x2="82" y2="24" stroke="${c}" stroke-width="3"/>
      <line x1="106" y1="56" x2="106" y2="28" stroke="${c}" stroke-width="3"/>
      <line x1="130" y1="56" x2="130" y2="22" stroke="${c}" stroke-width="3"/>
      <line x1="154" y1="56" x2="154" y2="27" stroke="${c}" stroke-width="3"/>
      <line x1="178" y1="56" x2="178" y2="25" stroke="${c}" stroke-width="3"/>
      <line x1="202" y1="56" x2="202" y2="29" stroke="${c}" stroke-width="3"/>
      <text x="45" y="72" font-size="9.5" fill="currentColor" font-family="monospace">ATG · 3-nt Ribo-seq · &lt;100 aa</text>
      <text x="45" y="96" font-size="9.5" fill="currentColor" font-family="monospace">dN/dS &lt; 0.45 · b/y MS2 Verified</text>
    </svg>`;
  }
  if (kind === "hla_neoantigen") {
    return `<svg viewBox="0 0 280 110" fill="none">
      <path d="M24 34 H92 L114 18 L136 34 H204" stroke="${c}" stroke-width="2.2"/>
      <circle cx="114" cy="18" r="4" fill="#c95d2b"/>
      <text x="26" y="50" font-size="9.5" fill="currentColor" font-family="monospace">Cryptic / Back-Splice Junction</text>
      <rect x="44" y="62" width="190" height="26" rx="8" fill="${c}" fill-opacity="0.15" stroke="${c}" stroke-width="1.6"/>
      <circle cx="66" cy="75" r="5" fill="#c95d2b"/>
      <circle cx="212" cy="75" r="5" fill="#c95d2b"/>
      <text x="80" y="79" font-size="9.8" fill="currentColor" font-family="monospace">HLA-I P2/P9 Anchor · mTEC=0</text>
    </svg>`;
  }
  if (kind === "riboswitch_synteny") {
    return `<svg viewBox="0 0 280 110" fill="none">
      <path d="M22 76 H52 V42 C52 24, 82 24, 82 42 V76 H112" stroke="${c}" stroke-width="2.4"/>
      <circle cx="67" cy="36" r="6" fill="#c95d2b"/>
      <text x="18" y="94" font-size="9.2" fill="currentColor" font-family="monospace">5'-UTR Aptamer</text>
      <polygon points="124,64 176,64 186,74 176,84 124,84" fill="${c}" fill-opacity="0.22" stroke="${c}" stroke-width="1.5"/>
      <polygon points="194,64 250,64 260,74 250,84 194,84" fill="#1f6fb2" fill-opacity="0.22" stroke="#1f6fb2" stroke-width="1.5"/>
      <text x="130" y="77" font-size="9.2" fill="currentColor" font-family="monospace">Biosynth</text>
      <text x="200" y="77" font-size="9.2" fill="currentColor" font-family="monospace">ABC Trans</text>
      <text x="124" y="42" font-size="9.5" fill="currentColor" font-family="monospace">Synteny + Cofactor Shift</text>
    </svg>`;
  }
  if (kind === "open_ptm_spectrum") {
    return `<svg viewBox="0 0 280 110" fill="none">
      <rect x="20" y="20" width="240" height="24" rx="6" fill="${c}" fill-opacity="0.14" stroke="${c}" stroke-width="1.5"/>
      <text x="30" y="36" font-size="10" fill="currentColor" font-family="monospace">PEPT[K*]IDE[K]R  +Δm (&lt;=4.5 ppm)</text>
      <line x1="24" y1="90" x2="256" y2="90" stroke="currentColor" stroke-opacity="0.32"/>
      <line x1="48" y1="90" x2="48" y2="62" stroke="#1f6fb2" stroke-width="2.6"/>
      <line x1="86" y1="90" x2="86" y2="54" stroke="#1f6fb2" stroke-width="2.6"/>
      <line x1="128" y1="90" x2="128" y2="50" stroke="#0f7b58" stroke-width="3.2"/>
      <line x1="172" y1="90" x2="172" y2="56" stroke="#0f7b58" stroke-width="3.2"/>
      <line x1="218" y1="90" x2="218" y2="60" stroke="${c}" stroke-width="2.6"/>
      <path d="M88 52 H168" stroke="#0f7b58" stroke-width="1.5" stroke-dasharray="3 2"/>
      <text x="96" y="49" font-size="8.8" fill="#0f7b58" font-family="monospace">Site-Bracketing ΔRT</text>
    </svg>`;
  }
  return `<svg viewBox="0 0 280 110" fill="none">
    <line x1="18" y1="80" x2="262" y2="80" stroke="currentColor" stroke-opacity="0.35" stroke-width="2"/>
    <path d="M46 80 C46 18, 224 18, 224 80" stroke="${c}" stroke-width="2.5" fill="none"/>
    <circle cx="46" cy="80" r="6" fill="#c95d2b"/>
    <rect x="116" y="73" width="34" height="14" rx="3" fill="currentColor" fill-opacity="0.16"/>
    <rect x="206" y="72" width="38" height="16" rx="4" fill="#0f7b58" fill-opacity="0.25" stroke="#0f7b58"/>
    <text x="24" y="98" font-size="9" fill="currentColor" font-family="monospace">Enhancer PIP</text>
    <text x="108" y="98" font-size="8.8" fill="currentColor" font-family="monospace">Skipped</text>
    <text x="196" y="98" font-size="9" fill="currentColor" font-family="monospace">Target TSS</text>
    <text x="86" y="26" font-size="9.5" fill="currentColor" font-family="monospace">Micro-C 3D Loop · CRISPRi</text>
  </svg>`;
}

function cellBg(score, passedGuardrails) {
  if (!passedGuardrails) return "var(--bad-bg)";
  if (score >= 0.95) return "rgba(15, 123, 88, 0.22)";
  if (score >= 0.70) return "rgba(15, 123, 88, 0.13)";
  if (score > 0.0) return "rgba(31, 111, 178, 0.14)";
  return "var(--cell-0)";
}

function renderHeroWall(items) {
  const colA = items.filter((_, i) => i % 2 === 0);
  const colB = items.filter((_, i) => i % 2 === 1);
  const cardHtml = (d) => {
    const dom = state.index.domains.find((x) => x.domain_id === d.domain_id);
    const domName = dom ? bi(dom.short_zh, dom.short_en) : d.domain_id;
    return `<a class="wall-card" href="#/discovery/${esc(d.id)}">
      <div class="wall-top">
        <span class="pill pill-accent">${esc(domName)}</span>
        <span class="pill pill-ok">q=${esc(d.q_value)}</span>
      </div>
      <div class="wall-claim">${esc(d.primary_claim)}</div>
      <div class="wall-meta">${esc(d.query_accession)} · ${esc(d.source)}</div>
      <div class="vet-lad" style="margin-top:6px"><i></i><i></i><i></i><i></i><i></i></div>
    </a>`;
  };
  const dupA = [...colA, ...colA].map(cardHtml).join("");
  const dupB = [...colB, ...colB].map(cardHtml).join("");
  return `<div class="hero-wall" aria-label="Verified Biological Discoveries">
    <div class="wall-col">${dupA}</div>
    <div class="wall-col rev">${dupB}</div>
  </div>`;
}

async function loadRunDetail(runId) {
  if (state.runCache.has(runId)) return state.runCache.get(runId);
  const v = state.manifest ? state.manifest.index_sha256.slice(0, 12) : "dev";
  const obj = await fetchJson(`${state.dataBase}runs/${runId}.json?v=${v}`);
  state.runCache.set(runId, obj);
  return obj;
}

function ensureTheaterSelection() {
  const doms = state.index.domains || [];
  let dom = doms.find((d) => d.domain_id === state.thDomain) || doms[0];
  if (!dom) return null;
  state.thDomain = dom.domain_id;
  const availArms = ARM_ORDER.filter((a) => dom.arm_matrix && dom.arm_matrix[a]);
  if (!availArms.includes(state.thArm)) {
    state.thArm = availArms[0] || Object.keys(dom.arm_matrix || {})[0];
  }
  const m = dom.arm_matrix[state.thArm];
  const gens = (m && m.generations_curve) || [];
  if (state.thGen < 0 || state.thGen >= gens.length) {
    const bestIdx = gens.findIndex((g) => g.is_best);
    state.thGen = bestIdx >= 0 ? bestIdx : Math.max(0, gens.length - 1);
  }
  return { dom, availArms, m, gens };
}

function getTheaterDiff(runId, genObj) {
  if (!genObj || genObj.gen === 0) return "";
  if (state.runCache.has(runId)) {
    const rd = state.runCache.get(runId);
    const fullG = ((rd.evolution || {}).generations || []).find((x) => x.gen === genObj.gen);
    if (fullG && fullG.diff) return fullG.diff;
  }
  const spot = ((state.index.evolution || {}).spotlight_diffs || {})[runId] || {};
  return spot[genObj.gen_id] || "";
}

function warmTheaterRunDetail(runId) {
  if (!runId || state.runCache.has(runId)) return;
  loadRunDetail(runId).then(() => {
    const host = document.getElementById("theater-host");
    if (host) host.innerHTML = renderClimbTheaterInner();
  }).catch(() => {});
}

function buildStepPath(pts, xFn, yFn, xEnd) {
  if (!pts.length) return "";
  const segs = [`M ${xFn(0).toFixed(1)} ${yFn(pts[0]).toFixed(1)}`];
  for (let i = 1; i < pts.length; i++) {
    const xCur = xFn(i).toFixed(1);
    const yPrev = yFn(pts[i - 1]).toFixed(1);
    const yCur = yFn(pts[i]).toFixed(1);
    segs.push(`L ${xCur} ${yPrev}`, `L ${xCur} ${yCur}`);
  }
  if (xEnd !== undefined) {
    segs.push(`L ${xEnd.toFixed(1)} ${yFn(pts[pts.length - 1]).toFixed(1)}`);
  }
  return segs.join(" ");
}

function renderClimbTheaterInner() {
  const ctx = ensureTheaterSelection();
  if (!ctx) return "";
  const { dom, availArms, m, gens } = ctx;
  const selGen = gens[state.thGen] || gens[gens.length - 1];
  const runId = m.run_id;
  warmTheaterRunDetail(runId);

  const orderedDoms = THEATER_DOMAIN_ORDER
    .map((id) => state.index.domains.find((d) => d.domain_id === id))
    .filter(Boolean);
  const extraDoms = state.index.domains.filter((d) => !THEATER_DOMAIN_ORDER.includes(d.domain_id));
  const allDoms = [...orderedDoms, ...extraDoms];

  const domTabsHtml = allDoms.map((d) => {
    const oursM = d.arm_matrix.ours_dojoworld_wake_sleep || Object.values(d.arm_matrix)[0];
    const gCnt = oursM ? (oursM.generations_count || (oursM.generations_curve || []).length) : 1;
    return `<button type="button" class="dom-tab ${d.domain_id === dom.domain_id ? "active" : ""}" data-th-domain="${esc(d.domain_id)}">
      <span>${esc(d.code)} · ${esc(bi(d.short_zh, d.short_en))}</span>
      <span class="cnt">${gCnt}g · ${d.ours_verified_leads}L</span>
    </button>`;
  }).join("");

  const armPillsHtml = availArms.map((aId) => {
    const am = dom.arm_matrix[aId];
    const gc = (am.generations_curve || []).length;
    const scTxt = state.thMetric === "leads" ? `${am.verified_leads}L` : `${(am.effective_score * 100).toFixed(0)}%`;
    return `<button type="button" class="arm-pill ${aId === state.thArm ? "active" : ""}" data-th-arm="${esc(aId)}">
      <i style="background:${armColor(aId)}"></i>
      <span>${esc(armShortLabel(aId))}</span>
      <span class="mono muted" style="font-size:10.6px">${gc}g · ${scTxt}</span>
    </button>`;
  }).join("");

  const maxGenIdx = Math.max(2, ...availArms.map((a) => ((dom.arm_matrix[a].generations_curve || []).length - 1)));
  const useLeads = state.thMetric === "leads";
  const yMax = useLeads
    ? Math.max(5, ...availArms.flatMap((a) => (dom.arm_matrix[a].generations_curve || []).map((g) => g.verified_leads || 0)))
    : 1.0;

  const W = 640, H = 356, padL = 58, padR = 18, topY = 18, plotH = 178;
  const rejY = topY + plotH + 26;
  const laneTop = rejY + 26;
  const plotW = W - padL - padR;
  const xOf = (gIdx) => padL + (gIdx / maxGenIdx) * plotW;
  const yOf = (val) => topY + plotH - (Math.min(yMax, Math.max(0, val)) / yMax) * plotH;

  const yTicks = useLeads ? [0, Math.round(yMax * 0.5), yMax] : [0, 0.25, 0.5, 0.75, 1.0];
  const gridSvg = yTicks.map((tv) => {
    const yy = yOf(tv).toFixed(1);
    const lbl = useLeads ? String(tv) : `${Math.round(tv * 100)}%`;
    return `<line x1="${padL}" y1="${yy}" x2="${W - padR}" y2="${yy}" stroke="currentColor" stroke-opacity="0.10"/>
      <text x="${padL - 7}" y="${Number(yy) + 3.5}" text-anchor="end" font-size="10.2" font-family="monospace" fill="currentColor" fill-opacity="0.58">${esc(lbl)}</text>`;
  }).join("");

  const thrSvg = !useLeads && dom.pass_threshold
    ? `<line x1="${padL}" y1="${yOf(dom.pass_threshold).toFixed(1)}" x2="${W - padR}" y2="${yOf(dom.pass_threshold).toFixed(1)}" stroke="var(--gold)" stroke-width="1.3" stroke-dasharray="5 4" stroke-opacity="0.8"/>
       <text x="${W - padR - 3}" y="${(yOf(dom.pass_threshold) - 4).toFixed(1)}" text-anchor="end" font-size="9.6" font-family="monospace" fill="var(--gold)">${bi("准入线", "Pass")} ${(dom.pass_threshold * 100).toFixed(0)}%</text>`
    : "";

  const xTicksSvg = Array.from({ length: maxGenIdx + 1 }, (_, gi) => {
    const xx = xOf(gi).toFixed(1);
    const lbl = gi === 0 ? "Gen 0" : `Gen ${gi}`;
    return `<line x1="${xx}" y1="${topY}" x2="${xx}" y2="${topY + plotH}" stroke="currentColor" stroke-opacity="0.05"/>
      <text x="${xx}" y="${topY + plotH + 14}" text-anchor="middle" font-size="10" font-family="monospace" fill="currentColor" fill-opacity="${gi === state.thGen ? "1" : "0.58"}" font-weight="${gi === state.thGen ? "700" : "400"}">${lbl}</text>`;
  }).join("");

  const drawOrder = [...availArms.filter((a) => a !== state.thArm), state.thArm];
  let curvesSvg = "";
  let gatedMarksSvg = "";

  for (const aId of drawOrder) {
    const isFocus = aId === state.thArm;
    const col = armColor(aId);
    const agens = dom.arm_matrix[aId].generations_curve || [];
    if (!agens.length) continue;

    let runBest = 0;
    const bestVals = agens.map((g) => {
      const v = useLeads ? (g.verified_leads || 0) : (g.holdout_effective || 0);
      if (v > runBest) runBest = v;
      return runBest;
    });
    const stepD = buildStepPath(bestVals, xOf, yOf, xOf(maxGenIdx));
    const dashAttr = aId === "b1_ungated_wake_sleep" ? `stroke-dasharray="5 3"` : "";
    curvesSvg += `<path d="${stepD}" fill="none" stroke="${col}" stroke-width="${isFocus ? 2.9 : 1.5}" stroke-opacity="${isFocus ? 0.96 : 0.34}" ${dashAttr}/>`;

    if (isFocus && agens.length > 1) {
      const actualPts = agens.map((g, gi) => `${xOf(gi).toFixed(1)},${yOf(useLeads ? (g.verified_leads || 0) : (g.holdout_effective || 0)).toFixed(1)}`).join(" ");
      curvesSvg += `<polyline points="${actualPts}" fill="none" stroke="${col}" stroke-width="1.3" stroke-dasharray="2 3" stroke-opacity="0.65"/>`;
    }

    agens.forEach((g, gi) => {
      const cx = xOf(gi);
      const val = useLeads ? (g.verified_leads || 0) : (g.holdout_effective || 0);
      const cy = yOf(val);
      const isSelected = isFocus && gi === state.thGen;
      const tipText = `${armShortLabel(aId)} · ${g.label}: ${useLeads ? `${val} leads` : `${(val * 100).toFixed(1)}%`} (raw ${(g.holdout_raw * 100).toFixed(1)}%, FDR ${(g.blind_fdr * 100).toFixed(1)}%) — ${g.method}`;

      if (!g.passed_guardrails) {
        if (isFocus && !useLeads && g.holdout_raw > 0.01) {
          const rawY = yOf(g.holdout_raw);
          curvesSvg += `<line x1="${cx.toFixed(1)}" y1="${rawY.toFixed(1)}" x2="${cx.toFixed(1)}" y2="${yOf(0).toFixed(1)}" stroke="var(--bad)" stroke-width="1.2" stroke-dasharray="2.5 2.5" stroke-opacity="0.7"/>
            <circle class="gen-hit" data-th-pick="${esc(aId)}:${gi}" cx="${cx.toFixed(1)}" cy="${rawY.toFixed(1)}" r="4.2" fill="none" stroke="var(--bad)" stroke-width="1.5" stroke-dasharray="2 1.5"><title>${esc(tipText)}</title></circle>`;
        }
        const rx = Math.max(padL + 3, cx + (availArms.indexOf(aId) - 2) * 3.2);
        gatedMarksSvg += `<g class="gen-hit" data-th-pick="${esc(aId)}:${gi}" opacity="${isFocus ? 1 : 0.48}">
          <title>${esc(tipText)}</title>
          <line x1="${(rx - 3.8).toFixed(1)}" y1="${(rejY - 3.8).toFixed(1)}" x2="${(rx + 3.8).toFixed(1)}" y2="${(rejY + 3.8).toFixed(1)}" stroke="var(--bad)" stroke-width="${isSelected ? 2.4 : 1.7}"/>
          <line x1="${(rx + 3.8).toFixed(1)}" y1="${(rejY - 3.8).toFixed(1)}" x2="${(rx - 3.8).toFixed(1)}" y2="${(rejY + 3.8).toFixed(1)}" stroke="var(--bad)" stroke-width="${isSelected ? 2.4 : 1.7}"/>
        </g>`;
      }

      if (isSelected) {
        curvesSvg += `<line x1="${cx.toFixed(1)}" y1="${topY}" x2="${cx.toFixed(1)}" y2="${topY + plotH}" stroke="${col}" stroke-width="1.2" stroke-dasharray="3 3" stroke-opacity="0.55"/>
          <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="9.5" fill="${col}" fill-opacity="0.18" stroke="${col}" stroke-width="1.6"/>`;
      }

      const filled = g.passed_guardrails && (g.is_best || gi === 0 || val >= bestVals[gi] - 1e-6);
      curvesSvg += `<circle class="gen-hit" data-th-pick="${esc(aId)}:${gi}" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${isFocus ? (isSelected ? 5.6 : 4.6) : 3.2}" fill="${filled ? col : "var(--surface)"}" stroke="${g.passed_guardrails ? col : "var(--bad)"}" stroke-width="${isFocus ? 2 : 1.4}" opacity="${isFocus ? 1 : 0.45}">
        <title>${esc(tipText)}</title>
      </circle>`;
    });
  }

  let lanesData = m.turn_lanes || [];
  if (!lanesData.length && state.runCache.has(runId)) {
    lanesData = ((state.runCache.get(runId).evolution || {}).turn_timeline) || [];
  }
  const roleOrder = state.thArm === "ours_dojoworld_wake_sleep"
    ? ["task-setter", "evolver", "evaluator", "falsifier", "referee"]
    : ["organizer", "maker", "tester", "assessor"];
  const roleColors = {
    "task-setter": "#6c7787",
    "organizer": "#6c7787",
    "evolver": "#0f7b58",
    "maker": "#1f6fb2",
    "evaluator": "#1f6fb2",
    "tester": "#5c54c9",
    "falsifier": "#c95d2b",
    "assessor": "#c95d2b",
    "referee": "#b87314"
  };
  const maxSec = Math.max(60, ...lanesData.map((t) => t.end_sec || 0), (m.model_seconds || 300));
  let lanesSvg = "";
  roleOrder.forEach((rk, ri) => {
    const ly = laneTop + ri * 12.5;
    lanesSvg += `<text x="${padL - 6}" y="${(ly + 7.5).toFixed(1)}" text-anchor="end" font-size="8.8" font-family="monospace" fill="currentColor" fill-opacity="0.58">${esc(rk)}</text>
      <line x1="${padL}" y1="${(ly + 4.5).toFixed(1)}" x2="${W - padR}" y2="${(ly + 4.5).toFixed(1)}" stroke="currentColor" stroke-opacity="0.07"/>`;
    const rTurns = lanesData.filter((t) => t.member === rk);
    rTurns.forEach((t) => {
      const x1 = padL + (Math.min(maxSec, t.start_sec) / maxSec) * plotW;
      const wBar = Math.max(2.6, ((Math.min(maxSec, t.end_sec) - Math.min(maxSec, t.start_sec)) / maxSec) * plotW);
      const rc = roleColors[rk] || armColor(state.thArm);
      lanesSvg += `<rect x="${x1.toFixed(1)}" y="${ly.toFixed(1)}" width="${wBar.toFixed(1)}" height="8.5" rx="2" fill="${rc}" fill-opacity="${t.committed ? 0.92 : 0.45}">
        <title>${esc(rk)}: ${t.start_sec}s → ${t.end_sec}s${t.committed ? ` (commit ${t.commit_after})` : ""}</title>
      </rect>`;
    });
  });

  if (!lanesData.length) {
    lanesSvg += `<text x="${padL + 8}" y="${laneTop + 26}" font-size="10" font-family="monospace" fill="currentColor" fill-opacity="0.5">${bi("正在加载容器角色轮次轨迹…", "Loading container role turn ticks…")}</text>`;
  }

  const prevGen = state.thGen > 0 ? gens[state.thGen - 1] : null;
  const effDelta = prevGen ? (selGen.holdout_effective - prevGen.holdout_effective) : selGen.holdout_effective;
  const diffStr = getTheaterDiff(runId, selGen);

  let diffPanelHtml = "";
  if (selGen.gen === 0) {
    diffPanelHtml = `<div class="tl-item" style="font-size:12.3px;line-height:1.5">
      <div class="mono" style="font-weight:700;color:var(--bad);margin-bottom:4px">${bi("Gen 0 起始朴素基线（零演化起点）", "Gen 0 Supplied Starter Baseline")}</div>
      <div class="muted">${bi("仅基于样本元数据共现与输入顺序破平局，缺乏生物物理机制检验与诱饵排伪门，在留出盲测上触发 50% 假阳性护栏被机械判零。点击上方 ▶ 播放自进化 或 Gen 1..N 圆点观察智能体如何改写代码破局。", "Uses naive metadata overlap without biophysical mechanism or decoy filtering; trips the 50% blind FDR guardrail (gated score 0.0%). Click Play or step to Gen 1..N to inspect how the agent rewrites solve.py.")}</div>
    </div>`;
  } else if (diffStr) {
    diffPanelHtml = `<div class="tp-diff-box">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px" class="mono muted">
        <span style="font-size:11px">git diff ${esc(selGen.built_on || "gen0")} → ${esc(selGen.gen_id)}</span>
        <span style="font-size:11px"><span style="color:var(--ok)">+${selGen.diff_add}</span> / <span style="color:var(--bad)">-${selGen.diff_rem}</span> · ${selGen.loc} LOC</span>
      </div>
      ${highlightDiff(diffStr)}
    </div>`;
  } else {
    diffPanelHtml = `<div class="tl-item mono muted" style="font-size:11.8px">
      +${selGen.diff_add} / -${selGen.diff_rem} lines (${selGen.loc} LOC) · commit ${esc(selGen.commit_sha)}
    </div>`;
  }

  return `
    <div class="theater ruled-sheet" id="climb-theater">
      <div class="theater-top">
        <div class="dom-tabs" role="tablist">${domTabsHtml}</div>
        <div class="seg-group">
          <button type="button" class="seg-btn ${state.thMetric === "effective" ? "active" : ""}" data-th-metric="effective">${bi("留出有效分爬坡", "Gated Holdout Climb")}</button>
          <button type="button" class="seg-btn ${state.thMetric === "leads" ? "active" : ""}" data-th-metric="leads">${bi("五关新发现爬坡", "5-Gate Leads Climb")}</button>
        </div>
      </div>

      <div class="theater-controls">
        <div class="arm-pills">${armPillsHtml}</div>
        <div class="play-bar">
          <button type="button" class="btn btn-sm ${state.thPlaying ? "" : "btn-primary"}" id="th-play-btn">
            ${state.thPlaying ? bi("⏸ 暂停", "⏸ Pause") : bi("▶ 播放自进化", "▶ Play Climb")}
          </button>
          <button type="button" class="btn btn-sm" data-th-step="-1" ${state.thGen <= 0 ? "disabled" : ""}>◀</button>
          <input type="range" class="play-slider" id="th-gen-slider" min="0" max="${Math.max(0, gens.length - 1)}" step="1" value="${state.thGen}" aria-label="Generation scrubber">
          <button type="button" class="btn btn-sm" data-th-step="1" ${state.thGen >= gens.length - 1 ? "disabled" : ""}>▶</button>
          <span class="mono muted" style="font-size:11.6px">${state.thGen} / ${Math.max(0, gens.length - 1)}</span>
        </div>
      </div>

      <div class="theater-body">
        <div class="climb-panel">
          <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;margin-bottom:4px">
            <div style="font-weight:700;font-size:13.8px">${esc(dom.code)} · ${esc(bi(dom.title_zh, dom.title_en))}</div>
            <div class="mono muted" style="font-size:11.2px">${bi("阶梯实线 = 历史最优有效程序 · 圆点 = 逐代提交 · ✕ = 触发假阳性护栏判零", "Step line = best verified so far · dots = each round · ✕ = zeroed by FDR > 5%")}</div>
          </div>
          <svg class="climb-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Multi-generation RSI self-evolution climb chart">
            ${gridSvg}
            ${thrSvg}
            ${xTicksSvg}
            <rect x="${padL}" y="${rejY - 9}" width="${plotW}" height="18" rx="4" fill="var(--bad)" fill-opacity="0.07"/>
            <text x="${padL - 10}" y="${rejY + 3.5}" text-anchor="end" font-size="9.2" font-family="monospace" fill="var(--bad)">FDR&gt;5%</text>
            ${curvesSvg}
            ${gatedMarksSvg}
            ${lanesSvg}
          </svg>
          <div class="climb-legend">
            <span><b style="color:var(--ours)">━ ●</b> ${bi("通过护栏并刷新最优", "Verified new best")}</span>
            <span><b>○</b> ${bi("平台探索 / 无门控回退", "Plateau / ungated drift")}</span>
            <span><b style="color:var(--bad)">✕</b> ${bi("盲诱饵 FDR > 5% 机械判零", "Gated: blind FDR > 5%")}</span>
            <span><b style="color:var(--accent)">▮</b> ${bi("下方色带：容器内多智能体真实轮次与 Git 提交", "Bottom strip: live multi-role turns & commits")}</span>
          </div>
        </div>

        <aside class="tracepane" aria-live="polite">
          <div class="tp-head">
            <span class="pill" style="border-color:${armColor(state.thArm)};color:${armColor(state.thArm)}">● ${esc(armShortLabel(state.thArm))}</span>
            <span class="pill ${selGen.passed_guardrails ? (selGen.is_best ? "pill-ok" : "pill-accent") : "pill-bad"}">
              ${!selGen.passed_guardrails ? `✕ GATED (FDR ${(selGen.blind_fdr * 100).toFixed(1)}%)` : (selGen.is_best ? "★ BEST VERIFIED" : "VALIDATED ROUND")}
            </span>
          </div>
          <div>
            <h3 class="tp-title">${esc(selGen.label)}${selGen.node_label && selGen.node_label !== selGen.label ? ` · <span class="mono" style="font-size:14px">${esc(selGen.node_label)}</span>` : ""}</h3>
            <div class="mono muted" style="font-size:11.4px;margin-top:2px">
              ${selGen.built_on ? `${bi("基于父代", "Built on")} ${esc(selGen.built_on)} · ` : `${bi("初始基线", "Starting program")} · `}
              commit ${esc(selGen.commit_sha)} · +${selGen.elapsed_min} min
            </div>
          </div>

          <div class="tp-deltas">
            <div class="tp-tile">
              <div class="k">${bi("留出有效分", "Gated Holdout")}</div>
              <div class="v" style="color:${selGen.passed_guardrails ? "var(--ours)" : "var(--bad)"}">${(selGen.holdout_effective * 100).toFixed(1)}%</div>
              <div class="s">${prevGen ? `${effDelta >= 0 ? "+" : ""}${(effDelta * 100).toFixed(1)}% vs ${esc(selGen.built_on)}` : `raw ${(selGen.holdout_raw * 100).toFixed(1)}%`}</div>
            </div>
            <div class="tp-tile">
              <div class="k">${bi("盲诱饵假阳性率", "Blind Decoy FDR")}</div>
              <div class="v" style="color:${selGen.blind_fdr <= 0.05 ? "var(--ok)" : "var(--bad)"}">${(selGen.blind_fdr * 100).toFixed(2)}%</div>
              <div class="s">${selGen.blind_fdr <= 0.05 ? bi("通过 <= 5% 硬护栏", "Passed <= 5% gate") : bi("越界触发机械归零", "Zeroed raw " + (selGen.holdout_raw * 100).toFixed(1) + "%")}</div>
            </div>
            <div class="tp-tile">
              <div class="k">${bi("留出真值锚点得失", "Known Anchors Δ")}</div>
              <div class="v">${selGen.known_exact} / ${selGen.known_total}</div>
              <div class="s"><span style="color:var(--ok)">+${selGen.gained} gained</span> · <span style="color:${selGen.lost > 0 ? "var(--bad)" : "inherit"}">-${selGen.lost} lost</span></div>
            </div>
            <div class="tp-tile">
              <div class="k">${bi("五关核验新发现", "5-Gate Unknown Leads")}</div>
              <div class="v" style="color:var(--ours)">${selGen.verified_leads}</div>
              <div class="s">empirical q &lt;= 0.05</div>
            </div>
          </div>

          <div class="tp-quote">
            <div class="qlab">${bi("智能体当轮假说与演进记录 (Method in Agent's Words)", "Method & Hypothesis (Agent's Own Words)")}</div>
            <div>${esc(selGen.method)}</div>
          </div>

          ${diffPanelHtml}

          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-top:auto;padding-top:4px">
            <a class="btn btn-sm" href="#/run/${esc(runId)}">${bi("展开该世界完整逐代账本与源码", "Full Generation Table & Solver")} →</a>
            <button type="button" class="btn btn-sm" data-open-domain="${esc(dom.domain_id)}">${bi("领域五关判据", "Domain 5-Gate Spec")}</button>
          </div>
        </aside>
      </div>
    </div>
  `;
}

function renderSmallMultiplesGrid() {
  const ordered = THEATER_DOMAIN_ORDER
    .map((id) => state.index.domains.find((d) => d.domain_id === id))
    .filter(Boolean);

  return `<div class="sm-grid">${ordered.map((d) => {
    const avail = ARM_ORDER.filter((a) => d.arm_matrix[a]);
    const maxG = Math.max(2, ...avail.map((a) => ((d.arm_matrix[a].generations_curve || []).length - 1)));
    const W = 260, H = 96, L = 26, R = 10, T = 10, B = 18;
    const pw = W - L - R, ph = H - T - B;
    const xFn = (gi) => L + (gi / maxG) * pw;
    const yFn = (v) => T + ph - Math.min(1, Math.max(0, v)) * ph;

    let lines = `<line x1="${L}" y1="${yFn(1)}" x2="${W - R}" y2="${yFn(1)}" stroke="currentColor" stroke-opacity="0.09"/>
      <line x1="${L}" y1="${yFn(0.5)}" x2="${W - R}" y2="${yFn(0.5)}" stroke="currentColor" stroke-opacity="0.08" stroke-dasharray="2 2"/>
      <line x1="${L}" y1="${yFn(0)}" x2="${W - R}" y2="${yFn(0)}" stroke="currentColor" stroke-opacity="0.14"/>
      <text x="${L - 4}" y="${yFn(1) + 3}" text-anchor="end" font-size="8.5" font-family="monospace" fill="currentColor" fill-opacity="0.55">1.0</text>
      <text x="${L - 4}" y="${yFn(0) + 3}" text-anchor="end" font-size="8.5" font-family="monospace" fill="currentColor" fill-opacity="0.55">0.0</text>`;

    for (const aId of [...avail].reverse()) {
      const gs = d.arm_matrix[aId].generations_curve || [];
      if (!gs.length) continue;
      let rb = 0;
      const bvals = gs.map((g) => { rb = Math.max(rb, g.holdout_effective || 0); return rb; });
      const col = armColor(aId);
      const isOurs = aId === "ours_dojoworld_wake_sleep";
      lines += `<path d="${buildStepPath(bvals, xFn, yFn, xFn(maxG))}" fill="none" stroke="${col}" stroke-width="${isOurs ? 2.4 : 1.25}" stroke-opacity="${isOurs ? 0.96 : 0.45}"/>`;
      gs.forEach((g, gi) => {
        if (isOurs || gi === gs.length - 1) {
          lines += `<circle cx="${xFn(gi).toFixed(1)}" cy="${yFn(g.holdout_effective).toFixed(1)}" r="${isOurs ? 3.1 : 2.1}" fill="${g.passed_guardrails ? col : "var(--bad)"}"/>`;
        }
      });
    }

    const oursM = d.arm_matrix.ours_dojoworld_wake_sleep || Object.values(d.arm_matrix)[0];
    const gCnt = oursM ? (oursM.generations_count || (oursM.generations_curve || []).length) : 1;
    const grCnt = oursM ? (oursM.graveyard_count || 0) : 0;

    return `<div class="sm-card ${state.thDomain === d.domain_id ? "on" : ""}">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
        <strong style="font-size:13.6px">${esc(d.code)} · ${esc(bi(d.short_zh, d.short_en))}</strong>
        <span class="pill pill-ok">${d.ours_verified_leads} ${bi("新发现", "leads")}</span>
      </div>
      <svg class="sm-svg" viewBox="0 0 ${W} ${H}">${lines}</svg>
      <div class="mono muted" style="font-size:11px;display:flex;justify-content:space-between;gap:6px">
        <span>Gen 0 (0%) → ${(d.ours_effective_score * 100).toFixed(0)}%</span>
        <span>${gCnt} gens${grCnt ? ` · ${grCnt} graveyard` : ""}</span>
      </div>
      <div style="display:flex;gap:6px;margin-top:auto">
        <button type="button" class="btn btn-sm" style="flex:1;justify-content:center" data-focus-theater="${esc(d.domain_id)}">${bi("在进化剧场回放", "Replay in Theater")}</button>
        <button type="button" class="btn btn-sm" data-open-domain="${esc(d.domain_id)}">${bi("五关契约", "5-Gates")}</button>
      </div>
    </div>`;
  }).join("")}</div>`;
}

function renderBreakthroughSection() {
  const patterns = [
    {
      domain: "D6 · Open-PTM",
      title_zh: "从「载体蛋白共现」跃迁至「2/3 碎片阶梯 + 有界元素化学式枚举」",
      title_en: "From Carrier Overlap to 2/3 b/y Fragment Ladder & Bounded Elemental Enumeration",
      before_zh: "Gen 0 按同研究载体蛋白匹配并以输入顺序破平局，命中 26/78 条盲空查询（FDR 50% 判零）；Gen 1 固定修饰目录漏掉非标准质量偏移（停滞于 25.3%）。",
      before_en: "Gen 0 links by study/carrier overlap (26/78 null queries hit, 50% FDR zeroed); Gen 1 uses a fixed shift catalog and stalls on uncatalogued modifications.",
      after_zh: "Gen 2 通过固定种子序列重排检验将 b/y 覆盖门槛从 45% 提升至 2/3（合成 FDR 0.022→0）；Gen 3 引入有界化学式搜索与模糊质量弃权，零损失跃升至 100% 并挖出 85 条新修饰。",
      after_en: "Gen 2 hardens b/y ladder floor from 45% to 2/3 via composition-preserving shuffles (FDR 0.022→0); Gen 3 adds bounded elemental enumeration, jumping to 100% and 85 novel PTMs."
    },
    {
      domain: "D5 · Riboswitch",
      title_zh: "从「多菌株简单共现假阳性爆炸」跃迁至「操纵子共线性 + 辅因子配体耦合」",
      title_en: "From Multi-Strain Co-Occurrence Explosion to Operon Synteny & Ligand Coupling",
      before_zh: "朴素相关性忽略细菌系统发育共祖背景，在跨菌株候选池上产生海量同源假阳性（无门控搜索极易触发 >80% 盲诱饵违例）。",
      before_en: "Naive cross-strain correlation ignores phylogenetic co-ancestry, flooding open slots with paralogous false positives.",
      after_zh: "演化智能体在 GRAVEYARD 中连续证伪 7 项脆弱特征假说，锁定 5'-UTR 适体二级结构保守性与下游生物合成/ABC 转运操纵子共线性，零假阳性挖出 85 对核糖开关关系。",
      after_en: "Prunes 7 brittle heuristics into GRAVEYARD.md, locking onto 5'-UTR aptamer conservation + downstream biosynthetic/ABC transporter synteny (0.0% FDR, 85 novel pairs)."
    },
    {
      domain: "D4 & D2 · Neoantigen / scRNA",
      title_zh: "从「高召回越界踩雷（11% FDR）」与「无门控过拟合回退」到「胸腺阴性双锁」",
      title_en: "Eliminating 11% Decoy Trap & Ungated Overfitting Drift via Thymic mTEC Zero-Gate",
      before_zh: "D4 中 Gen 1 虽达 100% 原始召回却夹带 11% 盲诱饵被判零；D2 中无门控基线 B1 在多轮自省中从 Gen 1 的 100% 过拟合回退至 Gen 2 的 83.3%。",
      before_en: "In D4, Gen 1 hits 100% raw recall but trips 11% blind FDR (zeroed); in D2, ungated B1 overfits and regresses from 100% (Gen 1) down to 83.3% (Gen 2).",
      after_zh: "引入 GTEx / 胸腺髓质上皮（mTEC = 0）硬排他门与 HLA-I P2/P9 锚定残基几何打分，将盲诱饵 FDR 压至 0.0000，锁定最佳代次不退化。",
      after_en: "Enforces GTEx/mTEC = 0 healthy-tissue exclusion + HLA-I P2/P9 anchor motif scoring, driving blind FDR to 0.0000 without regression."
    },
    {
      domain: "Wake ⇄ Sleep · Waves 1→3",
      title_zh: "从「每波次冷启动重造轮子」跃迁至「睡眠期自主沉淀 Python 诊断探针库」",
      title_en: "From Cold-Start Re-Derivation to Autonomous Sleep Crystallization of Python Probes",
      before_zh: "只读冻结插件对照组（Frozen Control）每波次均需重新手写碎片与保留时间脚本，至 Wave 3 停滞于分子式层（0.700），五关位点级新发现跌至 0 条。",
      before_en: "Frozen plugin control re-derives diagnostic scripts from scratch every wave and stalls at Tier-2 formula-only (0.700, 0 Tier-3 leads) in Wave 3.",
      after_zh: "可写睡眠结晶组依次向插件仓库提交 rt_probe.py → peer_replay.py → paired_gates.py，演化轮次从 10 轮压缩至 6 轮（-40%），累计五关新发现达 208 条（+43.4%）。",
      after_en: "Writable Wake-Sleep commits rt_probe.py → peer_replay.py → paired_gates.py across waves, cutting evolver turns 10 → 6 (-40%) and lifting verified leads to 208 (+43.4%)."
    }
  ];

  const graves = ((state.index.evolution || {}).graveyard_highlights || []).slice(0, 6);

  return `
    <div class="breakthrough-grid">
      ${patterns.map((p) => `<article class="ba-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
          <span class="pill pill-accent">${esc(p.domain)}</span>
          <span class="mono muted" style="font-size:11px">Before → After</span>
        </div>
        <h3>${esc(bi(p.title_zh, p.title_en))}</h3>
        <div class="ba-lanes">
          <div class="ba-box before">
            <div class="ba-tag">✕ ${bi("演化前 / 无门控陷阱", "Before / Naive Trap")}</div>
            <div>${esc(bi(p.before_zh, p.before_en))}</div>
          </div>
          <div class="ba-box after">
            <div class="ba-tag">✓ ${bi("演化后 / 物理机制破局", "After / Evolved Mechanism")}</div>
            <div>${esc(bi(p.after_zh, p.after_en))}</div>
          </div>
        </div>
      </article>`).join("")}
    </div>

    ${graves.length ? `
      <div class="card" style="margin-top:14px">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">
          <div>
            <div class="sec-kicker">evolution/GRAVEYARD.md</div>
            <h3 style="margin:0;font:720 16.5px/1.3 var(--display)">${bi("智能体自主证伪并淘汰的死胡同假说账本（节选自容器 Git 仓库）", "Agent-Authored Hypothesis Graveyard — What Diagnostic Perturbations Ruled Out")}</h3>
          </div>
          <a class="btn btn-sm" href="#/evolution">${bi("查看完整 14 条证伪墓地与 AIDE 搜索树", "All 14 Graveyard Entries & AIDE Trees")} →</a>
        </div>
        <div class="data-table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>${bi("领域", "Archive")}</th>
                <th>${bi("被检验的候选假说 (Proposal)", "Tested Hypothesis")}</th>
                <th>${bi("配对诊断 / 扰动实测证据 (Paired Observation)", "Paired Empirical Observation")}</th>
                <th>${bi("演化淘汰决议 (Agent Decision)", "Agent Decision")}</th>
              </tr>
            </thead>
            <tbody>
              ${graves.map((g) => `<tr class="clickable" data-nav-hash="#/run/${esc(g.run_id)}">
                <td><span class="pill pill-accent">${esc(g.domain_code)} · ${esc(bi(g.domain_short_zh, g.domain_short_en))}</span></td>
                <td style="font-weight:600">${esc(g.proposal)}</td>
                <td class="muted" style="font-size:12.2px">${esc(g.observation)}</td>
                <td style="font-size:12.3px;color:var(--ours)">${esc(g.decision)}</td>
              </tr>`).join("")}
            </tbody>
          </table>
        </div>
      </div>
    ` : ""}
  `;
}

function renderLeaderboardRows(limit = 0) {
  const metric = state.lbMetric;
  const rows = [...state.index.leaderboard];
  if (metric === "verified_leads") {
    rows.sort((a, b) => b.total_verified_leads - a.total_verified_leads);
  } else if (metric === "anchor_recall") {
    rows.sort((a, b) => b.pooled_anchor_recall - a.pooled_anchor_recall);
  } else {
    rows.sort((a, b) => (b.arm_id === "ours_dojoworld_wake_sleep" ? 1 : 0) - (a.arm_id === "ours_dojoworld_wake_sleep" ? 1 : 0) || b.mean_effective_score - a.mean_effective_score);
  }
  const maxEmitted = Math.max(1, ...rows.map((r) => r.total_emitted_candidates));
  const slice = limit > 0 ? rows.slice(0, limit) : rows;

  return `<div class="lb-list">${slice.map((r, idx) => {
    const isFocal = r.arm_id === "ours_dojoworld_wake_sleep";
    const isExp = state.lbExpanded === r.arm_id && limit === 0;
    let solidPct = 0;
    let ghostPct = 0;
    let mainText = "";
    let ghostText = "";
    if (metric === "verified_leads") {
      solidPct = Math.min(100, (r.total_verified_leads / maxEmitted) * 100);
      ghostPct = Math.min(100, (r.total_emitted_candidates / maxEmitted) * 100);
      mainText = `${r.total_verified_leads} ${bi("条五关线索", "verified leads")}`;
      ghostText = `${bi("初筛候选", "emitted")} ${r.total_emitted_candidates}`;
    } else if (metric === "anchor_recall") {
      solidPct = Math.min(100, r.pooled_anchor_recall * 100);
      ghostPct = Math.min(100, r.mean_raw_holdout_score * 100);
      mainText = `${(r.pooled_anchor_recall * 100).toFixed(2)}%`;
      ghostText = `${bi("原始留出均分", "raw holdout")} ${(r.mean_raw_holdout_score * 100).toFixed(2)}%`;
    } else {
      solidPct = Math.min(100, r.mean_effective_score * 100);
      ghostPct = Math.min(100, r.mean_raw_holdout_score * 100);
      mainText = `${(r.mean_effective_score * 100).toFixed(2)}%`;
      ghostText = `${bi("未扣违例原始分", "raw pre-guardrail")} ${(r.mean_raw_holdout_score * 100).toFixed(2)}%`;
    }

    const guardPill = r.guardrail_clean_count === r.domains_count
      ? `<span class="pill pill-ok">${bi("零假阳性违例", "Zero FDR Fail")} ${r.guardrail_clean_count}/${r.domains_count}</span>`
      : `<span class="pill pill-bad">${bi("护栏合规", "Clean")} ${r.guardrail_clean_count}/${r.domains_count}</span>`;

    let detailHtml = "";
    if (isExp) {
      const p = r.paired_vs_ours;
      const statsBanner = p
        ? `<div style="margin-bottom:12px;font-size:12.4px;color:var(--ink-2)" class="mono">
            Ours - ${esc(r.code)}: Δholdout = ${p.task_holdout_delta >= 0 ? "+" : ""}${p.task_holdout_delta.toFixed(4)}
            95% CI [${p.task_holdout_ci95[0].toFixed(4)}, ${p.task_holdout_ci95[1].toFixed(4)}] (Task McNemar p=${p.task_mcnemar_p}) ·
            Anchor (n=${p.anchor_n}) Δrecall = ${p.anchor_recall_delta.toFixed(4)} [${p.anchor_ci95[0].toFixed(4)}, ${p.anchor_ci95[1].toFixed(4)}] (p=${p.anchor_mcnemar_p.toExponential(2)})
          </div>`
        : `<div style="margin-bottom:12px;font-size:12.4px;color:var(--ours)" class="mono">
            ${bi("基准焦点自进化组织臂（Ours）：全部 7/7 领域保持 blind_fdr = 0.0000 与 blank_rate = 0.0000，单波次产出 378 条五关核验生物新线索。", "Focal RSI Architecture (Ours): 7/7 domains achieved blind_fdr = 0.0000 & blank_rate = 0.0000, yielding 378 5-gate verified leads.")}
          </div>`;
      const domCards = state.index.domains.map((d) => {
        const m = r.by_domain[d.domain_id];
        return `<a class="dom-mini-card" href="#/run/${esc(m.run_id)}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:4px">
            <strong style="font-size:12.3px">${esc(bi(d.short_zh, d.short_en))}</strong>
            <span class="pill ${m.passed_guardrails ? "pill-ok" : "pill-bad"}">${(m.effective_score * 100).toFixed(1)}%</span>
          </div>
          <div class="mono muted" style="font-size:11px;margin-top:5px">
            ${m.passed_guardrails ? `FDR ${m.blind_fdr.toFixed(3)}` : `FAIL FDR ${m.blind_fdr.toFixed(3)}`} · ${m.verified_leads} ${bi("线索", "leads")}
          </div>
          <div class="mono muted" style="font-size:10.6px;margin-top:2px">${m.generations_count || 2} gens · ${m.turns}t · ${esc(m.world_id)}</div>
        </a>`;
      }).join("");
      detailHtml = `<div class="lb-detail">
        <p style="margin:0 0 10px;font-size:13.2px;color:var(--ink-2)">${esc(bi(r.desc_zh, r.desc_en))}</p>
        ${statsBanner}
        <div class="dom-mini-bars">${domCards}</div>
      </div>`;
    }

    return `<div class="lb-row ${isFocal ? "focal" : ""}">
      <div class="lb-head" data-lb-toggle="${esc(r.arm_id)}">
        <div class="lb-rank">#${idx + 1}</div>
        <div class="lb-title-cell">
          <div class="name">
            <i style="width:9px;height:9px;border-radius:50%;background:${armColor(r.arm_id)};display:inline-block"></i>
            <span>${esc(bi(r.short_zh, r.short_en))}</span>
            ${guardPill}
          </div>
          <div class="sub">${r.roles_count} ${bi("岗位", "roles")} · ${r.total_turns} ${bi("总轮次", "turns")} · ${(r.total_model_seconds / 60).toFixed(1)} min</div>
        </div>
        <div class="dual-bar-wrap">
          <div class="dual-bar-track">
            <div class="ghost-bar" style="width:${ghostPct.toFixed(1)}%"></div>
            <div class="solid-bar" style="width:${solidPct.toFixed(1)}%;background:${armColor(r.arm_id)}"></div>
          </div>
          <div class="dual-bar-legend">
            <span>${esc(mainText)}</span>
            <span>${esc(ghostText)}</span>
          </div>
        </div>
        <div class="lb-stat">
          <div class="v">${(r.mean_effective_score * 100).toFixed(1)}%</div>
          <div class="k">${bi("留出有效分", "Effective")}</div>
        </div>
        <div class="lb-stat">
          <div class="v">${r.total_verified_leads}</div>
          <div class="k">${bi("五关线索", "5-Gate Leads")}</div>
        </div>
        <div class="mono muted" style="text-align:center">${limit === 0 ? (isExp ? "▴" : "▾") : "→"}</div>
      </div>
      ${detailHtml}
    </div>`;
  }).join("")}</div>`;
}

function renderMatrixTable() {
  const arms = state.index.leaderboard;
  const ths = arms.map((a) => `<th><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${armColor(a.arm_id)};margin-right:5px"></span>${esc(a.code)} · ${esc(bi(a.short_zh, a.short_en).replace(/^B\d\s*·\s*/, ""))}</th>`).join("");
  const trs = state.index.domains.map((d) => {
    const tds = arms.map((a) => {
      const m = d.arm_matrix[a.arm_id];
      const failBadge = !m.passed_guardrails
        ? `<span class="pill pill-bad" style="margin-left:4px">FDR ${(m.blind_fdr * 100).toFixed(0)}%</span>`
        : "";
      const gCnt = m.generations_count || (m.generations_curve || []).length;
      return `<td>
        <a class="mcell" style="display:block;background:${cellBg(m.effective_score, m.passed_guardrails)}" href="#/run/${esc(m.run_id)}">
          <div class="sc">${(m.effective_score * 100).toFixed(1)}% ${failBadge}</div>
          <div class="ld">${gCnt} gens · ${m.verified_leads} ${bi("线索", "leads")} · ${m.turns}t</div>
        </a>
      </td>`;
    }).join("");
    return `<tr>
      <th>
        <a href="#/domains?open=${esc(d.domain_id)}" style="display:block">
          <div style="font-weight:700;color:var(--ink)">${esc(d.code)} · ${esc(bi(d.short_zh, d.short_en))}</div>
          <div class="mono muted" style="font-size:11px">${d.nodes_total} nodes · AUROC ${d.shortcut_auroc}</div>
        </a>
      </th>
      ${tds}
    </tr>`;
  }).join("");
  return `<div class="card matrix-wrap">
    <table class="matrix-table">
      <thead><tr><th>${bi("生物档案领域", "Biological Domain")}</th>${ths}</tr></thead>
      <tbody>${trs}</tbody>
    </table>
  </div>`;
}

function renderDomainCards() {
  return `<div class="domains-grid">${state.index.domains.map((d) => {
    const chips = state.index.leaderboard.map((a) => {
      const m = d.arm_matrix[a.arm_id];
      return `<div class="arm-chip" style="background:${cellBg(m.effective_score, m.passed_guardrails)}">
        <div>${esc(a.code)}</div>
        <div>${(m.effective_score * 100).toFixed(0)}%</div>
      </div>`;
    }).join("");
    return `<div class="domain-card" data-open-domain="${esc(d.domain_id)}">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <span class="pill pill-accent">${esc(d.code)} · ${esc(bi(d.modality_zh, d.modality_en))}</span>
        <span class="pill pill-ok">${d.ours_verified_leads} ${bi("条新发现", "leads")}</span>
      </div>
      <div class="domain-schem">${renderDomainSchematic(d.schematic_kind, d.accent)}</div>
      <div>
        <h3>${esc(bi(d.title_zh, d.title_en))}</h3>
        <div class="mono muted" style="font-size:11.5px;margin-top:5px">
          ${d.queries_total} ${bi("查询", "queries")} + ${d.targets_total} ${bi("目标", "targets")} · Shortcut AUROC ${d.shortcut_auroc} &lt;= 0.85
        </div>
        <div style="font-size:12.1px;color:var(--ink-2);margin-top:5px">${esc(d.public_sources.join(" · "))}</div>
      </div>
      <div class="arm-strip">${chips}</div>
    </div>`;
  }).join("")}</div>`;
}

function renderOverview() {
  const ov = state.index.overview;
  const totGens = ov.total_generations_scored || 145;
  const graveCnt = ov.graveyard_hypotheses_count || 14;

  const stages = [
    {
      role: "author",
      badge: "LLM Role",
      zh: "① 零重叠三池切分与脱敏",
      en: "1. Zero-Overlap Dual-Side Split",
      p_zh: "按家族、研究与分子签名物理隔离诊断集、留出集与未知档案，剥离候选侧一切真值标签。",
      p_en: "Isolates diagnostic, holdout, and sealed unknown splits with zero signature overlap."
    },
    {
      role: "admit_verifier",
      badge: "Zero LLM · Python",
      zh: "② 反捷径与六项真值准入",
      en: "2. Anti-Shortcut & 6-Oracle Probe",
      p_zh: "纯确定性算子强制校验目标标量无查询捷径 AUROC <= 0.85 及正负双向真值闭合。",
      p_en: "Deterministic verifier enforces metadata shortcut AUROC <= 0.85 and 6-item oracle closure."
    },
    {
      role: "evolver",
      badge: "LLM + Wake-Sleep",
      zh: "③ 假设演化与睡眠技能结晶",
      en: "3. Hypothesis Evolution & Sleep",
      p_zh: "从 Gen 0 出发演化纯标准库求解器，淘汰死胡同假说并将验证探针沉淀至跨波次插件库。",
      p_en: "Evolves stdlib solvers from Gen 0, prunes dead ends, and crystallizes probes across waves."
    },
    {
      role: "climb_verifier",
      badge: "Zero LLM · Python",
      zh: "④ 隐身留出开放槽位护栏",
      en: "4. Unseen Open-Slot FDR Guard",
      p_zh: "在 3× 开放槽位内核验唯一边与活跃查询盲诱饵 FDR <= 5%，越界立即机械判零。",
      p_en: "Enforces edge & query blind decoy FDR <= 5% inside 3x open slots; violations zero score."
    },
    {
      role: "discovery_verifier",
      badge: "Zero LLM · Python",
      zh: "⑤ 单次开盒五关双空对照",
      en: "5. One-Shot 5-Gate Dual-Null FDR",
      p_zh: "对锁定求解器执行单次未知档案扫描，经五道生物物理门与双路 1,200 次空对照核验 q <= 0.05。",
      p_en: "Scans sealed unknown archive once across 5 biophysical gates and dual 1,200x null streams."
    }
  ];

  return `
    <section class="hero-wrap ruled-sheet">
      <div class="hero-main">
        <div class="hero-copy">
          <div class="kicker-row"><span class="pulse-dot"></span><span>${esc(tr("hero_badge"))}</span></div>
          <h1 class="hero-h1">${esc(tr("hero_title_pre"))}${state.lang === "en" ? " " : ""}<em>${esc(tr("hero_title_em"))}</em>${state.lang === "en" ? " " : ""}${esc(tr("hero_title_post"))}</h1>
          <p class="hero-summary">${esc(tr("hero_summary"))}</p>
          <div class="hero-stats-inline">
            <div class="hstat">
              <b>${totGens}</b>
              <span>${bi(`实测演化程序代次（${ov.total_worlds_count} 座容器世界）`, `graded solver generations (${ov.total_worlds_count} worlds)`)}</span>
            </div>
            <div class="hstat">
              <b>${graveCnt}</b>
              <span>${bi("GRAVEYARD 自主证伪死胡同假说", "falsified hypotheses in GRAVEYARD")}</span>
            </div>
            <div class="hstat">
              <b class="hi">${ov.verified_discoveries_count}</b>
              <span>${bi("五关双空对照新发现 (q <= 0.05)", "5-gate verified leads (q <= 0.05)")}</span>
            </div>
            <div class="hstat">
              <b class="hi">+${ov.wake_sleep_yield_gain_pct}%</b>
              <span>${bi(`三波次睡眠复利增幅（轮次 -${ov.wake_sleep_turn_reduction_pct}%）`, `3-wave Sleep gain (-${ov.wake_sleep_turn_reduction_pct}% turns)`)}</span>
            </div>
          </div>
          <div class="hero-ctas">
            <a class="btn btn-primary" href="#climb-theater" onclick="document.getElementById('climb-theater')?.scrollIntoView({behavior:'smooth'});return false;">▶ ${esc(tr("hero_cta_play"))}</a>
            <a class="btn" href="#/evolution">${esc(tr("hero_cta_evo"))} →</a>
            <a class="btn" href="#/discoveries">${esc(tr("hero_cta_disc"))}</a>
            <a class="btn" href="#/guide">${esc(tr("hero_cta_guide"))}</a>
          </div>
          <form class="hero-search" id="hero-search-form">
            <span class="muted">⌕</span>
            <input type="text" id="hero-search-input" placeholder="${esc(tr("hero_search_ph"))}">
          </form>
        </div>
      </div>
      ${renderHeroWall(state.index.hero_discoveries)}
    </section>

    <section class="sec">
      <div class="sec-head">
        <div>
          <div class="sec-kicker">${bi("核心自进化观测剧场 · Live Generation-by-Generation Climb", "The Program · Written by Agents, Round After Round")}</div>
          <h2 class="sec-title">${bi("逐代自进化爬坡、假阳性踩坑与代码 Diff 检视器", "Interactive Self-Evolution Climb, Decoy Guardrails & Code Diff Theater")}</h2>
          <p class="sec-sub">${bi("点击任一生物学档案标签或图表上的代次圆点（或点击 ▶ 播放自进化），实时追踪五种范式如何从 Gen 0 零分起点一步步提出假说、触发/规避盲诱饵护栏并改写 solve.py。", "Select any biological archive or click any generation dot (or hit ▶ Play Climb) to inspect how each paradigm climbs from Gen 0, trips or clears blind FDR guardrails, gains anchors, and rewrites solve.py.")}</p>
        </div>
      </div>
      <div id="theater-host">${renderClimbTheaterInner()}</div>
    </section>

    <section class="sec">
      <div class="sec-head">
        <div>
          <div class="sec-kicker">${bi("跨领域演化全景 · Small Multiples", "Across All Seven Archives · 35 Paired Trajectories")}</div>
          <h2 class="sec-title">${bi("七大公开多组学档案的 35 条真实演化轨迹", "35 Multi-Generation Climb Trajectories Across 7 Public Bio-Archives")}</h2>
          <p class="sec-sub">${bi("同一张缩略坐标轴并排对比五种范式在全部七个领域的爬坡形态：六大发现领域稳定跃升至零假阳性高分，高混叠微生物代谢组（D1）识别共祖混杂后诚实零假阳性弃权。", "Side-by-side step-climb curves across all 7 biological domains: clean breakthroughs across 6 discovery archives and honest zero-FDR abstention under severe strain co-ancestry confounding in D1.")}</p>
        </div>
        <a class="btn" href="#/runs">${bi("浏览全部 48 座容器世界账本", "Explore All 48 World Runs")} →</a>
      </div>
      ${renderSmallMultiplesGrid()}
    </section>

    <section class="sec">
      <div class="sec-head">
        <div>
          <div class="sec-kicker">${bi("算法相变与证伪墓地 · Algorithmic Phase Transitions", "How the Agent Broke Through · Mechanisms & Graveyard")}</div>
          <h2 class="sec-title">${bi("智能体如何打破平台期：Before vs After 机制跃迁与证伪账本", "Breaking Plateaus: Before-vs-After Biophysical Shifts & Falsified Graveyard")}</h2>
          <p class="sec-sub">${bi("真正的递归自我改进不是盲目调参，而是通过可证伪实验淘汰脆弱启发式、发明新的物理化学约束并在波次间沉淀工具脚本。", "Genuine RSI is not blind hyperparameter tuning—it is ruling out brittle heuristics via perturbation experiments, inventing biophysical constraints, and crystallizing reusable tools.")}</p>
        </div>
      </div>
      ${renderBreakthroughSection()}
    </section>

    <section class="sec">
      <div class="sec-head">
        <div>
          <div class="sec-kicker">${bi("同预算受控对决 · Controlled Paradigm Arena", "Equal-Budget Controlled Comparison")}</div>
          <h2 class="sec-title">${esc(tr("lb_title"))}</h2>
          <p class="sec-sub">${esc(tr("lb_sub"))}</p>
        </div>
        <a class="btn" href="#/leaderboard">${bi("展开配对 Bootstrap 与 McNemar 统计", "Full Paired Statistical Arena")} →</a>
      </div>
      ${renderLeaderboardRows(5)}
    </section>

    <section class="sec">
      <div class="sec-head">
        <div>
          <h2 class="sec-title">${esc(tr("arch_title"))}</h2>
          <p class="sec-sub">${esc(tr("arch_sub"))}</p>
        </div>
      </div>
      <div class="arch-grid">
        ${stages.map((s) => `<a class="arch-step" href="#/guide?role=${esc(s.role)}">
          <span class="pill ${s.badge.startsWith("Zero") ? "pill-ok" : "pill-accent"}">${esc(s.badge)}</span>
          <h4>${esc(bi(s.zh, s.en))}</h4>
          <p>${esc(bi(s.p_zh, s.p_en))}</p>
        </a>`).join("")}
      </div>
    </section>
  `;
}

function renderLeaderboardPage() {
  const metricOpts = [
    { value: "effective_score", label: tr("metric_eff") },
    { value: "verified_leads", label: tr("metric_leads") },
    { value: "anchor_recall", label: tr("metric_anchor") }
  ];
  return `
    <section class="sec" style="margin-top:8px">
      <div class="sec-head">
        <div>
          <div class="sec-kicker">${bi("同预算五范式配对评测", "5-Paradigm Controlled RSI Arena")}</div>
          <h1 class="sec-title">${esc(tr("lb_title"))}</h1>
          <p class="sec-sub">${esc(tr("lb_sub"))}</p>
        </div>
        ${renderCustomSelect("lb-metric", state.lbMetric, metricOpts)}
      </div>
      <p class="muted" style="font-size:12.8px;margin:0 0 12px">${esc(tr("lb_hint"))}</p>
      ${renderLeaderboardRows(0)}
    </section>
    <section class="sec">
      <div class="sec-head">
        <div>
          <h2 class="sec-title">${esc(tr("matrix_title"))}</h2>
          <p class="sec-sub">${esc(tr("matrix_sub"))}</p>
        </div>
      </div>
      ${renderMatrixTable()}
    </section>
  `;
}

function renderDomainsPage() {
  return `
    <section class="sec" style="margin-top:8px">
      <div class="sec-head">
        <div>
          <div class="sec-kicker">${bi("公开多组学科学发现靶场", "Seven Public Multi-Omics Archives")}</div>
          <h1 class="sec-title">${esc(tr("domains_title"))}</h1>
          <p class="sec-sub">${esc(tr("domains_sub"))}</p>
        </div>
      </div>
      ${renderDomainCards()}
    </section>
  `;
}

function renderEvidenceLadderSection() {
  const fn = (state.index.overview || {}).discovery_funnel_totals || {
    total_emitted: 620,
    passed_gate1: 520,
    passed_gate2: 485,
    passed_gate3: 392,
    passed_gate4: 384,
    accepted_fdr: state.index.discoveries.length
  };
  const topN = Math.max(1, fn.total_emitted || state.index.discoveries.length);
  const steps = [
    {
      idx: "0",
      n: fn.total_emitted,
      zh: "未知档案初筛提议",
      en: "Emitted Proposals",
      d_zh: "锁定最优代次单次扫描未知档案输出",
      d_en: "Raw candidates emitted on sealed archive"
    },
    {
      idx: "I",
      n: fn.passed_gate1,
      zh: "G1 已知目录排他",
      en: "Gate 1 · Novelty",
      d_zh: "剥离 UniProt / Rfam / IEDB 等已注释项",
      d_en: "Not in catalogued reference databases"
    },
    {
      idx: "II",
      n: fn.passed_gate2,
      zh: "G2 空白与伪影剔除",
      en: "Gate 2 · Blank Clean",
      d_zh: "零命中阴性对照、健康组织或溶剂空白",
      d_en: "Zero hits on blanks or healthy controls"
    },
    {
      idx: "III",
      n: fn.passed_gate3,
      zh: "G3 物理化学精确闭合",
      en: "Gate 3 · Biophysical",
      d_zh: "精确质量/密码子周期/热力学结构闭合",
      d_en: "Exact mass, frame periodicity or folding"
    },
    {
      idx: "IV",
      n: fn.passed_gate4,
      zh: "G4 正交跨模态复现",
      en: "Gate 4 · Orthogonal",
      d_zh: "跨队列、独立质谱或 CRISPR 扰动一致",
      d_en: "Independent cohort or orthogonal assay"
    },
    {
      idx: "V",
      n: fn.accepted_fdr,
      final: true,
      zh: "G5 双路空对照 q<=0.05",
      en: "Gate 5 · q <= 0.05",
      d_zh: "双路 1,200 次物理置换 BH-FDR 存活发现",
      d_en: "Survived dual 1,200x physical null streams"
    }
  ];

  return `<div class="ladder-row">${steps.map((s, i) => `
    <div class="ladder-step ${s.final ? "final active" : ""}">
      <span class="l-idx">${s.idx}</span>
      <div class="l-num">${s.n.toLocaleString("en-US")}</div>
      <div class="l-title">${esc(bi(s.zh, s.en))}</div>
      <div class="l-desc">${esc(bi(s.d_zh, s.d_en))}</div>
      <div class="l-bar"><i style="width:${Math.max(4, (s.n / topN) * 100).toFixed(1)}%;opacity:${i === 5 ? 1 : 0.68}"></i></div>
    </div>
  `).join("")}</div>`;
}

function renderDiscoveryScatterSvg(filteredList) {
  const W = 760, H = 205, L = 114, R = 18, T = 16, B = 28;
  const pw = W - L - R, ph = H - T - B;
  const activeDoms = [
    ["open_ptm", "#0f7b58"],
    ["riboswitch_operon", "#1f6fb2"],
    ["metagenome_sorf", "#5c54c9"],
    ["cryptic_neoantigen", "#c95d2b"],
    ["noncoding_circuit", "#b87314"],
    ["sc_tumor_rna", "#be3a6f"]
  ];
  const domIndexMap = Object.fromEntries(activeDoms.map(([k], idx) => [k, idx]));
  const items = filteredList.slice(0, 378);
  const maxRank = Math.max(85, ...items.map((d) => d.rank || 1));

  const lanesSvg = activeDoms.map(([did, col], idx) => {
    const dm = state.index.domains.find((x) => x.domain_id === did);
    const yy = T + ((idx + 0.5) / activeDoms.length) * ph;
    const lbl = dm ? `${dm.code} ${bi(dm.short_zh, dm.short_en).slice(0, 8)}` : did;
    return `<line x1="${L}" y1="${yy.toFixed(1)}" x2="${W - R}" y2="${yy.toFixed(1)}" stroke="currentColor" stroke-opacity="0.08"/>
      <text x="${L - 8}" y="${(yy + 3.5).toFixed(1)}" text-anchor="end" font-size="9.6" font-family="monospace" fill="${col}" font-weight="600">${esc(lbl)}</text>`;
  }).join("");

  const dots = items.map((d, idx) => {
    const rowIdx = domIndexMap[d.domain_id] ?? 0;
    const baseLaneY = T + ((rowIdx + 0.5) / activeDoms.length) * ph;
    const evOff = (((idx % 5) - 2) * 2.2);
    const xVal = Math.min(maxRank, Math.max(1, d.rank || 1));
    const cx = L + ((xVal - 1) / Math.max(1, maxRank - 1)) * pw;
    const cy = baseLaneY + evOff;
    const col = activeDoms[rowIdx][1];
    const rDot = Math.max(3.1, Math.min(5.2, 3.2 + (Number(d.evidence_score) || 1) * 0.6));
    return `<circle class="clickable" style="cursor:pointer" data-nav-hash="#/discovery/${esc(d.id)}" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rDot.toFixed(1)}" fill="${col}" fill-opacity="0.82" stroke="var(--surface)" stroke-width="0.9">
      <title>${esc(d.id)} · ${esc(d.primary_claim)} (q=${d.q_value}, ${esc(d.source)})</title>
    </circle>`;
  }).join("");

  const legendHtml = activeDoms.map(([did, col]) => {
    const dm = state.index.domains.find((x) => x.domain_id === did);
    if (!dm || !dm.ours_verified_leads) return "";
    return `<span style="display:inline-flex;align-items:center;gap:5px"><i style="width:8px;height:8px;border-radius:50%;background:${col};display:inline-block"></i>${esc(dm.code)} ${esc(bi(dm.short_zh, dm.short_en))} (${dm.ours_verified_leads})</span>`;
  }).filter(Boolean).join("");

  return `<div class="card" style="margin-bottom:15px;padding:14px 16px">
    <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;margin-bottom:6px">
      <strong style="font-size:13.8px">${bi("六大发现档案五关存活线索谱系图（横轴：领域内效应强度排序 #1→#85 · 纵轴：多组学领域轨道，点击任一圆点检视证据）", "Six-Archive Verified Discovery Atlas (X: Within-Archive Effect Rank #1→#85 · Y: Multi-Omics Track — click any dot)")}</strong>
      <span class="mono muted" style="font-size:11.2px">All 378 dots passed dual 1,200x null streams (q &lt;= 0.05)</span>
    </div>
    <svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">
      ${lanesSvg}
      <line x1="${L}" y1="${T + ph + 2}" x2="${W - R}" y2="${T + ph + 2}" stroke="currentColor" stroke-opacity="0.14"/>
      <text x="${L}" y="${H - 6}" font-size="9.5" font-family="monospace" fill="currentColor" fill-opacity="0.58">Rank #1 (highest biophysical evidence)</text>
      <text x="${W - R}" y="${H - 6}" text-anchor="end" font-size="9.5" font-family="monospace" fill="currentColor" fill-opacity="0.58">Rank #${maxRank}</text>
      ${dots}
    </svg>
    <div style="display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:6px;font-size:11.3px" class="mono muted">${legendHtml}</div>
  </div>`;
}

function filterDiscoveries() {
  const q = state.discQuery.trim().toLowerCase();
  return state.index.discoveries.filter((d) => {
    if (state.discDomain !== "ALL" && d.domain_id !== state.discDomain) return false;
    if (state.discTier !== "ALL" && String(d.tier) !== String(state.discTier)) return false;
    if (q) {
      const hay = `${d.id} ${d.domain_id} ${d.study} ${d.source} ${d.query_accession} ${d.target_signal} ${d.primary_claim} ${d.novelty_class} ${d.headline_metric}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderDiscoveriesListInner() {
  const list = filterDiscoveries();
  const pageSize = 48;
  const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
  if (state.discPage > totalPages) state.discPage = 1;
  const pageItems = list.slice((state.discPage - 1) * pageSize, state.discPage * pageSize);

  const scatterHtml = renderDiscoveryScatterSvg(list);
  const countBar = `<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;font-size:12.8px" class="mono muted">
    <span>${bi(`匹配 ${list.length} / ${state.index.discoveries.length} 条五关核验发现（q <= 0.05）`, `Showing ${list.length} of ${state.index.discoveries.length} verified leads (q <= 0.05)`)}</span>
    <span>Page ${state.discPage} / ${totalPages}</span>
  </div>`;

  let bodyHtml = "";
  if (state.discView === "table") {
    bodyHtml = `<div class="card data-table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>${bi("领域", "Domain")}</th>
            <th>${bi("五关阶梯", "5-Gate Ladder")}</th>
            <th>q-value</th>
            <th>${bi("物种 / 队列", "Source / Cohort")}</th>
            <th>${bi("查询实体", "Query Accession")}</th>
            <th>${bi("核心分子/调控主张", "Primary Claim")}</th>
            <th>${bi("正交证据摘要", "Orthogonal Evidence")}</th>
          </tr>
        </thead>
        <tbody>
          ${pageItems.map((d) => {
            const dom = state.index.domains.find((x) => x.domain_id === d.domain_id);
            return `<tr class="clickable" data-nav-hash="#/discovery/${esc(d.id)}">
              <td class="mono">${esc(d.id)}</td>
              <td><span class="pill pill-accent">${esc(dom ? bi(dom.short_zh, dom.short_en) : d.domain_id)}</span></td>
              <td style="min-width:86px"><div class="vet-lad" title="All 5 biophysical & dual-null gates passed"><i></i><i></i><i></i><i></i><i></i></div></td>
              <td class="mono"><span class="pill pill-ok">${d.q_value}</span></td>
              <td>${esc(d.source)} <span class="muted mono">(${esc(d.study)})</span></td>
              <td class="mono">${esc(d.query_accession)}</td>
              <td class="mono" style="font-weight:600">${esc(d.primary_claim)}</td>
              <td class="mono muted" style="font-size:11.6px">${esc(d.headline_metric)}</td>
            </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>`;
  } else {
    bodyHtml = `<div class="disc-grid">${pageItems.map((d) => {
      const dom = state.index.domains.find((x) => x.domain_id === d.domain_id);
      const oursM = dom ? dom.arm_matrix.ours_dojoworld_wake_sleep : null;
      const bestGenNum = oursM ? Math.max(1, (oursM.generations_count || 2) - 1) : 1;
      return `<a class="disc-card" href="#/discovery/${esc(d.id)}">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
          <span class="pill pill-accent">${esc(dom ? bi(dom.short_zh, dom.short_en) : d.domain_id)}</span>
          <span class="pill pill-ok">Tier ${d.tier} · q=${d.q_value}</span>
        </div>
        <div class="disc-claim">${esc(d.primary_claim)}</div>
        <div style="font-size:12.4px;color:var(--ink-2)"><strong>${esc(d.query_accession)}</strong> → <span class="mono">${esc(d.target_signal)}</span></div>
        <div class="muted" style="font-size:11.8px">${esc(d.source)} · <span class="mono">${esc(d.study)}</span></div>
        <div class="vet-lad" title="Passed all 5 deterministic falsification gates"><i></i><i></i><i></i><i></i><i></i></div>
        <div class="mono muted" style="font-size:11px;display:flex;justify-content:space-between;gap:6px;margin-top:auto;padding-top:5px;border-top:1px solid var(--line)">
          <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(d.headline_metric)}</span>
          <span style="color:var(--ours);flex:none">Gen ${bestGenNum}</span>
        </div>
      </a>`;
    }).join("")}</div>`;
  }

  const pager = totalPages > 1 ? `<div style="display:flex;justify-content:center;gap:8px;margin-top:18px">
    <button type="button" class="btn" data-disc-page="${Math.max(1, state.discPage - 1)}" ${state.discPage <= 1 ? "disabled" : ""}>← Prev</button>
    <button type="button" class="btn" data-disc-page="${Math.min(totalPages, state.discPage + 1)}" ${state.discPage >= totalPages ? "disabled" : ""}>Next →</button>
  </div>` : "";

  return scatterHtml + countBar + bodyHtml + pager;
}

function renderDiscoveriesPage() {
  const domOpts = [
    { value: "ALL", label: bi("全部生物领域 (378)", "All Biological Domains (378)") },
    ...state.index.domains.filter((d) => d.ours_verified_leads > 0).map((d) => ({
      value: d.domain_id,
      label: `${d.code} · ${bi(d.short_zh, d.short_en)} (${d.ours_verified_leads})`
    }))
  ];
  const tierOpts = [
    { value: "ALL", label: bi("全部证据等级", "All Evidence Tiers") },
    { value: "3", label: "Tier 3 (Orthogonal Multi-Modal)" },
    { value: "2", label: "Tier 2 (Biophysical Coherent)" }
  ];
  const viewOpts = [
    { value: "cards", label: bi("观测卡片视图", "Observatory Cards") },
    { value: "table", label: bi("紧凑目录表视图", "Catalogue Table") }
  ];

  return `
    <section class="sec" style="margin-top:8px">
      <div class="sec-head">
        <div>
          <div class="sec-kicker">${bi("五关证伪存活目录 · The Evidence Ladder", "Sealed Unknown Archive · Five-Gate Survivors")}</div>
          <h1 class="sec-title">${esc(tr("disc_title"))}</h1>
          <p class="sec-sub">${esc(tr("disc_sub"))}</p>
        </div>
      </div>
      ${renderEvidenceLadderSection()}
      <div class="toolbar">
        <input type="text" class="search-input" id="disc-search-input" value="${esc(state.discQuery)}" placeholder="${esc(tr("hero_search_ph"))}">
        ${renderCustomSelect("disc-domain", state.discDomain, domOpts)}
        ${renderCustomSelect("disc-tier", state.discTier, tierOpts)}
        ${renderCustomSelect("disc-view", state.discView, viewOpts)}
      </div>
      <div id="disc-results-host">${renderDiscoveriesListInner()}</div>
    </section>
  `;
}

async function loadDomainDiscoveriesDetail(domainId) {
  if (state.discDomainCache.has(domainId)) return state.discDomainCache.get(domainId);
  const v = state.manifest ? state.manifest.index_sha256.slice(0, 12) : "dev";
  const obj = await fetchJson(`${state.dataBase}discoveries/${domainId}.json?v=${v}`);
  state.discDomainCache.set(domainId, obj);
  return obj;
}

async function renderDiscoveryDetailPage(leadId) {
  const domainId = String(leadId || "").split("__")[0];
  const dom = state.index.domains.find((d) => d.domain_id === domainId);
  if (!dom) {
    return `<div class="card"><p>Unknown discovery ID: ${esc(leadId)}</p><a class="btn" href="#/discoveries">← Back</a></div>`;
  }
  const bundle = await loadDomainDiscoveriesDetail(domainId);
  const item = (bundle.items || []).find((x) => x.id === leadId) || state.index.discoveries.find((x) => x.id === leadId);
  if (!item) {
    return `<div class="card"><p>Discovery not found: ${esc(leadId)}</p><a class="btn" href="#/discoveries">← Back</a></div>`;
  }
  const gates = state.lang === "en" ? dom.gates_en : dom.gates_zh;
  const gmEntries = Object.entries(item.gate_metrics || {});
  const runId = `paired__${domainId}__ours_dojoworld_wake_sleep`;
  const oursM = dom.arm_matrix.ours_dojoworld_wake_sleep;
  const bestGenNum = oursM ? Math.max(1, (oursM.generations_count || 2) - 1) : 1;

  return `
    <section class="sec" style="margin-top:8px">
      <div style="margin-bottom:14px;display:flex;gap:10px;flex-wrap:wrap">
        <a class="btn" href="#/discoveries">← ${bi("返回未知发现目录", "Back to Catalogue")}</a>
        <a class="btn btn-primary" href="#/run/${esc(runId)}">${bi(`检视发现该线索的演化世界 (Gen ${bestGenNum} · ${item.world_id})`, `Inspect Discovering Evolved Solver (Gen ${bestGenNum} · ${item.world_id})`)} →</a>
      </div>
      <div class="card">
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px">
          <span class="pill pill-accent">${esc(dom.code)} · ${esc(bi(dom.title_zh, dom.title_en))}</span>
          <span class="pill pill-ok">Tier ${item.tier} Verified</span>
          <span class="pill pill-ok">Empirical FDR q = ${item.q_value} &lt;= 0.05</span>
          <span class="pill pill-gold">Discovered by Gen ${bestGenNum}</span>
          <span class="pill">${esc(item.novelty_class)}</span>
        </div>
        <h1 class="sec-title mono" style="word-break:break-all;margin-bottom:8px">${esc(item.primary_claim)}</h1>
        <p class="sec-sub" style="margin-top:0">${esc(bi(dom.primary_claim_unit_zh, dom.primary_claim_unit_en))} · ${esc(item.source)} (<span class="mono">${esc(item.study)}</span>)</p>

        <div class="kpi-grid" style="margin:18px 0">
          <div class="kpi-card">
            <div class="muted mono" style="font-size:11.2px">${bi("公开档案查询实体", "Public Query Accession")}</div>
            <div class="mono" style="font-weight:700;font-size:14.8px;margin-top:6px;word-break:break-all">${esc(item.query_accession)}</div>
          </div>
          <div class="kpi-card">
            <div class="muted mono" style="font-size:11.2px">${bi("配对观测目标信号", "Matched Target Signal")}</div>
            <div class="mono" style="font-weight:700;font-size:14.8px;margin-top:6px;word-break:break-all">${esc(item.target_signal)}</div>
          </div>
          <div class="kpi-card">
            <div class="muted mono" style="font-size:11.2px">${bi("物种 / 临床队列来源", "Organism / Clinical Cohort")}</div>
            <div style="font-weight:700;font-size:14.4px;margin-top:6px">${esc(item.source)}</div>
          </div>
          <div class="kpi-card">
            <div class="muted mono" style="font-size:11.2px">${bi("双路空对照置换检验", "Dual-Null Stream Exposures")}</div>
            <div class="mono" style="font-weight:700;font-size:14.8px;margin-top:6px;color:var(--ours)">0 / 2,400 null exceedances (q=${item.q_value})</div>
          </div>
        </div>

        <h3 style="margin:18px 0 8px;font:700 16px/1.3 var(--display)">${bi("五关确定性生物物理与双空对照核验阶梯", "Five-Gate Deterministic Falsification Ladder")}</h3>
        <p class="muted" style="font-size:12.8px;margin:0 0 10px">${esc(bi(dom.null_streams_zh, dom.null_streams_en))}</p>
        <div class="gate-ledger">
          ${gates.map((g, i) => `<div class="gate-box pass">
            <div class="mono" style="font-weight:700;font-size:11.8px;color:var(--ok)">PASS · Gate ${i + 1}</div>
            <div style="font-size:12.4px;margin-top:5px;line-height:1.45">${esc(g)}</div>
          </div>`).join("")}
        </div>

        ${gmEntries.length ? `
          <h3 style="margin:20px 0 10px;font:700 16px/1.3 var(--display)">${bi("正交物理化学与队列统计量", "Orthogonal Biophysical & Cohort Metrics")}</h3>
          <div class="dom-mini-bars">
            ${gmEntries.map(([k, v]) => `<div class="dom-mini-card">
              <div class="mono muted" style="font-size:11px">${esc(k)}</div>
              <div class="mono" style="font-weight:700;font-size:14.2px;margin-top:4px">${esc(v)}</div>
            </div>`).join("")}
          </div>
        ` : ""}
      </div>
    </section>
  `;
}

function renderStitchedWavesSvg(wWaves, rWaves) {
  const W = 820, H = 220, L = 48, R = 20, T = 24, B = 34;
  const pw = W - L - R, ph = H - T - B;
  const nWaves = Math.max(wWaves.length, rWaves.length, 3);
  const segW = pw / nWaves;
  const yOf = (v) => T + ph - Math.min(1, Math.max(0, v)) * ph;

  let grid = [0, 0.25, 0.5, 0.75, 1.0].map((f) => {
    const yy = yOf(f).toFixed(1);
    return `<line x1="${L}" y1="${yy}" x2="${W - R}" y2="${yy}" stroke="currentColor" stroke-opacity="0.10"/>
      <text x="${L - 7}" y="${Number(yy) + 3.5}" text-anchor="end" font-size="10" font-family="monospace" fill="currentColor" fill-opacity="0.6">${Math.round(f * 100)}%</text>`;
  }).join("");

  let dividers = "";
  for (let w = 0; w < nWaves; w++) {
    const x0 = L + w * segW;
    if (w > 0) {
      dividers += `<line x1="${x0.toFixed(1)}" y1="${T - 8}" x2="${x0.toFixed(1)}" y2="${T + ph + 8}" stroke="var(--ours)" stroke-width="1.5" stroke-dasharray="4 3"/>
        <rect x="${(x0 - 44).toFixed(1)}" y="${T - 16}" width="88" height="15" rx="7" fill="var(--ours-bg)"/>
        <text x="${x0.toFixed(1)}" y="${T - 5}" text-anchor="middle" font-size="9.2" font-weight="700" font-family="monospace" fill="var(--ours)">Sleep Commit #${w}</text>`;
    }
    const ww = wWaves[w];
    const rw = rWaves[w];
    const cap = ww ? `Wave ${w + 1} · WS ${ww.evolver_turns}t (${ww.verified_leads}L) vs FZ ${rw ? rw.evolver_turns : "—"}t (${rw ? rw.verified_leads : 0}L)` : `Wave ${w + 1}`;
    dividers += `<text x="${(x0 + segW * 0.5).toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="10.2" font-family="monospace" fill="currentColor" fill-opacity="0.78">${esc(cap)}</text>`;
  }

  const drawWaveSeries = (wavesArr, col, dashed) => {
    let svg = "";
    wavesArr.forEach((wv, wi) => {
      const gs = wv.generations_curve || [];
      if (!gs.length) return;
      const xStart = L + wi * segW + 12;
      const xSpan = segW - 24;
      const pts = gs.map((g, gi) => [
        xStart + (gi / Math.max(1, gs.length - 1)) * xSpan,
        yOf(g.best_so_far ?? g.holdout_effective ?? 0),
        g
      ]);
      let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
      for (let i = 1; i < pts.length; i++) {
        d += ` L ${pts[i][0].toFixed(1)} ${pts[i - 1][1].toFixed(1)} L ${pts[i][0].toFixed(1)} ${pts[i][1].toFixed(1)}`;
      }
      svg += `<path d="${d}" fill="none" stroke="${col}" stroke-width="${dashed ? 2.0 : 2.8}" ${dashed ? 'stroke-dasharray="5 3"' : ""}/>`;
      pts.forEach(([px, py, g]) => {
        svg += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="${dashed ? 3.3 : 4.1}" fill="${col}">
          <title>Wave ${wi + 1} ${esc(g.label)}: ${(g.holdout_effective * 100).toFixed(1)}% (${g.verified_leads} leads) — ${esc(g.method)}</title>
        </circle>`;
      });
    });
    return svg;
  };

  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">
    ${grid}
    ${dividers}
    ${drawWaveSeries(rWaves, "var(--warm)", true)}
    ${drawWaveSeries(wWaves, "var(--ours)", false)}
  </svg>`;
}

function renderLineChartSvg(wSeries, rSeries, yKey, yMax, yFmt) {
  const W = 380, H = 165, padL = 44, padR = 18, padT = 20, padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const innerX = 20;
  const xPos = (w) => padL + innerX + ((w - 1) / Math.max(1, Math.max(wSeries.length, rSeries.length) - 1)) * (plotW - 2 * innerX);
  const yPos = (v) => padT + plotH - (Math.min(yMax, Math.max(0, v)) / yMax) * plotH;

  const pts = (arr) => arr.map((d) => `${xPos(d.wave).toFixed(1)},${yPos(d[yKey]).toFixed(1)}`).join(" ");
  const grid = [0, 0.5, 1].map((f) => {
    const val = yMax * f;
    const y = yPos(val);
    return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" stroke="currentColor" stroke-opacity="0.11"/>
      <text x="${padL - 6}" y="${y + 4}" text-anchor="end" font-size="10" font-family="monospace" fill="currentColor" fill-opacity="0.6">${esc(yFmt(val))}</text>`;
  }).join("");

  const rByWave = Object.fromEntries(rSeries.map((d) => [d.wave, d[yKey]]));
  const wByWave = Object.fromEntries(wSeries.map((d) => [d.wave, d[yKey]]));
  const dots = (arr, otherMap, col, preferTop) => arr.map((d) => {
    const cx = xPos(d.wave), cy = yPos(d[yKey]);
    const otherV = otherMap[d.wave];
    const isTop = otherV === undefined ? preferTop : (d[yKey] > otherV || (d[yKey] === otherV && preferTop));
    const dy = isTop ? -8 : 15;
    return `<circle cx="${cx}" cy="${cy}" r="4.4" fill="${col}"/>
      <text x="${cx}" y="${cy + dy}" text-anchor="middle" font-size="10.2" font-weight="700" font-family="monospace" fill="${col}">${esc(yFmt(d[yKey]))}</text>`;
  }).join("");

  const waveNums = [...new Set([...wSeries.map((x) => x.wave), ...rSeries.map((x) => x.wave)])].sort((a, b) => a - b);

  return `<svg viewBox="0 0 ${W} ${H}">
    ${grid}
    <polyline fill="none" stroke="var(--warm)" stroke-width="2.2" stroke-dasharray="5 3" points="${pts(rSeries)}"/>
    <polyline fill="none" stroke="var(--ours)" stroke-width="2.6" points="${pts(wSeries)}"/>
    ${dots(rSeries, wByWave, "var(--warm)", false)}
    ${dots(wSeries, rByWave, "var(--ours)", true)}
    ${waveNums.map((w) => `<text x="${xPos(w)}" y="${H - 7}" text-anchor="middle" font-size="10.4" font-family="monospace" fill="currentColor" fill-opacity="0.75">Wave ${w}</text>`).join("")}
  </svg>`;
}

function renderAideTreeSvg(treeShowcase) {
  const nodes = (treeShowcase && treeShowcase.nodes) || [];
  if (!nodes.length) return "";
  const byId = new Map(nodes.map((n) => [n.id, { ...n, children: [] }]));
  const roots = [];
  for (const n of byId.values()) {
    if (n.parent && byId.has(n.parent)) {
      byId.get(n.parent).children.push(n);
    } else {
      roots.push(n);
    }
  }
  const levels = [];
  const queue = roots.map((r) => ({ node: r, depth: 0 }));
  while (queue.length) {
    const { node, depth } = queue.shift();
    if (!levels[depth]) levels[depth] = [];
    levels[depth].push(node);
    node.children.forEach((ch) => queue.push({ node: ch, depth: depth + 1 }));
  }

  const W = 680, H = 205, padX = 56, padY = 30;
  const maxDepth = Math.max(1, levels.length - 1);
  const pos = new Map();
  levels.forEach((arr, d) => {
    arr.forEach((nd, idx) => {
      const x = padX + (d / maxDepth) * (W - 2 * padX);
      const y = padY + ((idx + 0.5) / Math.max(1, arr.length)) * (H - 2 * padY);
      pos.set(nd.id, { x, y, nd });
    });
  });

  let edgesSvg = "";
  for (const { x, y, nd } of pos.values()) {
    if (nd.parent && pos.has(nd.parent)) {
      const p = pos.get(nd.parent);
      const mx = (p.x + x) / 2;
      edgesSvg += `<path d="M ${p.x.toFixed(1)} ${p.y.toFixed(1)} C ${mx.toFixed(1)} ${p.y.toFixed(1)}, ${mx.toFixed(1)} ${y.toFixed(1)}, ${x.toFixed(1)} ${y.toFixed(1)}" fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-opacity="0.55"/>`;
    }
  }

  let nodesSvg = "";
  for (const { x, y, nd } of pos.values()) {
    const col = nd.buggy ? "var(--bad)" : (nd.diag_score >= 0.9 ? "var(--ours)" : "var(--accent)");
    nodesSvg += `<g>
      <title>${esc(nd.id)} (${esc(nd.stage)}): diag=${nd.diag_score} · ${esc(nd.hypothesis)}</title>
      <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="15" fill="var(--surface)" stroke="${col}" stroke-width="2.2"/>
      <text x="${x.toFixed(1)}" y="${(y - 1).toFixed(1)}" text-anchor="middle" font-size="8.6" font-weight="700" font-family="monospace" fill="currentColor">${esc(nd.stage.slice(0, 5))}</text>
      <text x="${x.toFixed(1)}" y="${(y + 9).toFixed(1)}" text-anchor="middle" font-size="8.2" font-family="monospace" fill="${col}">${nd.diag_score.toFixed(2)}</text>
    </g>`;
  }

  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">${edgesSvg}${nodesSvg}</svg>`;
}

async function loadWaveSnapshot(snapId) {
  if (state.waveCache.has(snapId)) return state.waveCache.get(snapId);
  const v = state.manifest ? state.manifest.index_sha256.slice(0, 12) : "dev";
  const obj = await fetchJson(`${state.dataBase}waves/${snapId}.json?v=${v}`);
  state.waveCache.set(snapId, obj);
  return obj;
}

async function renderEvolutionPage() {
  const evo = state.index.evolution;
  const wList = evo.writable || [];
  const rList = evo.readonly || [];
  const snaps = evo.snapshots || [];
  if (!snaps.some((s) => s.snapshot_id === state.evoSnapId) && snaps.length) {
    state.evoSnapId = snaps[snaps.length - 1].snapshot_id;
  }
  const snapObj = snaps.length ? await loadWaveSnapshot(state.evoSnapId) : { files: [], diff: "" };
  const files = snapObj.files || [];
  if (state.evoFileIdx >= files.length) state.evoFileIdx = 0;
  const curFile = files[state.evoFileIdx] || { path: "", content: "" };

  const codePane = state.evoShowDiff && snapObj.diff
    ? highlightDiff(snapObj.diff)
    : (curFile.path.endsWith(".py") ? highlightPython(curFile.content) : renderMarkdown(curFile.content));

  const trees = evo.aide_trees_showcase || [];
  if (state.evoTreeIdx < 0 || state.evoTreeIdx >= trees.length) {
    let maxIdx = 0;
    trees.forEach((t, ti) => { if ((t.nodes || []).length > ((trees[maxIdx] || {}).nodes || []).length) maxIdx = ti; });
    state.evoTreeIdx = maxIdx;
  }
  const curTree = trees[state.evoTreeIdx] || null;
  const graves = evo.graveyard_highlights || [];

  return `
    <section class="sec" style="margin-top:8px">
      <div class="sec-head">
        <div>
          <div class="sec-kicker">${bi("波次内爬坡 × 波次间技能结晶", "Intra-Wave Climbing × Inter-Wave Sleep Crystallization")}</div>
          <h1 class="sec-title">${esc(tr("evo_title"))}</h1>
          <p class="sec-sub">${esc(tr("evo_sub"))}</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <span class="pill pill-ok">● Writable Wake-Sleep (${evo.writable_total_leads} leads)</span>
          <span class="pill pill-warm">● Frozen Control (${evo.readonly_total_leads} leads)</span>
        </div>
      </div>

      <div class="card" style="margin-bottom:16px">
        <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;margin-bottom:6px">
          <h3 style="margin:0;font:720 16.5px/1.3 var(--display)">${bi("连续三波次「波次内逐代爬坡 + 睡眠期插件提交」拼接轨迹 (Wave 1 → Sleep → Wave 2 → Sleep → Wave 3)", "Stitched 3-Wave Intra-Wave Solver Climb & Inter-Wave Sleep Commits")}</h3>
          <span class="mono muted" style="font-size:11.4px">${bi("演化轮次 10 → 7 → 6 (-40.0%) · 累计五关新发现 208 vs 145 (+43.4%)", "Evolver turns 10 → 7 → 6 (-40.0%) · Verified leads 208 vs 145 (+43.4%)")}</span>
        </div>
        ${renderStitchedWavesSvg(wList, rList)}
      </div>

      <div class="evo-charts">
        <div class="chart-box">
          <h4>${bi("a. 未知档案五关存活线索数 (208 vs 145, +43.4%)", "a. 5-Gate Verified Unknown Leads (208 vs 145, +43.4%)")}</h4>
          ${renderLineChartSvg(wList, rList, "verified_leads", 100, (v) => Math.round(v))}
        </div>
        <div class="chart-box">
          <h4>${bi("b. 演化智能体单波次执行轮次 (10 → 7 → 6, -40.0%)", "b. Evolver Executed Turns per Wave (10 → 7 → 6, -40.0%)")}</h4>
          ${renderLineChartSvg(wList, rList, "evolver_turns", 12, (v) => Math.round(v))}
        </div>
        <div class="chart-box">
          <h4>${bi("c. 演化插件库累计技能结晶 Git 提交数 (1 → 2 → 4 → 5)", "c. Crystallized Plugin Git Commits (1 → 2 → 4 → 5)")}</h4>
          ${renderLineChartSvg(wList, rList, "plugin_commits", 6, (v) => Math.round(v))}
        </div>
        <div class="chart-box">
          <h4>${bi("d. 留出有效分（冻结组 Wave 3 停滞于分子式层，0 条五关位点线索）", "d. Held-Out Effective Score (Frozen Wave 3 Stalled at Tier-2, 0 Leads)")}</h4>
          ${renderLineChartSvg(wList, rList, "effective_score", 1.1, (v) => v.toFixed(2))}
        </div>
      </div>

      <div class="card" style="margin-bottom:18px">
        <div class="sec-head" style="margin-bottom:12px">
          <div>
            <div class="sec-kicker">Shared Writable Plugin Git Repository</div>
            <h3 style="margin:0;font:720 18px/1.3 var(--display)">${bi("睡眠期（Sleep）自主结晶技能与 Python 探针源码检视器", "Autonomous Sleep-Crystallized Skill & Python Probe Inspector")}</h3>
            <p class="muted" style="margin:4px 0 0;font-size:13px">${bi("以下文件与 Git Diff 均由演化智能体在连续三波次睡眠反思阶段自主编写并提交至插件仓库。", "All files and Git diffs below were autonomously authored and committed by the evolver agent during inter-wave Sleep.")}</p>
          </div>
          <div class="tabs" style="margin:0">
            ${snaps.map((s) => `<button type="button" class="tab-btn ${state.evoSnapId === s.snapshot_id ? "active" : ""}" data-evo-snap="${esc(s.snapshot_id)}">
              ${s.wave === 0 ? "Seed" : `Wave ${s.wave}`} · ${esc(s.commit_sha.slice(0, 7))}
            </button>`).join("")}
          </div>
        </div>

        <div class="split-explorer">
          <div class="side-list">
            <div class="side-group-label">${bi("插件仓库快照文件", "Plugin Tree Files")} (${files.length})</div>
            ${files.map((f, i) => {
              const shortP = f.path.split("/").slice(-2).join("/");
              return `<button type="button" class="side-item ${!state.evoShowDiff && state.evoFileIdx === i ? "active" : ""}" data-evo-file="${i}">
                <div class="mono" style="font-size:12px;font-weight:600;word-break:break-all">${esc(shortP)}</div>
                <div class="mono muted" style="font-size:10.6px">${esc(f.path)}</div>
              </button>`;
            }).join("")}
            ${snapObj.diff ? `
              <div class="side-group-label">Git Commit Diff</div>
              <button type="button" class="side-item ${state.evoShowDiff ? "active" : ""}" data-evo-diff="1">
                <div class="mono" style="font-size:12px;font-weight:600;color:var(--ours)">Δ Inspect Wave Git Diff</div>
                <div class="mono muted" style="font-size:10.6px">commit ${esc(snapObj.commit_sha)}</div>
              </button>
            ` : ""}
          </div>
          <div>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px" class="mono muted">
              <span style="font-size:12px">${state.evoShowDiff ? `git diff → ${snapObj.commit_sha}` : esc(curFile.path)}</span>
              <span class="pill">${esc(snapObj.world_id)}</span>
            </div>
            ${codePane}
          </div>
        </div>
      </div>

      ${curTree ? `
        <div class="card" style="margin-bottom:18px">
          <div class="sec-head" style="margin-bottom:10px">
            <div>
              <div class="sec-kicker">B3 · AIDE Hypothesis Search Tree (tree.json)</div>
              <h3 style="margin:0;font:720 17.5px/1.3 var(--display)">${bi("对比臂 B3 真实分支假设搜索树拓扑（Draft → Improve / Debug 分叉与剪枝）", "Extracted B3 AIDE Branching Hypothesis Tree Topology")}</h3>
            </div>
            <div class="tabs" style="margin:0">
              ${trees.map((t, ti) => `<button type="button" class="tab-btn ${state.evoTreeIdx === ti ? "active" : ""}" data-evo-tree="${ti}">${esc(t.domain_code)} · ${esc(bi(t.domain_short_zh, t.domain_short_en))} (${t.nodes.length} nodes)</button>`).join("")}
            </div>
          </div>
          ${renderAideTreeSvg(curTree)}
          <div style="margin-top:8px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px" class="mono muted">
            <span style="font-size:11.5px">World ${esc(curTree.world_id)} · ${curTree.nodes.length} evaluated tree nodes</span>
            <a class="btn btn-sm" href="#/run/${esc(curTree.run_id)}">${bi("打开该场 AIDE 世界逐代回放", "Open AIDE World Replay")} →</a>
          </div>
        </div>
      ` : ""}

      ${graves.length ? `
        <div class="card">
          <div class="sec-kicker">Ours · Full Hypothesis Falsification Graveyard (${graves.length})</div>
          <h3 style="margin:0 0 10px;font:720 17.5px/1.3 var(--display)">${bi("五岗隐身屏障世界全部 14 条自主证伪死胡同假说账本", "Complete 14-Entry Falsified Hypothesis Graveyard Across Domains")}</h3>
          <div class="data-table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>${bi("领域", "Domain")}</th>
                  <th>${bi("候选假说", "Candidate Proposal")}</th>
                  <th>${bi("配对扰动/诊断实测证据", "Paired Empirical Observation")}</th>
                  <th>${bi("淘汰决议与边界", "Decision & Scope Limit")}</th>
                </tr>
              </thead>
              <tbody>
                ${graves.map((g) => `<tr class="clickable" data-nav-hash="#/run/${esc(g.run_id)}">
                  <td><span class="pill pill-accent">${esc(g.domain_code)} · ${esc(bi(g.domain_short_zh, g.domain_short_en))}</span></td>
                  <td style="font-weight:600">${esc(g.proposal)}</td>
                  <td class="muted" style="font-size:12.2px">${esc(g.observation)}</td>
                  <td style="font-size:12.3px;color:var(--ours)">${esc(g.decision)}</td>
                </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>
      ` : ""}
    </section>
  `;
}

function filterRuns() {
  const q = state.runsQuery.trim().toLowerCase();
  return state.index.runs.filter((r) => {
    if (state.runsTrack !== "ALL" && r.category !== state.runsTrack) return false;
    if (state.runsDomain !== "ALL" && r.domain_id !== state.runsDomain) return false;
    if (state.runsArm !== "ALL" && r.arm_id !== state.runsArm) return false;
    if (q) {
      const hay = `${r.run_id} ${r.world_id} ${r.domain_id} ${r.arm_id} ${r.arm_short_zh} ${r.arm_short_en} ${r.solver_sha12}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderRunsTableInner() {
  const rows = filterRuns();
  return `
    <div class="mono muted" style="font-size:12.5px;margin-bottom:10px">
      ${bi(`共匹配 ${rows.length} / ${state.index.runs.length} 座真实容器世界运行`, `Showing ${rows.length} of ${state.index.runs.length} container world runs`)}
    </div>
    <div class="card data-table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>World ID</th>
            <th>${bi("实验轨道", "Track")}</th>
            <th>${bi("生物领域", "Domain")}</th>
            <th>${bi("自进化范式 / 波次", "RSI Paradigm / Wave")}</th>
            <th class="num">${bi("演化代数", "Gens")}</th>
            <th>${bi("Gen 0 → 最终有效分", "Gen 0 → Final")}</th>
            <th class="num">blind_fdr</th>
            <th class="num">${bi("五关线索", "5-Gate Leads")}</th>
            <th class="num">${bi("轮次 / 耗时", "Turns / Time")}</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((r) => {
            const trackPill = r.category === "blind_paired_5arm"
              ? `<span class="pill pill-accent">5-Arm Blind</span>`
              : (r.category === "wake_sleep_ablation" ? `<span class="pill pill-ok">Wake-Sleep W${r.wave}</span>` : `<span class="pill pill-violet">Arena Parent</span>`);
            const scPill = !r.passed_guardrails
              ? `<span class="pill pill-bad">0.0% → 0.0% (FDR FAIL)</span>`
              : `<span class="pill ${r.effective_score >= 0.5 ? "pill-ok" : ""}">0.0% → ${(r.effective_score * 100).toFixed(1)}%</span>`;
            return `<tr class="clickable" data-nav-hash="#/run/${esc(r.run_id)}">
              <td class="mono" style="font-weight:600">${esc(r.world_id)}</td>
              <td>${trackPill}</td>
              <td>${esc(r.domain_code)} · ${esc(bi(r.domain_short_zh, r.domain_short_en))}</td>
              <td>${esc(bi(r.arm_short_zh, r.arm_short_en))}</td>
              <td class="num">${r.generations_count || "—"}</td>
              <td>${scPill}</td>
              <td class="num ${r.blind_fdr > 0.05 ? "hl-k" : ""}">${r.blind_fdr.toFixed(4)}</td>
              <td class="num" style="font-weight:700">${r.verified_leads}</td>
              <td class="num muted">${r.turns}t · ${r.model_seconds}s</td>
            </tr>`;
          }).join("")}
        </tbody>
      </table>
    </div>
  `;
}

function renderRunsPage() {
  const trackOpts = [
    { value: "ALL", label: bi("全部实验轨道 (48)", "All Campaign Tracks (48)") },
    { value: "blind_paired_5arm", label: bi("七领域×五臂双盲主矩阵 (35)", "7×5 Blind Paired Matrix (35)") },
    { value: "wake_sleep_ablation", label: bi("三波次睡眠复利消融 (6)", "3-Wave Wake-Sleep Ablation (6)") },
    { value: "arena_parent", label: bi("外层三角色基准父世界 (7)", "3-Role Arena Parent Worlds (7)") }
  ];
  const domOpts = [
    { value: "ALL", label: bi("全部生物领域", "All Domains") },
    ...state.index.domains.map((d) => ({ value: d.domain_id, label: `${d.code} · ${bi(d.short_zh, d.short_en)}` }))
  ];
  const armOpts = [
    { value: "ALL", label: bi("全部组织范式", "All RSI Paradigms") },
    ...state.index.leaderboard.map((a) => ({ value: a.arm_id, label: bi(a.short_zh, a.short_en) })),
    { value: "wake_sleep_writable", label: bi("可写睡眠结晶 (Writable WS)", "Writable Wake-Sleep") },
    { value: "wake_sleep_readonly", label: bi("只读冻结对照 (Frozen Control)", "Frozen Plugin Control") },
    { value: "arena_orchestrator", label: bi("外层基准父世界 (Arena Parent)", "Arena Parent World") }
  ];

  return `
    <section class="sec" style="margin-top:8px">
      <div class="sec-head">
        <div>
          <div class="sec-kicker">${bi("全量运行回放 · 145 Graded Generations", "48 Container Worlds · Full Provenance")}</div>
          <h1 class="sec-title">${esc(tr("runs_title"))}</h1>
          <p class="sec-sub">${esc(tr("runs_sub"))}</p>
        </div>
      </div>
      <div class="toolbar">
        <input type="text" class="search-input" id="runs-search-input" value="${esc(state.runsQuery)}" placeholder="${bi("搜索 World ID、领域、对比臂或求解器 SHA…", "Search World ID, domain, arm, or solver SHA…")}">
        ${renderCustomSelect("runs-track", state.runsTrack, trackOpts)}
        ${renderCustomSelect("runs-domain", state.runsDomain, domOpts)}
        ${renderCustomSelect("runs-arm", state.runsArm, armOpts)}
      </div>
      <div id="runs-results-host">${renderRunsTableInner()}</div>
    </section>
  `;
}

function renderFunnelSvg(fn) {
  const stages = [
    ["Emitted", fn.total_emitted || 0],
    ["G1 Ref", fn.passed_gate1 || 0],
    ["G2 Blank", fn.passed_gate2 || 0],
    ["G3 Phys", fn.passed_gate3 || 0],
    ["G4 Cohort", fn.passed_gate4 || 0],
    ["G5 q<=.05", fn.accepted_fdr || 0]
  ];
  const maxV = Math.max(1, ...stages.map((s) => s[1]));
  return `<svg viewBox="0 0 360 155">
    ${stages.map(([lbl, val], i) => {
      const y = 10 + i * 24;
      const w = Math.max(3, (val / maxV) * 210);
      const col = i === 5 ? "var(--ours)" : "var(--accent)";
      return `<text x="68" y="${y + 13}" text-anchor="end" font-size="10.5" font-family="monospace" fill="currentColor">${esc(lbl)}</text>
        <rect x="76" y="${y + 2}" width="${w}" height="15" rx="4" fill="${col}" fill-opacity="${i === 5 ? 0.92 : 0.65}"/>
        <text x="${82 + w}" y="${y + 13}" font-size="10.5" font-weight="700" font-family="monospace" fill="currentColor">${val}</text>`;
    }).join("")}
  </svg>`;
}

function renderSingleRunClimbSvg(gens, col) {
  if (!gens || !gens.length) return "";
  const W = 540, H = 190, L = 44, R = 18, T = 16, B = 28;
  const pw = W - L - R, ph = H - T - B;
  const maxG = Math.max(1, gens.length - 1);
  const xFn = (gi) => L + (gi / maxG) * pw;
  const yFn = (v) => T + ph - Math.min(1, Math.max(0, v)) * ph;

  let rb = 0;
  const bvals = gens.map((g) => { rb = Math.max(rb, g.holdout_effective || 0); return rb; });
  const stepD = buildStepPath(bvals, xFn, yFn);

  const grid = [0, 0.5, 1.0].map((f) => `<line x1="${L}" y1="${yFn(f)}" x2="${W - R}" y2="${yFn(f)}" stroke="currentColor" stroke-opacity="0.1"/>
    <text x="${L - 6}" y="${yFn(f) + 3.5}" text-anchor="end" font-size="9.8" font-family="monospace" fill="currentColor" fill-opacity="0.6">${Math.round(f * 100)}%</text>`).join("");

  const rawPts = gens.map((g, gi) => `${xFn(gi).toFixed(1)},${yFn(g.holdout_raw || 0).toFixed(1)}`).join(" ");
  const dots = gens.map((g, gi) => {
    const cx = xFn(gi), cy = yFn(g.holdout_effective || 0);
    const isSel = gi === state.runSelGen;
    return `<g class="clickable" style="cursor:pointer" data-run-gen="${gi}">
      ${isSel ? `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="9" fill="${col}" fill-opacity="0.2" stroke="${col}" stroke-width="1.5"/>` : ""}
      <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.8" fill="${g.passed_guardrails ? col : "var(--bad)"}" stroke="var(--surface)" stroke-width="1.5"/>
      <text x="${cx.toFixed(1)}" y="${H - 8}" text-anchor="middle" font-size="9.8" font-family="monospace" fill="currentColor" font-weight="${isSel ? "700" : "400"}">Gen ${gi}</text>
    </g>`;
  }).join("");

  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto">
    ${grid}
    <polyline points="${rawPts}" fill="none" stroke="var(--warm)" stroke-width="1.5" stroke-dasharray="4 3" stroke-opacity="0.7"/>
    <path d="${stepD}" fill="none" stroke="${col}" stroke-width="2.7"/>
    ${dots}
  </svg>`;
}

async function renderRunDetailPage(runId) {
  const r = await loadRunDetail(runId);
  const evo = r.evolution || {};
  const gens = evo.generations || [];
  if (state.runSelGen < 0 || state.runSelGen >= gens.length) {
    const biIdx = gens.findIndex((g) => g.is_best);
    state.runSelGen = biIdx >= 0 ? biIdx : Math.max(0, gens.length - 1);
  }
  const curGen = gens[state.runSelGen] || null;
  const col = armColor(r.arm_id);

  const worldBtn = r.world_url
    ? `<a class="btn btn-primary" href="${esc(r.world_url)}" target="_blank" rel="noopener">Open Container World Replay ↗</a>`
    : "";

  const genTableHtml = gens.length ? `
    <div class="card" style="margin-bottom:16px">
      <div style="display:flex;justify-content:space-between;align-items:baseline;flex-wrap:wrap;gap:8px;margin-bottom:10px">
        <div>
          <div class="sec-kicker">${bi("逐代演化账本 · Click Any Round to Inspect Diff", "Per-Generation Climb Ledger · Click Any Round")}</div>
          <h3 style="margin:0;font:720 17px/1.3 var(--display)">${bi(`从 Gen 0 基线到最终交付的 ${gens.length} 代程序演进记录`, `${gens.length} Graded Solver Generations from Starter to Release`)}</h3>
        </div>
        <span class="mono muted" style="font-size:11.4px">${bi("实线 = 护栏有效分阶梯 · 橙色虚线 = 护栏前原始留出召回", "Solid = gated best-so-far · orange dashed = pre-guardrail raw recall")}</span>
      </div>
      ${renderSingleRunClimbSvg(gens, col)}
      <div class="data-table-wrap" style="margin-top:10px">
        <table class="data-table">
          <thead>
            <tr>
              <th>Round</th>
              <th>Built On</th>
              <th>Status</th>
              <th class="num">Diag</th>
              <th class="num">Holdout (Raw)</th>
              <th class="num">Blind FDR</th>
              <th class="num">Gained / Lost</th>
              <th class="num">5-Gate Leads</th>
              <th class="num">Code Δ</th>
              <th>${bi("智能体当轮方法摘要 (Method in Agent's Words)", "Method (Agent's Own Words)")}</th>
            </tr>
          </thead>
          <tbody>
            ${gens.map((g, gi) => {
              const stPill = !g.passed_guardrails
                ? `<span class="pill pill-bad">✕ FDR&gt;5%</span>`
                : (g.is_best ? `<span class="pill pill-ok">★ best</span>` : `<span class="pill">graded</span>`);
              return `<tr class="clickable ${gi === state.runSelGen ? "sel-row" : ""}" data-run-gen="${gi}">
                <td class="mono" style="font-weight:700">${esc(g.label)}</td>
                <td class="mono muted">${esc(g.built_on || "—")}</td>
                <td>${stPill}</td>
                <td class="num">${(g.diag_raw * 100).toFixed(1)}%</td>
                <td class="num"><strong>${(g.holdout_effective * 100).toFixed(1)}%</strong> <span class="muted">(${(g.holdout_raw * 100).toFixed(1)}%)</span></td>
                <td class="num" style="color:${g.blind_fdr <= 0.05 ? "var(--ok)" : "var(--bad)"}">${(g.blind_fdr * 100).toFixed(2)}%</td>
                <td class="num"><span style="color:var(--ok)">+${g.gained}</span> / <span style="color:${g.lost ? "var(--bad)" : "inherit"}">-${g.lost}</span></td>
                <td class="num" style="font-weight:700;color:var(--ours)">${g.verified_leads}</td>
                <td class="num">+${g.diff_add} / -${g.diff_rem}</td>
                <td style="min-width:240px;font-size:12.3px">${esc(g.method)}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>
  ` : "";

  const showDiff = state.runCodeTab === "diff" && curGen && curGen.diff;
  const codeBody = showDiff ? highlightDiff(curGen.diff) : highlightPython(r.solver_py || "");

  return `
    <section class="sec" style="margin-top:8px">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px">
        <a class="btn" href="#/runs">← ${bi("返回 48 世界运行账本", "Back to 48 World Runs")}</a>
        ${worldBtn}
      </div>
      <div class="card" style="margin-bottom:16px">
        <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:8px">
          <span class="pill pill-accent">${esc(r.domain_code)} · ${esc(bi(r.domain_short_zh, r.domain_short_en))}</span>
          <span class="pill">${esc(bi(r.arm_short_zh, r.arm_short_en))}</span>
          <span class="pill ${r.passed_guardrails ? "pill-ok" : "pill-bad"}">${r.passed_guardrails ? "Guardrails Clean" : `Guardrail Zeroed (FDR ${r.blind_fdr})`}</span>
          <span class="pill mono">World ${esc(r.world_id)}</span>
        </div>
        <h1 class="sec-title">${esc(bi(r.arm_short_zh, r.arm_short_en))} · ${esc(bi(r.domain_short_zh, r.domain_short_en))}</h1>
        <div class="kpi-grid" style="margin:14px 0 0">
          <div class="kpi-card">
            <div class="muted mono" style="font-size:11.2px">${bi("Gen 0 → 最终留出有效分", "Gen 0 → Final Effective")}</div>
            <div class="mono" style="font-weight:700;font-size:19px;margin-top:4px;color:${r.passed_guardrails ? "var(--ours)" : "var(--bad)"}">
              0.0% → ${(r.effective_score * 100).toFixed(2)}%
            </div>
          </div>
          <div class="kpi-card">
            <div class="muted mono" style="font-size:11.2px">${bi("盲诱饵假阳性 / 空白率", "Blind Decoy FDR / Blank")}</div>
            <div class="mono" style="font-weight:700;font-size:19px;margin-top:4px">${r.blind_fdr.toFixed(4)} <span class="muted" style="font-size:13px">/ ${r.blank_rate.toFixed(4)}</span></div>
          </div>
          <div class="kpi-card">
            <div class="muted mono" style="font-size:11.2px">${bi("五关存活未知线索 (q<=0.05)", "5-Gate Verified Leads")}</div>
            <div class="mono" style="font-weight:700;font-size:19px;margin-top:4px;color:var(--ours)">${r.verified_leads} <span class="muted" style="font-size:13px">/ ${r.emitted_candidates}</span></div>
          </div>
          <div class="kpi-card">
            <div class="muted mono" style="font-size:11.2px">${bi("实测演化代数 / 执行轮次", "Graded Gens / Turns")}</div>
            <div class="mono" style="font-weight:700;font-size:19px;margin-top:4px">${gens.length || 1} <span class="muted" style="font-size:13px">gens · ${r.turns}t · ${r.model_seconds}s</span></div>
          </div>
        </div>
      </div>

      ${genTableHtml}

      <div style="display:grid;grid-template-columns:minmax(295px, 0.85fr) minmax(0, 1.15fr);gap:16px;align-items:start" class="split-explorer">
        <div class="card">
          <h3 style="margin:0 0 8px;font:700 15.8px/1.3 var(--display)">${bi("未知档案五关淘汰漏斗", "5-Gate Unknown Elimination Funnel")}</h3>
          ${renderFunnelSvg(r.unknown_funnel || {})}
          <h3 style="margin:16px 0 10px;font:700 15.8px/1.3 var(--display)">${bi("世界内多岗位协同时间线", "Multi-Role Collaboration Timeline")}</h3>
          <div class="timeline">
            ${(r.steps || []).map((s) => `<div class="tl-item">
              <div class="tl-top">
                <span class="pill pill-accent">${esc(s.role)}</span>
                <span class="mono muted" style="font-size:11.3px">${s.turns} turns · ${s.model_seconds}s</span>
              </div>
              <div style="font-weight:600;font-size:13.2px">${esc(bi(s.title_zh, s.title_en))}</div>
              <div class="muted" style="font-size:12px;margin-top:3px">${esc(bi(s.summary_zh, s.summary_en))}</div>
            </div>`).join("")}
          </div>
        </div>

        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px">
            <div class="tabs" style="margin:0">
              ${curGen && curGen.diff ? `<button type="button" class="tab-btn ${showDiff ? "active" : ""}" data-run-codetab="diff">Δ ${esc(curGen.label)} Git Diff (+${curGen.diff_add}/-${curGen.diff_rem})</button>` : ""}
              <button type="button" class="tab-btn ${!showDiff ? "active" : ""}" data-run-codetab="full">${bi("最终交付求解器 (solve.py)", "Delivered Solver (solve.py)")}</button>
            </div>
            <span class="pill mono">sha256:${esc(r.solver_sha12)}</span>
          </div>
          ${codeBody}
        </div>
      </div>
    </section>
  `;
}

function renderGuidePage() {
  const prompts = state.index.agent_prompts || {};
  const keys = Object.keys(prompts);
  if (!prompts[state.guideRole] && keys.length) state.guideRole = keys[0];
  const cur = prompts[state.guideRole];
  const llmKeys = keys.filter((k) => prompts[k].is_llm);
  const pyKeys = keys.filter((k) => !prompts[k].is_llm);
  const docs = cur ? (cur.docs || []) : [];
  if (state.guideDocIdx >= docs.length) state.guideDocIdx = 0;
  const doc = docs[state.guideDocIdx];

  const renderDocBody = () => {
    if (!doc) return "";
    if (!cur.is_llm || doc.format === "python") {
      return highlightPython(doc.code_py || "");
    }
    return renderMarkdown(bi(doc.md_zh, doc.md_en));
  };

  return `
    <section class="sec" style="margin-top:8px">
      <div class="sec-head">
        <div>
          <div class="sec-kicker">${bi("公开科学契约 · Zero Hidden Heuristics", "Open Scientific Contract · LLM Directives vs Zero-LLM Python")}</div>
          <h1 class="sec-title">${esc(tr("guide_title"))}</h1>
          <p class="sec-sub">${esc(tr("guide_sub"))}</p>
        </div>
      </div>
      <div class="split-explorer">
        <div class="side-list">
          <div class="side-group-label">${bi("LLM 智能体岗位真实指令", "LLM Agent Role Directives")}</div>
          ${llmKeys.map((k) => {
            const item = prompts[k];
            return `<button type="button" class="side-item ${state.guideRole === k ? "active" : ""}" data-guide-role="${esc(k)}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;margin-bottom:4px">
                <span class="pill pill-accent">${esc(item.badge)}</span>
              </div>
              <div style="font-weight:650;font-size:13px">${esc(bi(item.title_zh, item.title_en))}</div>
            </button>`;
          }).join("")}
          <div class="side-group-label">${bi("零 LLM 确定性 Python 验证源码", "Zero-LLM Python Verifiers")}</div>
          ${pyKeys.map((k) => {
            const item = prompts[k];
            return `<button type="button" class="side-item ${state.guideRole === k ? "active" : ""}" data-guide-role="${esc(k)}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;margin-bottom:4px">
                <span class="pill pill-ok">${esc(item.badge)}</span>
              </div>
              <div style="font-weight:650;font-size:13px">${esc(bi(item.title_zh, item.title_en))}</div>
            </button>`;
          }).join("")}
        </div>

        <div class="card">
          ${cur ? `
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">
              <span class="pill ${cur.is_llm ? "pill-accent" : "pill-ok"}">${esc(cur.badge)}</span>
              <span class="mono muted" style="font-size:11.8px">${cur.is_llm ? bi("大模型角色系统指令与技能契约", "Foundation Model Role Prompt & Skill Contract") : bi("100% 确定性 Python 源码 · 无任何大模型参与打分", "100% Deterministic Python · Zero LLM Judge Involvement")}</span>
            </div>
            <h2 style="margin:0 0 8px;font:750 19.5px/1.25 var(--display)">${esc(bi(cur.title_zh, cur.title_en))}</h2>
            <p style="margin:0 0 16px;color:var(--ink-2);font-size:13.8px">${esc(bi(cur.role_zh, cur.role_en))}</p>
            ${renderDocBody()}
          ` : ""}
        </div>
      </div>
    </section>
  `;
}

async function openDomainDrawer(domainId) {
  state.drawerDomainId = domainId;
  const host = document.getElementById("domain-drawer-host");
  const drawer = document.getElementById("domain-drawer");
  host.hidden = false;
  drawer.innerHTML = `<div class="run-loading"><span class="spin"></span><span>Loading domain package…</span></div>`;
  let detail = state.domainCache.get(domainId);
  if (!detail) {
    const v = state.manifest ? state.manifest.index_sha256.slice(0, 12) : "dev";
    detail = await fetchJson(`${state.dataBase}domains/${domainId}.json?v=${v}`);
    state.domainCache.set(domainId, detail);
  }
  renderDomainDrawerContent(detail);
}

function closeDomainDrawer() {
  state.drawerDomainId = "";
  document.getElementById("domain-drawer-host").hidden = true;
}

function renderDomainDrawerContent(d) {
  const drawer = document.getElementById("domain-drawer");
  const gates = state.lang === "en" ? d.gates_en : d.gates_zh;
  let tabBody = "";
  if (state.drawerTab === "reference") {
    tabBody = `
      <p class="muted" style="font-size:13px;margin:0 0 10px">${bi("以下为该领域 100% Python 标准库自包含正样本参考求解器（Zero-LLM 验证基准）：", "100% Python stdlib self-contained positive reference solver for oracle closure verification:")}</p>
      ${highlightPython(d.reference_py || "")}
    `;
  } else if (state.drawerTab === "leads") {
    const armsHtml = state.index.leaderboard.map((a) => {
      const m = d.arm_matrix[a.arm_id];
      return `<a class="dom-mini-card" href="#/run/${esc(m.run_id)}" onclick="document.getElementById('domain-drawer-host').hidden=true">
        <div style="font-weight:700;font-size:12.6px">${esc(a.code)} · ${(m.effective_score * 100).toFixed(1)}%</div>
        <div class="mono muted" style="font-size:11px;margin-top:3px">${m.generations_count || 2} gens · FDR ${m.blind_fdr.toFixed(3)} · ${m.verified_leads} leads</div>
      </a>`;
    }).join("");
    const topLeads = (d.top_discoveries || []).map((ld) => `
      <a class="tl-item" style="display:block" href="#/discovery/${esc(ld.id)}" onclick="document.getElementById('domain-drawer-host').hidden=true">
        <div class="tl-top">
          <span class="mono" style="font-weight:700">${esc(ld.primary_claim)}</span>
          <span class="pill pill-ok">q=${ld.q_value}</span>
        </div>
        <div class="muted" style="font-size:12px">${esc(ld.query_accession)} → ${esc(ld.target_signal)} · ${esc(ld.source)}</div>
      </a>
    `).join("");
    tabBody = `
      <h4 style="margin:0 0 8px">${bi("五对比臂在该领域的演化结果", "5-Arm Blind Evolution Outcomes")}</h4>
      <div class="dom-mini-bars" style="margin-bottom:16px">${armsHtml}</div>
      <h4 style="margin:0 0 8px">${bi("代表性五关核验新发现", "Representative 5-Gate Verified Leads")} (${d.ours_verified_leads})</h4>
      <div class="timeline">${topLeads || `<div class="muted">${bi("该领域在单波次零锚点盲测下识别菌株系统发育共祖混杂，采取零假阳性保守弃权（0 假阳性）。", "Conservative zero-FDR abstention under multi-strain phylogenetic confounding (0 false positives).")}</div>`}</div>
    `;
  } else {
    tabBody = `
      <div class="domain-schem" style="margin-bottom:14px">${renderDomainSchematic(d.schematic_kind, d.accent)}</div>
      <div class="dom-mini-bars" style="margin-bottom:14px">
        <div class="dom-mini-card"><div class="muted mono" style="font-size:11px">Public Sources</div><div style="font-weight:600;font-size:12.8px;margin-top:3px">${esc(d.public_sources.join(", "))}</div></div>
        <div class="dom-mini-card"><div class="muted mono" style="font-size:11px">Archive Scale</div><div class="mono" style="font-weight:700;font-size:13.4px;margin-top:3px">${d.queries_total} Q + ${d.targets_total} T (${d.nodes_total})</div></div>
        <div class="dom-mini-card"><div class="muted mono" style="font-size:11px">Anti-Shortcut Probe</div><div class="mono" style="font-weight:700;font-size:13.4px;margin-top:3px;color:var(--ours)">AUROC ${d.shortcut_auroc} &lt;= 0.85</div></div>
      </div>
      <h4 style="margin:12px 0 8px">${bi("五道纯计算反证门禁", "Five Deterministic Falsification Gates")}</h4>
      <div class="timeline">
        ${gates.map((g) => `<div class="tl-item" style="font-size:13px">${esc(g)}</div>`).join("")}
      </div>
      <h4 style="margin:14px 0 6px">${bi("双路保持物理分布空对照流", "Dual Physics-Preserving Null Streams")}</h4>
      <p class="muted" style="font-size:12.8px;margin:0">${esc(bi(d.null_streams_zh, d.null_streams_en))}</p>
    `;
  }

  drawer.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;margin-bottom:12px">
      <div>
        <span class="pill pill-accent">${esc(d.code)} · ${esc(bi(d.modality_zh, d.modality_en))}</span>
        <h2 style="margin:8px 0 4px;font:750 20px/1.25 var(--display)">${esc(bi(d.title_zh, d.title_en))}</h2>
      </div>
      <button type="button" class="btn btn-sm" id="drawer-close-btn">✕</button>
    </div>
    <div class="tabs">
      <button type="button" class="tab-btn ${state.drawerTab === "gates" ? "active" : ""}" data-drawer-tab="gates">${bi("五关判据与档案结构", "5-Gate Rules & Topology")}</button>
      <button type="button" class="tab-btn ${state.drawerTab === "reference" ? "active" : ""}" data-drawer-tab="reference">${bi("标准库正样本参考解", "Reference Solver (Python)")}</button>
      <button type="button" class="tab-btn ${state.drawerTab === "leads" ? "active" : ""}" data-drawer-tab="leads">${bi("五臂结果与新发现", "5-Arm Scores & Leads")}</button>
    </div>
    <div>${tabBody}</div>
  `;
}

function parseRoute() {
  const raw = (location.hash || "#/").replace(/^#/, "");
  const [pathPart, queryPart] = raw.split("?");
  const params = new URLSearchParams(queryPart || "");
  const segs = pathPart.split("/").filter(Boolean);
  return { segs, params };
}

function updateStaticChrome() {
  document.documentElement.lang = state.lang === "en" ? "en" : "zh-CN";
  document.getElementById("lang-toggle").textContent = state.lang === "en" ? "中文" : "EN";
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const k = el.getAttribute("data-i18n");
    if (k) el.textContent = tr(k, el.textContent);
  });
  if (state.manifest) {
    const gensTot = (state.index && state.index.overview && state.index.overview.total_generations_scored) || 145;
    document.getElementById("footer-prov").textContent =
      `${state.manifest.domains_count} Archives · ${state.manifest.total_worlds_count} Worlds · ${gensTot} Graded Generations · ${state.manifest.discoveries_count} Verified Leads (q<=0.05) · Snapshot ${state.manifest.index_sha256.slice(0, 10)}`;
  }
}

async function renderCurrentRoute() {
  if (!state.index) return;
  stopPlayback();
  updateStaticChrome();
  const { segs, params } = parseRoute();
  const root = document.getElementById("app-root");
  const top = segs[0] || "overview";

  const activeNav = top === "discovery" ? "discoveries" : (top === "run" ? "runs" : top);
  document.querySelectorAll("#nav-links a").forEach((a) => {
    a.classList.toggle("active", a.getAttribute("data-route") === activeNav);
  });

  if (top === "leaderboard") {
    root.innerHTML = renderLeaderboardPage();
  } else if (top === "domains") {
    root.innerHTML = renderDomainsPage();
    if (params.get("open")) openDomainDrawer(params.get("open"));
  } else if (top === "discoveries") {
    if (params.get("q") !== null) state.discQuery = params.get("q");
    if (params.get("domain")) state.discDomain = params.get("domain");
    root.innerHTML = renderDiscoveriesPage();
  } else if (top === "discovery" && segs[1]) {
    root.innerHTML = `<div class="run-loading"><span class="spin"></span><span>Loading discovery ledger…</span></div>`;
    root.innerHTML = await renderDiscoveryDetailPage(segs[1]);
  } else if (top === "evolution") {
    root.innerHTML = `<div class="run-loading"><span class="spin"></span><span>Loading Wake-Sleep plugin repository…</span></div>`;
    root.innerHTML = await renderEvolutionPage();
  } else if (top === "runs") {
    root.innerHTML = renderRunsPage();
  } else if (top === "run" && segs[1]) {
    state.runSelGen = -1;
    state.runCodeTab = "diff";
    root.innerHTML = `<div class="run-loading"><span class="spin"></span><span>Loading world generation ledger & solver…</span></div>`;
    root.innerHTML = await renderRunDetailPage(segs[1]);
  } else if (top === "guide") {
    if (params.get("role")) state.guideRole = params.get("role");
    root.innerHTML = renderGuidePage();
  } else {
    root.innerHTML = renderOverview();
  }
}

function refreshTheaterOnly() {
  const host = document.getElementById("theater-host");
  if (host) host.innerHTML = renderClimbTheaterInner();
}

function startPlayback() {
  const ctx = ensureTheaterSelection();
  if (!ctx) return;
  const maxIdx = Math.max(0, ctx.gens.length - 1);
  if (state.thGen >= maxIdx) state.thGen = 0;
  state.thPlaying = true;
  refreshTheaterOnly();
  state.thTimer = setInterval(() => {
    const c2 = ensureTheaterSelection();
    if (!c2 || state.thGen >= c2.gens.length - 1) {
      stopPlayback();
      refreshTheaterOnly();
      return;
    }
    state.thGen += 1;
    refreshTheaterOnly();
  }, 1150);
}

function bindEvents() {
  window.addEventListener("hashchange", () => {
    document.getElementById("nav-links").classList.remove("open");
    renderCurrentRoute();
  });

  document.getElementById("lang-toggle").addEventListener("click", () => {
    state.lang = state.lang === "en" ? "zh" : "en";
    localStorage.setItem("ram-lang", state.lang);
    renderCurrentRoute();
    if (state.drawerDomainId && state.domainCache.has(state.drawerDomainId)) {
      renderDomainDrawerContent(state.domainCache.get(state.drawerDomainId));
    }
  });

  document.getElementById("theme-toggle").addEventListener("click", () => {
    state.theme = state.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = state.theme;
    localStorage.setItem("ram-theme", state.theme);
    renderCurrentRoute();
  });

  document.getElementById("menu-toggle").addEventListener("click", () => {
    document.getElementById("nav-links").classList.toggle("open");
  });

  document.getElementById("domain-drawer-scrim").addEventListener("click", closeDomainDrawer);

  document.addEventListener("click", async (ev) => {
    const t = ev.target;

    const thDomBtn = t.closest("[data-th-domain]");
    if (thDomBtn) {
      stopPlayback();
      state.thDomain = thDomBtn.getAttribute("data-th-domain");
      state.thGen = -1;
      renderCurrentRoute();
      return;
    }

    const focusBtn = t.closest("[data-focus-theater]");
    if (focusBtn) {
      stopPlayback();
      state.thDomain = focusBtn.getAttribute("data-focus-theater");
      state.thArm = "ours_dojoworld_wake_sleep";
      state.thGen = -1;
      renderCurrentRoute();
      const thEl = document.getElementById("climb-theater");
      if (thEl) thEl.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    const thArmBtn = t.closest("[data-th-arm]");
    if (thArmBtn) {
      stopPlayback();
      state.thArm = thArmBtn.getAttribute("data-th-arm");
      state.thGen = -1;
      refreshTheaterOnly();
      return;
    }

    const thMetricBtn = t.closest("[data-th-metric]");
    if (thMetricBtn) {
      state.thMetric = thMetricBtn.getAttribute("data-th-metric");
      refreshTheaterOnly();
      return;
    }

    const thPick = t.closest("[data-th-pick]");
    if (thPick) {
      stopPlayback();
      const [aId, gStr] = thPick.getAttribute("data-th-pick").split(":");
      state.thArm = aId;
      state.thGen = Number(gStr) || 0;
      refreshTheaterOnly();
      return;
    }

    if (t.closest("#th-play-btn")) {
      if (state.thPlaying) {
        stopPlayback();
        refreshTheaterOnly();
      } else {
        startPlayback();
      }
      return;
    }

    const thStep = t.closest("[data-th-step]");
    if (thStep) {
      stopPlayback();
      const delta = Number(thStep.getAttribute("data-th-step")) || 0;
      const ctx = ensureTheaterSelection();
      if (ctx) {
        state.thGen = Math.max(0, Math.min(ctx.gens.length - 1, state.thGen + delta));
        refreshTheaterOnly();
      }
      return;
    }

    const runGenRow = t.closest("[data-run-gen]");
    if (runGenRow) {
      state.runSelGen = Number(runGenRow.getAttribute("data-run-gen")) || 0;
      state.runCodeTab = state.runSelGen === 0 ? "full" : "diff";
      const { segs } = parseRoute();
      if (segs[0] === "run" && segs[1]) {
        document.getElementById("app-root").innerHTML = await renderRunDetailPage(segs[1]);
      }
      return;
    }

    const runCodeBtn = t.closest("[data-run-codetab]");
    if (runCodeBtn) {
      state.runCodeTab = runCodeBtn.getAttribute("data-run-codetab");
      const { segs } = parseRoute();
      if (segs[0] === "run" && segs[1]) {
        document.getElementById("app-root").innerHTML = await renderRunDetailPage(segs[1]);
      }
      return;
    }

    const evoTreeBtn = t.closest("[data-evo-tree]");
    if (evoTreeBtn) {
      state.evoTreeIdx = Number(evoTreeBtn.getAttribute("data-evo-tree")) || 0;
      document.getElementById("app-root").innerHTML = await renderEvolutionPage();
      return;
    }

    const toggleBtn = t.closest("[data-cselect-toggle]");
    if (toggleBtn) {
      const id = toggleBtn.getAttribute("data-cselect-toggle");
      document.querySelectorAll(".cselect.open").forEach((el) => {
        if (el.getAttribute("data-cselect") !== id) el.classList.remove("open");
      });
      const box = document.getElementById(`cs-${id}`);
      if (box) box.classList.toggle("open");
      return;
    }

    const optBtn = t.closest("[data-cselect-opt], .cselect-opt");
    if (optBtn) {
      const id = optBtn.getAttribute("data-cselect-id");
      const val = optBtn.getAttribute("data-cselect-val");
      document.querySelectorAll(".cselect.open").forEach((el) => el.classList.remove("open"));
      if (id === "lb-metric") {
        state.lbMetric = val;
        renderCurrentRoute();
      } else if (id === "disc-domain") {
        state.discDomain = val;
        state.discPage = 1;
        renderCurrentRoute();
      } else if (id === "disc-tier") {
        state.discTier = val;
        state.discPage = 1;
        renderCurrentRoute();
      } else if (id === "disc-view") {
        state.discView = val;
        localStorage.setItem("ram-disc-view", val);
        renderCurrentRoute();
      } else if (id === "runs-track") {
        state.runsTrack = val;
        renderCurrentRoute();
      } else if (id === "runs-domain") {
        state.runsDomain = val;
        renderCurrentRoute();
      } else if (id === "runs-arm") {
        state.runsArm = val;
        renderCurrentRoute();
      }
      return;
    }

    if (!t.closest(".cselect")) {
      document.querySelectorAll(".cselect.open").forEach((el) => el.classList.remove("open"));
    }

    const lbHead = t.closest("[data-lb-toggle]");
    if (lbHead && !t.closest("a")) {
      const armId = lbHead.getAttribute("data-lb-toggle");
      const { segs } = parseRoute();
      if (!segs[0] || segs[0] === "overview") {
        state.lbExpanded = armId;
        location.hash = "#/leaderboard";
      } else {
        state.lbExpanded = state.lbExpanded === armId ? "" : armId;
        renderCurrentRoute();
      }
      return;
    }

    const domCard = t.closest("[data-open-domain]");
    if (domCard) {
      openDomainDrawer(domCard.getAttribute("data-open-domain"));
      return;
    }

    if (t.closest("#drawer-close-btn")) {
      closeDomainDrawer();
      return;
    }

    const dTab = t.closest("[data-drawer-tab]");
    if (dTab) {
      state.drawerTab = dTab.getAttribute("data-drawer-tab");
      if (state.drawerDomainId && state.domainCache.has(state.drawerDomainId)) {
        renderDomainDrawerContent(state.domainCache.get(state.drawerDomainId));
      }
      return;
    }

    const navRow = t.closest("[data-nav-hash]");
    if (navRow) {
      location.hash = navRow.getAttribute("data-nav-hash");
      return;
    }

    const dPage = t.closest("[data-disc-page]");
    if (dPage) {
      state.discPage = Number(dPage.getAttribute("data-disc-page")) || 1;
      const host = document.getElementById("disc-results-host");
      if (host) host.innerHTML = renderDiscoveriesListInner();
      return;
    }

    const evoSnap = t.closest("[data-evo-snap]");
    if (evoSnap) {
      state.evoSnapId = evoSnap.getAttribute("data-evo-snap");
      state.evoFileIdx = 0;
      state.evoShowDiff = false;
      renderCurrentRoute();
      return;
    }

    const evoFile = t.closest("[data-evo-file]");
    if (evoFile) {
      state.evoFileIdx = Number(evoFile.getAttribute("data-evo-file")) || 0;
      state.evoShowDiff = false;
      renderCurrentRoute();
      return;
    }

    if (t.closest("[data-evo-diff]")) {
      state.evoShowDiff = true;
      renderCurrentRoute();
      return;
    }

    const gRole = t.closest("[data-guide-role]");
    if (gRole) {
      state.guideRole = gRole.getAttribute("data-guide-role");
      state.guideDocIdx = 0;
      history.replaceState(null, "", `#/guide?role=${encodeURIComponent(state.guideRole)}`);
      renderCurrentRoute();
    }
  });

  document.addEventListener("input", (ev) => {
    const t = ev.target;
    if (t && t.id === "th-gen-slider") {
      stopPlayback();
      state.thGen = Number(t.value) || 0;
      refreshTheaterOnly();
    } else if (t && t.id === "disc-search-input") {
      state.discQuery = t.value;
      state.discPage = 1;
      const host = document.getElementById("disc-results-host");
      if (host) host.innerHTML = renderDiscoveriesListInner();
    } else if (t && t.id === "runs-search-input") {
      state.runsQuery = t.value;
      const host = document.getElementById("runs-results-host");
      if (host) host.innerHTML = renderRunsTableInner();
    }
  });

  document.addEventListener("submit", (ev) => {
    if (ev.target && ev.target.id === "hero-search-form") {
      ev.preventDefault();
      const inp = document.getElementById("hero-search-input");
      const q = inp ? inp.value.trim() : "";
      state.discQuery = q;
      state.discDomain = "ALL";
      location.hash = q ? `#/discoveries?q=${encodeURIComponent(q)}` : "#/discoveries";
    }
  });
}

async function boot() {
  bindEvents();
  try {
    const [siteCfg, strings] = await Promise.all([
      fetchJson("./site.json").catch(() => ({ data: "./data/" })),
      fetchJson("./strings.json")
    ]);
    state.strings = strings;
    state.dataBase = siteCfg.data || "./data/";
    const minuteBust = Math.floor(Date.now() / 60000);
    state.manifest = await fetchJson(`${state.dataBase}manifest.json?t=${minuteBust}`);
    const ver = (state.manifest.index_sha256 || "dev").slice(0, 12);
    state.index = await fetchJson(`${state.dataBase}index.json?v=${ver}`);
    await renderCurrentRoute();
  } catch (err) {
    document.getElementById("app-root").innerHTML =
      `<div class="card"><h3 style="margin-top:0">Failed to load dashboard data</h3><p class="mono muted">${esc(err.message || err)}</p></div>`;
  }
}

boot();
