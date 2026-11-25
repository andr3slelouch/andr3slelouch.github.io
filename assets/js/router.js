/* PolyFuseQL query-router demo. Any element with [data-router] gets wired up.
   Simplified illustration: one store and no analytical clause -> pushed down; otherwise -> Spark. */
(function () {
  const ENGINES = [
    ["postgres", "PostgreSQL", "--lake"], ["redis", "Redis", "--clay"], ["neo4j", "Neo4j", "--paramo"],
    ["mongodb", "MongoDB", "--gold"], ["cassandra", "Cassandra", "--plum"]
  ];
  const NS = "http://www.w3.org/2000/svg";

  function init(root) {
    const g = root.querySelector(".engines"), W = 520, bw = 92, gap = (W - bw * 5) / 6;
    const el = {};
    ENGINES.forEach(([id, label, color], i) => {
      const x = gap + i * (bw + gap), cx = x + bw / 2;
      const direct = document.createElementNS(NS, "path"); direct.setAttribute("class", "wire");
      direct.setAttribute("d", `M260 48 C 260 70, ${cx} 140, ${cx} 178`); g.appendChild(direct);
      const via = document.createElementNS(NS, "path"); via.setAttribute("class", "wire");
      via.setAttribute("d", `M260 124 C 260 150, ${cx} 150, ${cx} 178`); g.appendChild(via);
      const n = document.createElementNS(NS, "g"); n.setAttribute("class", "node");
      n.innerHTML = `<rect x="${x}" y="178" width="${bw}" height="40" rx="8"/><circle cx="${x + 9}" cy="198" r="4" style="fill:var(${color})"/><text x="${cx + 6}" y="203" text-anchor="middle" font-size="12.5">${label}</text>`;
      g.appendChild(n);
      el[id] = { direct, via, node: n };
    });
    const ta = root.querySelector("textarea.sql"), verdict = root.querySelector(".verdict");
    const spark = root.querySelector(".spark"), wSpark = root.querySelector(".w-spark");
    const chips = [...root.querySelectorAll(".chip")];

    function route() {
      const q = ta.value.toLowerCase();
      const used = ENGINES.filter(([id]) => new RegExp("\\b" + id + "\\.").test(q)).map(([id]) => id);
      const analytic = /\b(join|group\s+by|order\s+by|union|having|count\(|sum\(|avg\()/.test(q);
      const viaSpark = used.length > 1 || (analytic && used.length > 0);
      root.querySelectorAll(".wire,.node,.spark").forEach(e => e.classList.remove("on"));
      if (!used.length) {
        verdict.innerHTML = "Reference a table as <code>engine.table</code>, for example <code>postgres.customers</code> or <code>mongodb.orders</code>.";
        return;
      }
      used.forEach(id => { el[id].node.classList.add("on"); el[id][viaSpark ? "via" : "direct"].classList.add("on"); });
      if (viaSpark) {
        spark.classList.add("on"); wSpark.classList.add("on");
        verdict.innerHTML = `<b>Routed to Spark federation.</b> ${used.length > 1 ? "The query spans " + used.length + " stores" : "The query is analytical"}, so Spark reads from each source and runs the ${analytic ? "join or aggregation" : "query"} in one plan.`;
      } else {
        verdict.innerHTML = `<b>Pushed down to ${ENGINES.find(e => e[0] === used[0])[1]}.</b> A simple single-store query runs natively, so the middleware adds almost no latency.`;
      }
    }
    chips.forEach(c => c.addEventListener("click", () => {
      chips.forEach(x => x.setAttribute("aria-pressed", "false"));
      c.setAttribute("aria-pressed", "true"); ta.value = c.dataset.q; route();
    }));
    ta.addEventListener("input", () => { chips.forEach(x => x.setAttribute("aria-pressed", "false")); route(); });
    (chips[+root.dataset.start || 0] || chips[0]).click();
  }
  document.querySelectorAll("[data-router]").forEach(init);
})();
