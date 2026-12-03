/* Home page demos. Each block is independent; a failure in one should not stop the others. */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const PALETTE = ["--lake", "--clay", "--paramo", "--gold", "--plum"];
  const safe = (name, fn) => { try { fn(); } catch (e) { console.error("demo " + name + " failed:", e); } };
  const onTab = {}; // panel id -> callback when shown

  /* ---------------------------------------------------------------- tabs */
  safe("tabs", () => {
    $$('[role="tablist"]').forEach(list => {
      const tabs = $$('[role="tab"]', list);
      tabs.forEach(t => t.addEventListener("click", () => {
        tabs.forEach(x => { x.setAttribute("aria-selected", String(x === t)); document.getElementById(x.getAttribute("aria-controls")).hidden = x !== t; });
        const cb = onTab[t.getAttribute("aria-controls")]; if (cb) cb();
      }));
    });
  });

  /* ---------------------------------------------------------------- polyglot: one record, three stores */
  safe("polyglot", () => {
    const groups = {
      facts: { label: "order line", lines: ['  "LO_ORDERKEY": 1,', '  "LO_LINENUMBER": 1,', '  "LO_QUANTITY": 17,', '  "LO_DISCOUNT": 4,', '  "LO_REVENUE": 2032150,', '  "LO_SHIPMODE": "TRUCK",'] },
      customer: { label: "CUSTOMER", lines: ['  "CUSTOMER": {', '    "C_CUSTKEY": 7381, "C_NAME": "Customer#000007381",', '    "C_NATION": "PERU", "C_REGION": "AMERICA",', '    "C_MKTSEGMENT": "BUILDING" },'] },
      part: { label: "PART", lines: ['  "PART": {', '    "P_PARTKEY": 1552, "P_MFGR": "MFGR#1",', '    "P_CATEGORY": "MFGR#12", "P_BRAND1": "MFGR#1221" },'] },
      supplier: { label: "SUPPLIER", lines: ['  "SUPPLIER": {', '    "S_SUPPKEY": 828, "S_NAME": "Supplier#000000828",', '    "S_NATION": "ECUADOR", "S_REGION": "AMERICA" },'] },
      date: { label: "LO_ORDERDATE", lines: ['  "LO_ORDERDATE": { "D_DATEKEY": 19960102, "D_YEAR": 1996 }'] }
    };
    const rec = $("#rec");
    rec.innerHTML = "{\n" + Object.entries(groups).map(([k, g]) =>
      `<span class="grp" data-g="${k}" tabindex="0" role="button" aria-label="Show where ${g.label} is stored">${esc(g.lines.join("\n"))}</span>`).join("\n") + "\n}";
    const path = { facts: "LO_REVENUE", customer: "CUSTOMER.C_NATION", part: "PART.P_BRAND1", supplier: "SUPPLIER.S_NATION", date: "LO_ORDERDATE.D_YEAR" };
    const col = { facts: "LO_REVENUE int,", customer: "CUSTOMER frozen<customer>,", part: "PART frozen<part>,", supplier: "SUPPLIER frozen<supplier>,", date: 'LO_ORDERDATE frozen<"date">,' };
    const stores = {
      redis: g => ({
        code: ["# one JSON document per key", "client.json().set(", "    'lineorder:1', Path.root_path(), record)", "", "# read just one nested value",
          [`client.json().get('lineorder:1', '$.${path[g]}')`]],
        why: g === "facts" ? "The whole record is one JSON value stored under the key <code>lineorder:1</code>. Top-level fields are read by JSONPath."
          : `The whole record is one JSON value under <code>lineorder:1</code>. <b>${groups[g].label}</b> stays a nested object, read with the JSONPath <code>$.${path[g].split(".")[0]}</code>.`
      }),
      mongo: g => ({
        code: ["# documents are inserted in batches of 500", "collection.insert_many(documents)", "", "collection.aggregate([", [`  {"$group": {"_id": "$${path[g]}",`], '              "revenue": {"$sum": "$LO_REVENUE"}}}', "])"],
        why: g === "facts" ? "Each record becomes one document. Measures like <code>LO_REVENUE</code> are summed directly in the aggregation pipeline."
          : `Each record becomes one document; <b>${groups[g].label}</b> is an embedded subdocument, so you group by it with dot notation and no join.`
      }),
      cass: g => ({
        code: ["CREATE TYPE json.customer (C_CUSTKEY int, C_NAME text, ...);", "CREATE TYPE json.part (P_PARTKEY int, P_MFGR text, ...);", "", "CREATE TABLE json.lineorders (", "  LO_ORDERKEY int PRIMARY KEY,",
          ...["customer", "part", "supplier", "date", "facts"].map(k => k === g ? ["  " + col[k]] : "  " + col[k]), "  ...", ");"],
        why: g === "facts" ? "Cassandra needs the schema first. Measures are plain typed columns in a table keyed by <code>LO_ORDERKEY</code>."
          : `Cassandra needs the schema first. <b>${groups[g].label}</b> becomes a user-defined type stored <code>frozen</code>, so it is written and read as one value.`
      })
    };
    let store = "redis", group = "customer";
    function render() {
      $$(".grp", rec).forEach(s => s.classList.toggle("on", s.dataset.g === group));
      const v = stores[store](group);
      $("#store-code").innerHTML = v.code.map(l => Array.isArray(l) ? `<mark>${esc(l[0])}</mark>` : esc(l)).join("\n");
      $("#store-why").innerHTML = v.why;
    }
    $$(".grp", rec).forEach(s => {
      s.addEventListener("click", () => { group = s.dataset.g; render(); });
      s.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); group = s.dataset.g; render(); } });
    });
    $$("#store-tabs button").forEach(b => b.addEventListener("click", () => {
      store = b.dataset.s; $$("#store-tabs button").forEach(x => x.setAttribute("aria-selected", String(x === b))); render();
    }));
    render();

    const picks = {
      session: ["Redis", "In-memory key-value store. Reads and writes in well under a millisecond, with built-in expiry for sessions and counters.", "SET session:42 '{...}' EX 3600\nINCR rate:42:minute"],
      graph: ["Neo4j", "Graph database. Relationship hops are first-class, so 'friends of friends who bought X' is one short query instead of many joins.", "MATCH (u:User {id:42})-[:KNOWS*2]->(f)-[:BOUGHT]->(p)\nRETURN p.name, count(*) ORDER BY count(*) DESC"],
      doc: ["MongoDB", "Document store. Each product keeps its own shape, so a laptop and a T-shirt live in the same collection without empty columns.", "db.products.find({ category: 'laptop', 'specs.ram_gb': { $gte: 16 } })"],
      ts: ["Cassandra", "Wide-column store built for heavy, always-on writes spread across many nodes, partitioned by device and time.", "SELECT * FROM readings\nWHERE device_id = 'okc-17' AND day = '2026-11-16';"],
      tx: ["PostgreSQL", "Relational database with ACID transactions. Money moves need all-or-nothing guarantees and constraints.", "BEGIN;\nUPDATE accounts SET balance = balance - 50 WHERE id = 1;\nUPDATE accounts SET balance = balance + 50 WHERE id = 2;\nCOMMIT;"]
    };
    const opts = $$(".opt"), ans = $("#poly-answer");
    opts.forEach(o => o.addEventListener("click", () => {
      opts.forEach(x => x.setAttribute("aria-pressed", "false")); o.setAttribute("aria-pressed", "true");
      const [n, why, code] = picks[o.dataset.k];
      ans.innerHTML = `<h4>${n}</h4><p>${why}</p><pre class="codebox"></pre>`; ans.querySelector("pre").textContent = code;
    }));
  });

  /* ---------------------------------------------------------------- OLAP cube + funnel */
  safe("olap", () => {
    const REG = ["Americas", "Europe", "Asia"], YRS = ["2022", "2023", "2024"], CAT = ["Books", "Electronics", "Home"], QS = ["Q1", "Q2", "Q3", "Q4"];
    // deterministic synthetic revenue (in $k) per region x year x quarter x category
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const facts = [];
    REG.forEach((r, ri) => YRS.forEach((y, yi) => QS.forEach((q, qi) => CAT.forEach((c, ci) => {
      const base = [120, 95, 140][ri] * [0.8, 1.6, 1][ci] * (1 + yi * 0.12) * [0.9, 0.95, 1, 1.3][qi];
      facts.push({ Region: r, Year: y, Quarter: y + " " + q, Category: c, rev: Math.round(base * (0.85 + rnd() * 0.3)) });
    }))));
    const DIMS = { Region: REG, Time: null, Category: CAT };
    const st = { rows: "Region", cols: "Time", slice: "All", grain: "Year" };
    const timeKey = () => st.grain;
    const values = d => d === "Time" ? (st.grain === "Year" ? YRS : facts.map(f => f.Quarter).filter((v, i, a) => a.indexOf(v) === i)) : d === "None" ? ["Total"] : DIMS[d];
    const keyOf = (f, d) => d === "Time" ? f[timeKey()] : d === "None" ? "Total" : f[d];
    const rowsSel = $("#c-rows"), colsSel = $("#c-cols"), sliceSel = $("#c-slice");
    const fill = (sel, opts, v) => { sel.innerHTML = opts.map(o => `<option${o === v ? " selected" : ""}>${o}</option>`).join(""); };
    function remaining() { return ["Region", "Time", "Category"].find(d => d !== st.rows && d !== st.cols); }
    function render() {
      fill(rowsSel, ["Region", "Time", "Category"], st.rows);
      fill(colsSel, ["Region", "Time", "Category", "None"].filter(d => d !== st.rows), st.cols);
      const rem = remaining();
      const sliceOpts = rem ? ["All"].concat(values(rem).map(v => `${rem === "Time" ? st.grain : rem} = ${v}`)) : ["All"];
      if (!sliceOpts.includes(st.slice)) st.slice = "All";
      fill(sliceSel, sliceOpts, st.slice);
      let data = facts;
      let where = "";
      if (st.slice !== "All") {
        const [dimName, val] = st.slice.split(" = ");
        data = facts.filter(f => (dimName === "Year" || dimName === "Quarter" ? f[dimName] : f[dimName]) === val);
        where = `\nWHERE ${dimName.toLowerCase()} = '${val}'`;
      }
      const rv = values(st.rows), cv = values(st.cols);
      const cell = {}; let max = 0;
      data.forEach(f => { const k = keyOf(f, st.rows) + "|" + keyOf(f, st.cols); cell[k] = (cell[k] || 0) + f.rev; });
      Object.values(cell).forEach(v => { if (v > max) max = v; });
      const fmt = v => "$" + (v >= 1000 ? (v / 1000).toFixed(1) + "M" : v + "k");
      const showTot = cv.length > 1;
      let html = `<thead><tr><th scope="col">${st.rows === "Time" ? st.grain : st.rows}</th>${cv.map(c => `<th scope="col">${c}</th>`).join("")}${showTot ? '<th scope="col" class="tot">Total</th>' : ""}</tr></thead><tbody>`;
      rv.forEach(r => {
        let tot = 0;
        html += `<tr><th scope="row">${r}</th>` + cv.map(c => {
          const v = cell[r + "|" + c] || 0; tot += v;
          const a = max ? Math.round(8 + 52 * v / max) : 0;
          return `<td style="background:color-mix(in srgb,var(--accent) ${a}%,transparent)">${fmt(v)}</td>`;
        }).join("") + (showTot ? `<td class="tot">${fmt(tot)}</td>` : "") + "</tr>";
      });
      html += "</tbody>";
      $("#cube").innerHTML = html;
      const col = d => d === "Time" ? st.grain.toLowerCase() : d.toLowerCase();
      const gb = [st.rows, st.cols].filter(d => d !== "None").map(col);
      $("#q-rolap").textContent = `SELECT ${gb.join(", ")}, SUM(revenue)\nFROM sales${where}\nGROUP BY ${gb.join(", ")};`;
      const cells = rv.length * cv.length;
      const coords = ["Region", "Time", "Category"].map(d => {
        const name = d === "Time" ? st.grain : d;
        if (d === st.rows || d === st.cols) return `${name.toLowerCase()}=*`;
        if (st.slice !== "All" && st.slice.startsWith(name + " =")) return `${name.toLowerCase()}='${st.slice.split(" = ")[1]}'`;
        return `${name.toLowerCase()}=ALL`;
      });
      $("#q-molap").textContent = `cube[${coords.join(", ")}]\n→ ${cells} precomputed cell${cells > 1 ? "s" : ""} read,\n  no fact rows scanned`;
    }
    rowsSel.addEventListener("change", () => { st.rows = rowsSel.value; if (st.cols === st.rows) st.cols = "None"; render(); });
    colsSel.addEventListener("change", () => { st.cols = colsSel.value; render(); });
    sliceSel.addEventListener("change", () => { st.slice = sliceSel.value; render(); });
    $$("#olap-cube .ops .chip").forEach(b => b.addEventListener("click", () => {
      const op = b.dataset.op;
      if (op === "rollup") { if (st.grain === "Quarter") st.grain = "Year"; else st.cols = "None"; }
      if (op === "drill") { st.grain = "Quarter"; if (st.rows !== "Time" && st.cols !== "Time") st.cols = "Time"; if (st.slice.startsWith("Year")) st.slice = "All"; }
      if (op === "pivot") { if (st.cols !== "None") [st.rows, st.cols] = [st.cols, st.rows]; }
      if (op === "reset") Object.assign(st, { rows: "Region", cols: "Time", slice: "All", grain: "Year" });
      render();
    }));
    render();
    onTab["olap-funnel"] = () => requestAnimationFrame(() => $$("#olap-funnel .fill").forEach(f => f.style.width = Math.max(+f.dataset.w, 0.6) + "%"));
  });

  /* ---------------------------------------------------------------- literature: TF-IDF, k-means, network */
  safe("literature", () => {
    const stop = new Set("a an and the of for in on with to from by using based via at as is are be into over its their".split(" "));
    const tok = s => s.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(w => w.length > 2 && !stop.has(w)).map(w => w.length > 4 ? w.replace(/s$/, "") : w);
    const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
    function vectorize(titles) {
      const docs = titles.map(tok), vocab = [...new Set(docs.flat())], df = {};
      vocab.forEach(w => df[w] = docs.filter(d => d.includes(w)).length);
      const vecs = docs.map(d => { const v = vocab.map(w => { const tf = d.filter(x => x === w).length; return tf ? tf * Math.log(1 + titles.length / df[w]) : 0; }); const n = Math.hypot(...v) || 1; return v.map(x => x / n); });
      return { vocab, vecs };
    }
    function kmeans(vecs, vocab, k) {
      function run(seedIdx) {
        let cents = [vecs[seedIdx]];
        while (cents.length < k) { let best = -1, bi = 0; vecs.forEach((v, i) => { const d = 1 - Math.max(...cents.map(c => dot(v, c))); if (d > best) { best = d; bi = i; } }); cents.push(vecs[bi]); }
        let asg = [];
        for (let it = 0; it < 25; it++) {
          asg = vecs.map(v => { let b = 0, bs = -1; cents.forEach((c, j) => { const s = dot(v, c); if (s > bs) { bs = s; b = j; } }); return b; });
          cents = cents.map((c, j) => { const m = vecs.filter((_, i) => asg[i] === j); if (!m.length) return c; const s = vocab.map((_, t) => m.reduce((a, v) => a + v[t], 0)); const n = Math.hypot(...s) || 1; return s.map(x => x / n); });
        }
        return { cents, asg, score: vecs.reduce((a, v, i) => a + dot(v, cents[asg[i]]), 0) };
      }
      let best = null; vecs.forEach((_, i) => { const r = run(i); if (!best || r.score > best.score) best = r; });
      return best;
    }

    const svg = $("#net"), NS = "http://www.w3.org/2000/svg", CX = 210, CY = 150;
    let titles = [], vecs = [], vocab = [], nodes = [], edges = [], stage = 0, result = null, anim = 0;
    const tip = $("#net-tip");

    function circlePos(i, n, r) { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [CX + r * Math.cos(a), CY + r * Math.sin(a)]; }
    function build() {
      titles = $("#titles").value.split("\n").map(s => s.trim()).filter(Boolean).slice(0, 30);
      ({ vecs, vocab } = vectorize(titles));
      svg.innerHTML = "";
      const gE = document.createElementNS(NS, "g"), gN = document.createElementNS(NS, "g");
      svg.append(gE, gN);
      edges = [];
      for (let i = 0; i < titles.length; i++) for (let j = i + 1; j < titles.length; j++) {
        const s = dot(vecs[i], vecs[j]);
        if (s > 0.1) { const l = document.createElementNS(NS, "line"); l.style.opacity = 0; gE.appendChild(l); edges.push({ i, j, el: l }); }
      }
      nodes = titles.map((t, i) => {
        const c = document.createElementNS(NS, "circle");
        c.setAttribute("r", i < 2 ? 11 : 0); c.setAttribute("tabindex", "0"); c.setAttribute("role", "button");
        c.setAttribute("aria-label", t); c.style.fill = "var(--muted)";
        const show = () => { tip.textContent = (i < 2 ? "Seed: " : "") + t; };
        c.addEventListener("mouseenter", show); c.addEventListener("focus", show); c.addEventListener("click", show);
        gN.appendChild(c);
        return { el: c, x: CX + (i === 0 ? -40 : 40), y: CY, tx: 0, ty: 0 };
      });
      stage = 0; result = null; setStage();
      nodes.forEach((n, i) => { if (i < 2) { n.tx = n.x; n.ty = n.y; } else { n.x = nodes[0].x; n.y = nodes[0].y; } });
      draw(); tween(true);
    }
    function draw() {
      nodes.forEach(n => { n.el.setAttribute("cx", n.x.toFixed(1)); n.el.setAttribute("cy", n.y.toFixed(1)); });
      edges.forEach(e => { const a = nodes[e.i], b = nodes[e.j]; e.el.setAttribute("x1", a.x.toFixed(1)); e.el.setAttribute("y1", a.y.toFixed(1)); e.el.setAttribute("x2", b.x.toFixed(1)); e.el.setAttribute("y2", b.y.toFixed(1)); });
    }
    function tween(instant) {
      cancelAnimationFrame(anim);
      const from = nodes.map(n => [n.x, n.y]), t0 = performance.now(), D = instant || reduced ? 0 : 900;
      const step = now => {
        const p = D ? Math.min(1, (now - t0) / D) : 1, e = 1 - Math.pow(1 - p, 3);
        nodes.forEach((n, i) => { n.x = from[i][0] + (n.tx - from[i][0]) * e; n.y = from[i][1] + (n.ty - from[i][1]) * e; });
        draw(); if (p < 1) anim = requestAnimationFrame(step);
      };
      anim = requestAnimationFrame(step);
    }
    function setStage() {
      const T = $("#step-title"), X = $("#step-text");
      $("#s-expand").disabled = stage >= 1; $("#s-cluster").disabled = stage < 1;
      $("#s-expand").classList.toggle("done", stage >= 1); $("#s-cluster").classList.toggle("done", stage >= 2);
      if (stage === 0) { T.textContent = "1. Start from two seed papers"; X.textContent = "A review usually starts from a few papers you already trust."; $("#clusters").innerHTML = ""; }
      if (stage === 1) { T.textContent = "2. Expand the set"; X.textContent = `Research Rabbit suggests related work. Here, ${titles.length - 2} more titles join and link to the ones whose words they share.`; }
      if (stage === 2) { T.textContent = "3. Group by topic"; X.textContent = "Titles are turned into vectors and grouped, so a reviewer reads a few themes instead of a flat list."; }
    }
    function expand() {
      stage = 1; setStage();
      nodes.forEach((n, i) => { [n.tx, n.ty] = circlePos(i, nodes.length, 118); n.el.setAttribute("r", i < 2 ? 10 : 7); });
      edges.forEach(e => e.el.style.opacity = 0.8);
      tween();
    }
    function cluster() {
      stage = 2; setStage();
      const k = Math.min(+$("#k").value, titles.length);
      result = kmeans(vecs, vocab, k);
      const groups = result.cents.map((_, j) => nodes.map((n, i) => i).filter(i => result.asg[i] === j));
      groups.forEach((mem, j) => {
        const [gx, gy] = circlePos(j, groups.length, 92);
        mem.forEach((i, m) => {
          const a = m * 2.4, r = mem.length > 1 ? 13 + 7 * Math.sqrt(m) : 0;
          nodes[i].tx = gx + r * Math.cos(a); nodes[i].ty = gy + r * Math.sin(a);
          nodes[i].el.style.fill = `var(${PALETTE[j % PALETTE.length]})`;
        });
      });
      edges.forEach(e => e.el.style.opacity = result.asg[e.i] === result.asg[e.j] ? 0.9 : 0.12);
      tween();
      const out = $("#clusters"); out.innerHTML = "";
      result.cents.forEach((c, j) => {
        const members = titles.filter((_, i) => result.asg[i] === j); if (!members.length) return;
        const top = vocab.map((w, t) => [w, c[t]]).sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]).join(", ");
        const el = document.createElement("div"); el.className = "cluster"; el.style.setProperty("--c", `var(${PALETTE[j % PALETTE.length]})`);
        el.innerHTML = "<h5></h5><ul></ul>"; el.querySelector("h5").textContent = "Topic: " + top;
        members.forEach(m => { const li = document.createElement("li"); li.textContent = m; el.querySelector("ul").appendChild(li); });
        out.appendChild(el);
      });
    }
    $("#s-expand").addEventListener("click", expand);
    $("#s-cluster").addEventListener("click", cluster);
    $("#s-reset").addEventListener("click", build);
    $("#k").addEventListener("input", e => { $("#kval").textContent = e.target.value; if (stage === 2) cluster(); });
    $("#use-titles").addEventListener("click", () => { build(); $("#t-clu-net").click(); });
    build();
  });

  /* ---------------------------------------------------------------- X-SLR hexagon */
  safe("xslr", () => {
    const PORTS = [
      { n: "Search strategy", l: ["Search", "strategy"], c: ["Databases and sources searched", "Search strings", "Date range and date of each search", "Number of records per source"], a: ["Scopus", "Web of Science", "IEEE Xplore", "Research Rabbit"] },
      { n: "Selection criteria", l: ["Selection", "criteria"], c: ["Inclusion and exclusion criteria", "Screening stages and who screened", "How disagreements were resolved", "Records kept at each stage"], a: ["Rayyan", "Covidence", "Spreadsheet"] },
      { n: "Data extraction", l: ["Data", "extraction"], c: ["Extraction form fields", "Who extracted and how it was checked", "Extracted data for each study"], a: ["Spreadsheet", "Covidence", "Custom form"] },
      { n: "Quality assessment", l: ["Quality", "assessment"], c: ["Checklist or instrument used", "Score for each study", "Threshold or how scores were used"], a: ["Custom checklist", "CASP checklists", "Spreadsheet"] },
      { n: "Analysis and synthesis", l: ["Analysis &", "synthesis"], c: ["Synthesis method", "Categories, themes or topics found", "Charts and tables produced"], a: ["BERTopic", "VOSviewer", "NVivo"] },
      { n: "Reporting", l: ["Reporting"], c: ["Reporting guideline followed", "Flow diagram", "Where data and scripts are shared"], a: ["PRISMA 2020 diagram", "LaTeX / Overleaf", "Zenodo"] }
    ];
    const chosen = PORTS.map(() => 0);
    const svg = $("#hexmap"), NS = "http://www.w3.org/2000/svg", CX = 220, CY = 196;
    const hex = (x, y, r) => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 6 + i * Math.PI / 3; return (x + r * Math.cos(a)).toFixed(1) + "," + (y + r * Math.sin(a)).toFixed(1); }).join(" ");
    let html = "";
    PORTS.forEach((p, i) => { const a = -Math.PI / 2 + i * Math.PI / 3, x = CX + 128 * Math.cos(a), y = CY + 128 * Math.sin(a); p.x = x; p.y = y; html += `<line class="spoke" data-i="${i}" x1="${CX}" y1="${CY}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`; });
    html += `<g class="core"><polygon points="${hex(CX, CY, 62)}"/><text x="${CX}" y="${CY - 4}" text-anchor="middle" font-size="14" font-weight="700">Research</text><text x="${CX}" y="${CY + 14}" text-anchor="middle" font-size="14" font-weight="700">goals</text><text x="${CX}" y="${CY + 32}" text-anchor="middle" font-size="10.5" opacity=".75">core</text></g>`;
    PORTS.forEach((p, i) => {
      const lines = p.l.map((t, k) => `<text x="${p.x.toFixed(1)}" y="${(p.y + 4 + (k - (p.l.length - 1) / 2) * 15).toFixed(1)}" text-anchor="middle" font-size="12.5" font-weight="600">${esc(t)}</text>`).join("");
      const below = i >= 2 && i <= 4, ay = below ? p.y + 58 : p.y - 58;
      html += `<g class="port" data-i="${i}" tabindex="0" role="button" aria-label="${esc(p.n)} port"><polygon points="${hex(p.x, p.y, 46)}"/>${lines}</g>`;
      html += `<g class="adapter" data-i="${i}"><rect x="${(p.x - 52).toFixed(1)}" y="${(ay - 10).toFixed(1)}" width="104" height="20" rx="10"/><text x="${p.x.toFixed(1)}" y="${(ay + 4).toFixed(1)}" text-anchor="middle"></text></g>`;
    });
    svg.innerHTML = html;
    let cur = 0;
    function adapterText(i) { $(`.adapter[data-i="${i}"] text`, svg).textContent = "⇄ " + PORTS[i].a[chosen[i]]; }
    PORTS.forEach((_, i) => adapterText(i));
    function select(i, msg) {
      cur = i; const p = PORTS[i];
      $$(".port", svg).forEach(g => g.classList.toggle("on", +g.dataset.i === i));
      $$(".spoke", svg).forEach(g => g.classList.toggle("on", +g.dataset.i === i));
      $("#port-panel").innerHTML = `<h4>${esc(p.n)} port</h4><p class="note" style="margin:0">Contract: what this port must record, whatever tool is plugged in.</p><ul>${p.c.map(c => `<li>${esc(c)}</li>`).join("")}</ul>
        <label class="f" for="adapter-sel">Adapter (tool)</label><select id="adapter-sel">${p.a.map((a, k) => `<option value="${k}"${k === chosen[i] ? " selected" : ""}>${esc(a)}</option>`).join("")}</select>
        ${msg ? `<p class="swap-msg">${msg}</p>` : `<p class="note">Click another port on the diagram, or swap the tool.</p>`}`;
      $("#adapter-sel").addEventListener("change", e => {
        const before = p.a[chosen[i]]; chosen[i] = +e.target.value; adapterText(i);
        select(i, `Swapped <b>${esc(before)}</b> for <b>${esc(p.a[chosen[i]])}</b>. The contract above did not change, so you can check that the new tool still records every item, and the report keeps a trace of the substitution.`);
      });
    }
    $$(".port", svg).forEach(g => {
      g.addEventListener("click", () => select(+g.dataset.i));
      g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(+g.dataset.i); } });
    });
    select(0);
  });

  /* ---------------------------------------------------------------- Cohen's kappa */
  safe("kappa", () => {
    const cells = $$("table.cm input");
    function kappa() {
      const m = [0, 1, 2].map(r => [0, 1, 2].map(c => Math.max(0, parseFloat(cells[r * 3 + c].value) || 0)));
      const n = m.flat().reduce((a, b) => a + b, 0);
      if (!n) { ["po", "pe", "kap"].forEach(id => document.getElementById(id).textContent = "–"); return; }
      const po = (m[0][0] + m[1][1] + m[2][2]) / n;
      const pe = [0, 1, 2].reduce((s, i) => s + (m[i].reduce((a, b) => a + b, 0) * (m[0][i] + m[1][i] + m[2][i])), 0) / (n * n);
      const k = pe === 1 ? 1 : (po - pe) / (1 - pe);
      $("#po").textContent = (po * 100).toFixed(1) + "%"; $("#pe").textContent = (pe * 100).toFixed(1) + "%"; $("#kap").textContent = k.toFixed(2);
    }
    cells.forEach(c => c.addEventListener("input", kappa));
    kappa();
  });

  /* ---------------------------------------------------------------- fit score (agent/scoring.py) */
  safe("fitscore", () => {
    const W = { skills: 0.5, years: 0.25, domain: 0.25 }, ROLE_BLEND = 0.25, NO_ROLES_CAP = 70;
    const ids = ["skills", "years", "domain", "role"];
    const label = s => s >= 80 ? ["Strong fit", "--paramo"] : s >= 65 ? ["Good fit", "--lake"] : s >= 50 ? ["Possible fit", "--gold"] : ["Stretch", "--clay"];
    function calc() {
      const v = {}; ids.forEach(k => { v[k] = +$("#fs-" + k).value; $(`output[for="fs-${k}"]`).textContent = v[k]; });
      const roles = $("#fs-roles").checked; $("#fs-role-wrap").hidden = !roles;
      const base = v.skills * W.skills + v.years * W.years + v.domain * W.domain;
      const overall = Math.round(roles ? (1 - ROLE_BLEND) * base + ROLE_BLEND * v.role : Math.min(base, NO_ROLES_CAP));
      const [txt, col] = label(overall);
      $("#fs-score").textContent = overall; $("#fs-label").textContent = txt; $("#fs-label").style.color = `var(${col})`;
      const arc = $("#fs-arc"); arc.style.strokeDashoffset = (314.16 * (1 - overall / 100)).toFixed(1); arc.style.stroke = `var(${col})`;
      $("#fs-math").textContent = `base    = 0.50×${v.skills} + 0.25×${v.years} + 0.25×${v.domain} = ${base.toFixed(1)}\n` +
        (roles ? `overall = 0.75×${base.toFixed(1)} + 0.25×${v.role} = ${overall}` : `overall = min(${base.toFixed(1)}, 70) = ${overall}   (no open roles: capped)`);
    }
    ids.forEach(k => $("#fs-" + k).addEventListener("input", calc));
    $("#fs-roles").addEventListener("change", calc);
    calc();
  });

  /* ---------------------------------------------------------------- job watcher filters (job_watcher.py) */
  safe("watcher", () => {
    const F = {
      title_include: ["engineer", "developer", "programmer", "software", "swe", "sde"],
      title_exclude: ["senior", "sr", "staff", "principal", "lead", "manager", "director", "head", "vp", "architect", "intern", "internship", "mechanical", "electrical", "hardware", "firmware", "ios", "android", "sales", "recruiter", "account executive"],
      location_us: ["united states", "usa", "us", "u.s.", "america", "americas", "north america", "oklahoma", "okc", "oklahoma city", "ok"],
      location_include: ["remote", "anywhere", "distributed"],
      location_exclude: ["canada", "toronto", "vancouver", "uk", "united kingdom", "london", "ireland", "dublin", "germany", "berlin", "munich", "france", "paris", "netherlands", "amsterdam", "spain", "madrid", "barcelona", "portugal", "lisbon", "poland", "warsaw", "india", "bangalore", "bengaluru", "hyderabad", "pune", "singapore", "japan", "tokyo", "australia", "sydney", "melbourne", "brazil", "sao paulo", "mexico", "argentina", "colombia", "chile", "costa rica", "emea", "apac", "latam", "europe", "israel", "tel aviv", "korea", "seoul", "switzerland", "zurich", "sweden", "stockholm", "denmark", "copenhagen"],
      us_onsite: false
    };
    const BLOCKERS = {
      "US citizenship required": /\b(u\.?s\.?|united states) citizen(ship)?\b[^.]{0,60}\b(required|only|must)\b|\bmust be (a )?(u\.?s\.?|united states) citizen/i,
      "Security clearance": /\b(security|secret|ts\/sci|top secret) clearance\b|\bactive clearance\b/i,
      "ITAR / export control": /\bitar\b|\bexport control(led)? (regulations|restrictions)\b/i
    };
    const NO_SPONSOR = /\b(not|unable to|cannot|can't|won't|will not|do not|does not)\b[^.]{0,40}\bsponsor|\bno (visa )?sponsorship\b|\bwithout (visa )?sponsorship\b/i;
    const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const termRe = t => new RegExp(`(?<![a-z0-9])${reEsc(t.toLowerCase())}(?![a-z0-9])`);
    const hits = (text, terms) => terms.filter(t => termRe(t).test(text.toLowerCase()));
    const STATES = "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(" ");
    const PLACES = ["california", "new york", "texas", "washington", "massachusetts", "illinois", "colorado", "georgia", "florida", "oregon", "virginia", "north carolina", "pennsylvania", "new jersey", "arizona", "utah", "san francisco", "bay area", "seattle", "austin", "boston", "chicago", "los angeles", "denver", "atlanta", "dallas", "miami", "palo alto", "mountain view", "menlo park", "san jose", "nyc"];
    const isUsPlace = t => new RegExp(`,\\s*(${STATES.join("|")})\\b|\\bUS-(${STATES.join("|")})\\b`).test(t) || hits(t, PLACES).length > 0;
    function placeOk(loc) {
      loc = loc.trim(); if (!loc) return false;
      if (hits(loc, F.location_us).length) return true;
      if (hits(loc, F.location_exclude).length || !hits(loc, F.location_include).length) return false;
      let rest = loc.toLowerCase();
      F.location_include.concat(["global", "worldwide", "flexible", "hybrid", "or"]).forEach(t => { rest = rest.replace(new RegExp(`(?<![a-z0-9])${reEsc(t)}(?![a-z0-9])`, "g"), " "); });
      return !rest.replace(/[\W_]+/g, "");
    }
    function locationCheck(loc) {
      if (!loc.trim()) return [true, "No location given: left for scoring to decide."];
      const us = hits(loc, F.location_us);
      if (us.length) return [true, `Names the US or Oklahoma (“${us[0]}”).`];
      if (isUsPlace(loc)) return [false, "A US city or state, but on-site outside Oklahoma is turned off (us_onsite: false) and the job isn't marked remote."];
      if (placeOk(loc)) return [true, "Remote, and no other country is named."];
      const foreign = hits(loc, F.location_exclude);
      if (foreign.length) return [false, `Names a non-US place (“${foreign[0]}”).`];
      return [false, "Not remote and not in the US or Oklahoma."];
    }
    const PRESETS = [
      ["Passes", "Software Engineer, Backend", "Remote - US", "Build data pipelines in Python and PostgreSQL. We do not sponsor visas."],
      ["Senior title", "Senior Software Engineer", "Remote", "Lead the platform team."],
      ["Remote in Europe", "Backend Engineer", "Remote (Poland, United Kingdom)", "Work on our Java services."],
      ["On-site SF", "Software Developer", "San Francisco, CA", "Join our office five days a week."],
      ["Needs clearance", "Software Engineer, Platform", "Oklahoma City, OK", "Candidates must be a U.S. citizen and hold an active clearance."],
      ["Data role in OKC", "Data Engineer", "Oklahoma City, OK", "Spark, Airflow and SQL."]
    ];
    const box = $("#jw-presets");
    PRESETS.forEach((p, i) => {
      const b = document.createElement("button"); b.type = "button"; b.className = "chip"; b.textContent = p[0];
      b.addEventListener("click", () => { [$("#jw-title").value, $("#jw-loc").value, $("#jw-desc").value] = p.slice(1); $$(".chip", box).forEach(x => x.setAttribute("aria-pressed", String(x === b))); run(); });
      box.appendChild(b); if (i === 0) setTimeout(() => b.click());
    });
    function run() {
      const title = $("#jw-title").value, loc = $("#jw-loc").value, desc = $("#jw-desc").value;
      const steps = [];
      const inc = hits(title, F.title_include);
      steps.push([inc.length > 0, "Title has an engineering word", inc.length ? `Matched “${inc[0]}”.` : "None of: engineer, developer, programmer, software, swe, sde."]);
      const exc = hits(title, F.title_exclude);
      steps.push([exc.length === 0, "Title isn't excluded", exc.length ? `Contains “${exc[0]}” (e.g. senior, staff, lead, manager…).` : "No senior, staff, lead, manager or non-software words."]);
      const [lok, lwhy] = locationCheck(loc);
      steps.push([lok, "Location works from Oklahoma", lwhy]);
      const blk = Object.entries(BLOCKERS).filter(([, re]) => re.test(desc)).map(([k]) => k);
      steps.push([blk.length === 0, "No hard blockers", blk.length ? `Found: ${blk.join(", ")}. Dropped and never checked again.` : "No citizenship, clearance or ITAR requirement found."]);
      let failed = false;
      $("#jw-pipe").innerHTML = steps.map(([ok, name, why]) => {
        const cls = failed ? "skip" : ok ? "ok" : "no"; if (!ok && !failed) failed = true;
        return `<li class="${cls}"><span class="ic" aria-hidden="true">${cls === "ok" ? "✓" : cls === "no" ? "✕" : "–"}</span><div><b>${name}</b><span>${cls === "skip" ? "Not reached." : esc(why)}</span></div></li>`;
      }).join("") + (!failed && NO_SPONSOR.test(desc) ? `<li class="warn"><span class="ic" aria-hidden="true">!</span><div><b>Note added</b><span>Says it won't sponsor visas. Kept, since I'm authorized to work in the US.</span></div></li>` : "");
      $("#jw-result").textContent = failed ? "Filtered out before any Claude call, so it costs nothing." : "Kept: Claude scores it against my resume, and if the fit is 55 or higher it goes into the email digest.";
      $("#jw-result").style.color = failed ? "var(--clay)" : "var(--paramo)";
    }
    ["#jw-title", "#jw-loc", "#jw-desc"].forEach(s => $(s).addEventListener("input", () => { $$(".chip", box).forEach(x => x.setAttribute("aria-pressed", "false")); run(); }));
  });

  /* ---------------------------------------------------------------- Optimus Manager Indicator mock */
  safe("optimus", () => {
    let mode = "intel"; const NAMES = { intel: "Intel", hybrid: "Hybrid", nvidia: "NVIDIA" };
    const ind = $("#g-ind"), menu = $("#g-menu"), dlg = $("#g-dialog"), term = $("#g-term");
    let pending = null;
    const log = s => { term.textContent += "\n" + s; term.scrollTop = term.scrollHeight; };
    function openMenu(open) {
      menu.hidden = !open; ind.setAttribute("aria-expanded", String(open));
      if (!open) return;
      menu.innerHTML = `<div class="hd">NVIDIA PRIME Profiles</div>` +
        ["intel", "hybrid", "nvidia"].filter(m => m !== mode).map(m => `<button type="button" role="menuitem" data-m="${m}">Switch to ${m.toUpperCase()}</button>`).join("") +
        `<hr><button type="button" role="menuitem" data-m="prefs">Preferences</button>`;
      $$("button", menu).forEach(b => b.addEventListener("click", () => {
        openMenu(false);
        if (b.dataset.m === "prefs") { log("$ gnome-extensions prefs optimus-manager-indicator@andr3slelouch.github.com"); return; }
        pending = b.dataset.m; $("#g-q").textContent = `Restart X server to switch on ${pending}?`; dlg.hidden = false; $("#g-yes").focus();
      }));
      $("button", menu).focus();
    }
    ind.addEventListener("click", e => { e.stopPropagation(); openMenu(menu.hidden); });
    document.addEventListener("click", e => { if (!menu.hidden && !menu.contains(e.target)) openMenu(false); });
    $("#gnome").addEventListener("keydown", e => { if (e.key === "Escape") { openMenu(false); dlg.hidden = true; ind.focus(); } });
    $("#g-no").addEventListener("click", () => { dlg.hidden = true; log("# cancelled, still on " + NAMES[mode]); ind.focus(); });
    $("#g-yes").addEventListener("click", () => {
      dlg.hidden = true; log(`$ optimus-manager --no-confirm --switch ${pending}`); log(`# session restarts… now on ${NAMES[pending]}`);
      mode = pending; $("#g-mode").textContent = NAMES[mode]; ind.focus();
    });
    $("#g-showtemp").addEventListener("change", e => { $("#g-temp").hidden = !e.target.checked; log(`$ gsettings set org.gnome.shell.extensions.optimus-manager-indicator show-gpu-temperature ${e.target.checked}`); });
    const now = new Date(); $("#g-clock").textContent = now.toLocaleDateString("en-US", { weekday: "short" }) + " " + now.toTimeString().slice(0, 5);
  });

  /* ---------------------------------------------------------------- PoliCal ICS -> Trello */
  safe("polical", () => {
    const pad = n => String(n).padStart(2, "0");
    const icsDate = d => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
    const day = n => { const d = new Date(); d.setUTCDate(d.getUTCDate() + n); d.setUTCHours(4, 59, 0, 0); return d; };
    const ev = (uid, sum, cat, n) => `BEGIN:VEVENT\nUID:${uid}\nSUMMARY:${sum}\nCATEGORIES:${cat}\nDTEND:${icsDate(day(n))}\nEND:VEVENT`;
    $("#pc-ics").value = ["BEGIN:VCALENDAR",
      ev(101, "Lab 3: Linked lists", "Data Structures", 3), ev(102, "Quiz: Normal forms", "Databases", 5),
      ev(103, "Project milestone 2", "Software Engineering", 9), ev(104, "Lab 4: Hash tables", "Data Structures", 12),
      ev(105, "Essay draft", "Technical Writing", -2), "END:VCALENDAR"].join("\n");
    const parse = s => { const m = s.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?$/); return m ? new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6])) : null; };
    function run() {
      const blocks = $("#pc-ics").value.split("BEGIN:VEVENT").slice(1);
      const now = new Date(), lists = {}, skipped = [];
      blocks.forEach(b => {
        const get = k => (b.match(new RegExp("^" + k + "[^:]*:(.*)$", "m")) || [])[1]?.trim() || "";
        const end = parse(get("DTEND")), title = get("SUMMARY") || "(untitled)", cat = get("CATEGORIES") || "No course";
        if (!end || end <= now) { skipped.push(title); return; }
        (lists[cat] = lists[cat] || []).push({ title, end });
      });
      const fmt = d => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      const names = Object.keys(lists);
      $("#pc-board").innerHTML = names.length ? names.map(n => `<div class="blist"><h5>${esc(n)}</h5>${lists[n].sort((a, b) => a.end - b.end).map(c => `<div class="card">${esc(c.title)}<br><time>Due ${fmt(c.end)}</time></div>`).join("")}</div>`).join("")
        : `<p class="note">No upcoming tasks in the feed.</p>`;
      $("#pc-skipped").textContent = skipped.length ? `Skipped (already past due): ${skipped.join(", ")}.` : "";
    }
    $("#pc-ics").addEventListener("input", run); run();
  });

  /* ---------------------------------------------------------------- GNOME wallpaper XML */
  safe("wallpaper", () => {
    const dirIn = $("#wp-dir"), filesIn = $("#wp-files");
    function run() {
      const dir = dirIn.value.trim() || "Wallpapers";
      const files = filesIn.value.split("\n").map(s => s.trim()).filter(Boolean).sort();
      const base = `/home/you/Pictures/Wallpapers/${dir}`;
      const msg = $("#wp-msg");
      if (files.length !== 2) {
        $("#wp-out").textContent = `# ${dir}/ has ${files.length} file${files.length === 1 ? "" : "s"}: no XML written`;
        msg.innerHTML = "The script only writes XML for folders with exactly two files, a light one and a dark one."; return;
      }
      $("#wp-out").textContent = `<?xml version="1.0"?>\n<!DOCTYPE wallpapers SYSTEM "gnome-wp-list.dtd">\n<wallpapers>\n  <wallpaper deleted="false">\n    <name>${dir}</name>\n    <filename>${base}/${files[0]}</filename>\n    <filename-dark>${base}/${files[1]}</filename-dark>\n    <options>zoom</options>\n    <shade_type>solid</shade_type>\n    <pcolor>#3465a4</pcolor>\n    <scolor>#000000</scolor>\n  </wallpaper>\n</wallpapers>`;
      const num = f => +(f.match(/\d+/) || [NaN])[0];
      const numericOrder = [...files].sort((a, b) => num(a) - num(b));
      if (!isNaN(num(files[0])) && !isNaN(num(files[1])) && numericOrder[0] !== files[0]) {
        msg.innerHTML = `Careful: sorted alphabetically, <code>${esc(files[0])}</code> comes first, so it becomes the <b>light</b> wallpaper. That's why the README recommends names like <code>01-</code> and <code>02-</code>.`;
      } else msg.innerHTML = `Saved as <code>${esc(dir)}.xml</code>. The helper script copies it to <code>/usr/share/gnome-background-properties/</code>.`;
    }
    dirIn.addEventListener("input", run); filesIn.addEventListener("input", run);
    $$("#p-wall .chip").forEach(b => b.addEventListener("click", () => { filesIn.value = b.dataset.files; $$("#p-wall .chip").forEach(x => x.setAttribute("aria-pressed", String(x === b))); run(); }));
    run();
  });

  /* ---------------------------------------------------------------- photos (assets/data/photos.json) */
  safe("photos", () => {
    if (location.protocol === "file:") return;
    fetch("/assets/data/photos.json").then(r => r.ok ? r.json() : []).then(list => {
      if (!Array.isArray(list) || !list.length) return;
      $("#photos").hidden = false; $("#nav-photos").hidden = false;
      const g = $("#gallery"), lb = $("#lightbox");
      list.forEach(p => {
        const f = document.createElement("figure");
        f.innerHTML = `<button type="button"><img loading="lazy" alt=""></button><figcaption><span></span></figcaption>`;
        const img = f.querySelector("img"); img.src = p.src; img.alt = p.alt || p.caption || ""; if (p.pos) img.style.objectPosition = p.pos;
        f.querySelector("figcaption").prepend(document.createTextNode(p.caption || ""));
        f.querySelector("figcaption span").textContent = [p.event, p.date].filter(Boolean).join(" · ");
        f.querySelector("button").addEventListener("click", () => {
          $("#lb-img").src = p.src; $("#lb-img").alt = img.alt; $("#lb-cap").textContent = [p.caption, p.event, p.date].filter(Boolean).join(" · ");
          if (lb.showModal) lb.showModal();
        });
        g.appendChild(f);
      });
      $("#lb-close").addEventListener("click", () => lb.close());
      lb.addEventListener("click", e => { if (e.target === lb) lb.close(); });
    }).catch(() => {});
  });

  /* ---------------------------------------------------------------- ICEDEG: co-authorship network */
  safe("coauth", () => {
    const svg = $("#co-net"); if (!svg) return;
    const NS = "http://www.w3.org/2000/svg", W = 420, H = 320;
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));

    // Synthetic network: four ordinary research groups, one tight "unusual" group, a few bridges.
    const sizes = [10, 9, 8, 7], N = sizes.reduce((a, b) => a + b, 0) + 5, groupOf = [], E = new Map();
    sizes.forEach((sz, g) => { for (let i = 0; i < sz; i++) groupOf.push(g); });
    for (let i = 0; i < 5; i++) groupOf.push(4);
    const key = (a, b) => a < b ? a + "-" + b : b + "-" + a;
    const add = (a, b, w) => { if (a !== b) E.set(key(a, b), (E.get(key(a, b)) || 0) + w); };
    for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) {
      const same = groupOf[a] === groupOf[b];
      if (same && groupOf[a] === 4) add(a, b, ri(8, 12));
      else if (same && rnd() < 0.42) add(a, b, rnd() < 0.75 ? ri(1, 2) : ri(3, 5));
      else if (!same && rnd() < 0.025) add(a, b, 1);
    }
    add(3, 12, 2); add(14, 22, 2); add(24, 31, 1); add(0, 28, 1); add(9, 35, 1);
    const allEdges = [...E].map(([k, w]) => { const [a, b] = k.split("-").map(Number); return { a, b, w }; });
    const sortedW = allEdges.map(e => e.w).sort((x, y) => x - y), medianW = sortedW[Math.floor(sortedW.length / 2)];

    // Deterministic force layout, computed once.
    const anchor = g => { const a = -Math.PI / 2 + g * 2 * Math.PI / 5; return { x: W / 2 + 120 * Math.cos(a), y: H / 2 + 105 * Math.sin(a) }; };
    const P = groupOf.map(g => { const c = anchor(g); return { x: c.x + (rnd() - 0.5) * 60, y: c.y + (rnd() - 0.5) * 60 }; });
    for (let it = 0; it < 400; it++) {
      const F = P.map(() => ({ x: 0, y: 0 })), t = 1 - it / 400;
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
        const dx = P[i].x - P[j].x, dy = P[i].y - P[j].y, d2 = dx * dx + dy * dy + 0.01, f = 1400 / d2;
        F[i].x += dx * f; F[i].y += dy * f; F[j].x -= dx * f; F[j].y -= dy * f;
      }
      allEdges.forEach(({ a, b, w }) => { const dx = P[b].x - P[a].x, dy = P[b].y - P[a].y, d = Math.hypot(dx, dy) || 1, f = (d - 38) * 0.03; F[a].x += dx / d * f; F[a].y += dy / d * f; F[b].x -= dx / d * f; F[b].y -= dy / d * f; });
      P.forEach((p, i) => { const c = anchor(groupOf[i]); F[i].x += (c.x - p.x) * 0.04; F[i].y += (c.y - p.y) * 0.04; const m = Math.hypot(F[i].x, F[i].y) || 1, s = Math.min(m, 8 * t + 0.5); p.x += F[i].x / m * s; p.y += F[i].y / m * s; });
    }
    const xs = P.map(p => p.x), ys = P.map(p => p.y), mnx = Math.min(...xs), mxx = Math.max(...xs), mny = Math.min(...ys), mxy = Math.max(...ys);
    P.forEach(p => { p.x = 18 + (p.x - mnx) / (mxx - mnx || 1) * (W - 36); p.y = 18 + (p.y - mny) / (mxy - mny || 1) * (H - 36); });

    // Simplified Louvain: local moving, then greedy merging of whole communities while modularity rises.
    function louvain(edges) {
      const adj = Array.from({ length: N }, () => new Map()), k = new Array(N).fill(0); let m2 = 0;
      edges.forEach(({ a, b, w }) => { adj[a].set(b, w); adj[b].set(a, w); k[a] += w; k[b] += w; m2 += 2 * w; });
      const com = [...Array(N).keys()], tot = k.slice();
      if (!m2) return { com, q: 0 };
      for (let moved = true, pass = 0; moved && pass < 20; pass++) {
        moved = false;
        for (let i = 0; i < N; i++) {
          if (!k[i]) continue;
          const links = new Map(); adj[i].forEach((w, j) => links.set(com[j], (links.get(com[j]) || 0) + w));
          const own = com[i]; tot[own] -= k[i];
          let best = own, gain = (links.get(own) || 0) - tot[own] * k[i] / m2;
          links.forEach((w, c) => { const g = w - tot[c] * k[i] / m2; if (g > gain + 1e-9) { gain = g; best = c; } });
          com[i] = best; tot[best] += k[i]; if (best !== own) moved = true;
        }
      }
      for (;;) {
        const between = new Map(); let best = null, bestGain = 1e-9;
        edges.forEach(({ a, b, w }) => { const x = com[a], y = com[b]; if (x !== y) { const kk = x < y ? x + "-" + y : y + "-" + x; between.set(kk, (between.get(kk) || 0) + w); } });
        between.forEach((w, kk) => { const [x, y] = kk.split("-").map(Number), g = 2 * (w / m2 - tot[x] * tot[y] / (m2 * m2)); if (g > bestGain) { bestGain = g; best = [x, y]; } });
        if (!best) break;
        const [x, y] = best; for (let i = 0; i < N; i++) if (com[i] === y) com[i] = x; tot[x] += tot[y]; tot[y] = 0;
      }
      let q = 0; const inW = {}, dg = {};
      edges.forEach(({ a, b, w }) => { if (com[a] === com[b]) inW[com[a]] = (inW[com[a]] || 0) + 2 * w; });
      for (let i = 0; i < N; i++) dg[com[i]] = (dg[com[i]] || 0) + k[i];
      Object.keys(dg).forEach(c => { q += (inW[c] || 0) / m2 - Math.pow(dg[c] / m2, 2); });
      return { com, q };
    }

    const gE = document.createElementNS(NS, "g"), gN = document.createElementNS(NS, "g"); svg.append(gE, gN);
    const lineEls = allEdges.map(e => { const l = document.createElementNS(NS, "line"); l.setAttribute("x1", P[e.a].x.toFixed(1)); l.setAttribute("y1", P[e.a].y.toFixed(1)); l.setAttribute("x2", P[e.b].x.toFixed(1)); l.setAttribute("y2", P[e.b].y.toFixed(1)); l.setAttribute("stroke-width", (0.8 + Math.sqrt(e.w) * 0.9).toFixed(2)); gE.appendChild(l); return l; });
    const name = i => "Author " + String(i + 1).padStart(2, "0");
    let state = { detect: false, flag: false, min: 1, view: null, focus: -1 };
    const dots = P.map((p, i) => {
      const c = document.createElementNS(NS, "circle");
      c.setAttribute("cx", p.x.toFixed(1)); c.setAttribute("cy", p.y.toFixed(1)); c.setAttribute("tabindex", "0"); c.setAttribute("role", "button");
      const show = () => { state.focus = i; paint(); };
      c.addEventListener("mouseenter", show); c.addEventListener("focus", show); c.addEventListener("click", show);
      gN.appendChild(c); return c;
    });
    svg.addEventListener("mouseleave", () => { state.focus = -1; paint(); });

    function compute() {
      const edges = allEdges.filter(e => e.w >= state.min), deg = new Array(N).fill(0), wdeg = new Array(N).fill(0);
      edges.forEach(({ a, b, w }) => { deg[a]++; deg[b]++; wdeg[a] += w; wdeg[b] += w; });
      const active = deg.filter(d => d > 0).length, { com, q } = louvain(edges);
      const groups = {}; com.forEach((c, i) => { if (deg[i]) (groups[c] = groups[c] || []).push(i); });
      const order = Object.values(groups).sort((x, y) => y.length - x.length || x[0] - y[0]), idx = {};
      order.forEach((g, n) => g.forEach(i => idx[i] = n));
      const flagged = new Set();
      order.forEach(g => {
        if (g.length < 3) return; const inside = edges.filter(e => g.includes(e.a) && g.includes(e.b));
        const dens = 2 * inside.length / (g.length * (g.length - 1)), meanW = inside.reduce((s, e) => s + e.w, 0) / (inside.length || 1);
        if (dens >= 0.9 && meanW >= 3 * medianW) g.forEach(i => flagged.add(i));
      });
      state.view = { edges, deg, wdeg, active, q, idx, nCom: order.filter(g => g.length > 1).length, flagged };
    }
    function paint() {
      const v = state.view, f = state.focus;
      lineEls.forEach((l, n) => {
        const e = allEdges[n], on = e.w >= state.min, lit = f < 0 || e.a === f || e.b === f;
        l.style.opacity = on ? (lit ? 1 : 0.15) : 0;
        l.classList.toggle("hot", state.flag && v.flagged.has(e.a) && v.flagged.has(e.b));
      });
      dots.forEach((c, i) => {
        const iso = !v.deg[i], col = iso ? "var(--line)" : state.detect ? `var(${PALETTE[v.idx[i] % PALETTE.length]})` : "var(--muted)";
        c.style.fill = col; c.setAttribute("r", (iso ? 3.5 : 4 + Math.sqrt(v.wdeg[i]) * 0.9).toFixed(1));
        c.classList.toggle("flagged", state.flag && v.flagged.has(i));
        c.style.opacity = f < 0 || f === i || v.edges.some(e => (e.a === f && e.b === i) || (e.b === f && e.a === i)) ? 1 : 0.3;
        c.setAttribute("aria-label", `${name(i)}: ${v.deg[i]} co-authors, ${v.wdeg[i]} shared papers`);
      });
      $("#co-tip").textContent = f < 0 ? "Hover or tap an author to see their links."
        : `${name(f)} · ${v.deg[f]} co-author${v.deg[f] === 1 ? "" : "s"} · ${v.wdeg[f]} shared papers` + (state.detect && v.deg[f] ? ` · community ${v.idx[f] + 1}` : "") + (state.flag && v.flagged.has(f) ? " · in a flagged group" : "");
    }
    function stats() {
      const v = state.view, n = v.active;
      $("#co-n").textContent = n; $("#co-m").textContent = v.edges.length;
      $("#co-d").textContent = n > 1 ? (2 * v.edges.length / (n * (n - 1))).toFixed(3) : "–";
      $("#co-c").textContent = state.detect ? v.nCom : "–"; $("#co-q").textContent = state.detect ? v.q.toFixed(2) : "–";
      const X = $("#co-explain");
      if (state.flag) X.textContent = v.flagged.size ? `${v.flagged.size} authors form a group where almost everyone published with everyone, about ${Math.round(v.edges.filter(e => v.flagged.has(e.a) && v.flagged.has(e.b)).reduce((s, e) => s + e.w, 0) / Math.max(1, v.edges.filter(e => v.flagged.has(e.a) && v.flagged.has(e.b)).length) / medianW)}× as often as the typical pair (median ${medianW} shared paper${medianW === 1 ? "" : "s"}).` : "No group passes the flag at this threshold.";
      else if (state.detect) X.textContent = `Modularity above about 0.3 usually means real group structure. Raise the threshold to keep only strong links and watch the network break apart.`;
      else X.textContent = "Thicker lines mean more papers written together. Density is the share of possible links that exist; modularity says how cleanly the network splits into groups.";
    }
    const update = () => { compute(); paint(); stats(); };
    const toggle = (btn, k) => btn.addEventListener("click", () => { state[k] = !state[k]; if (k === "flag" && state.flag) state.detect = true; $("#co-detect").setAttribute("aria-pressed", String(state.detect)); $("#co-flag").setAttribute("aria-pressed", String(state.flag)); update(); });
    toggle($("#co-detect"), "detect"); toggle($("#co-flag"), "flag");
    $("#co-min").addEventListener("input", e => { state.min = +e.target.value; $("#co-minval").textContent = state.min; update(); });
    update();
  });
})();
