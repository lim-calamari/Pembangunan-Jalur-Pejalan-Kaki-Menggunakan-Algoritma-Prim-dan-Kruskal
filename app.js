let VERTICES = [];
let DEFAULT_EDGES = [];

    const $ = (id) => document.getElementById(id);
    const edgeKey = (a, b) => [a, b].sort().join("-");
    const getName = (code) => VERTICES.find((vertex) => vertex.code === code).name;

    let edges = [];
    let chosen = [];
    let activeEdge = null;
    let activeTrace = null;
    let playTimer = null;

    function unreachableVertices(graphEdges) {
      const reached = new Set([VERTICES[0].code]);
      let changed = true;

      while (changed) {
        changed = false;
        graphEdges.forEach(({ a, b }) => {
          if (reached.has(a) && !reached.has(b)) {
            reached.add(b);
            changed = true;
          }
          if (reached.has(b) && !reached.has(a)) {
            reached.add(a);
            changed = true;
          }
        });
      }

      return VERTICES.filter((vertex) => !reached.has(vertex.code));
    }

    function tracePrim(graphEdges) {
      const reached = new Set([VERTICES[0].code]);
      const result = [];
      const steps = [{
        edge: null,
        accepted: [],
        message: `Mulai dari gedung ${VERTICES[0].code} (${getName(VERTICES[0].code)}).`
      }];

      while (reached.size < VERTICES.length) {
        const candidates = graphEdges
          .filter((edge) => reached.has(edge.a) !== reached.has(edge.b))
          .sort((a, b) => a.w - b.w);

        if (!candidates.length) return null;

        const edge = candidates[0];
        result.push(edge);
        reached.add(edge.a);
        reached.add(edge.b);
        steps.push({
          edge,
          accepted: [...result],
          message: `Pilih ${edge.a} - ${edge.b} (${edge.w} m), jalur terpendek yang menghubungkan gedung terjangkau dengan gedung baru.`
        });
      }

      return { edges: result, steps };
    }

    function traceKruskal(graphEdges) {
      const parent = {};
      VERTICES.forEach((vertex) => {
        parent[vertex.code] = vertex.code;
      });

      const find = (code) => {
        if (parent[code] !== code) {
          parent[code] = find(parent[code]);
        }
        return parent[code];
      };

      const result = [];
      const steps = [{
        edge: null,
        accepted: [],
        message: "Urutkan semua jalur berdasarkan jarak, dari yang terpendek."
      }];

      for (const edge of [...graphEdges].sort((a, b) => a.w - b.w)) {
        const rootA = find(edge.a);
        const rootB = find(edge.b);
        const accepted = rootA !== rootB;

        if (accepted) {
          parent[rootA] = rootB;
          result.push(edge);
        }
        steps.push({
          edge,
          accepted: [...result],
          message: accepted
            ? `Terima ${edge.a} - ${edge.b} (${edge.w} m); jalur ini menghubungkan dua komponen berbeda.`
            : `Lewati ${edge.a} - ${edge.b} (${edge.w} m); jalur ini membentuk siklus.`
        });
        if (result.length === VERTICES.length - 1) break;
      }

      return result.length === VERTICES.length - 1 ? { edges: result, steps } : null;
    }

    function resetData() {
      edges = DEFAULT_EDGES.map(([a, b, w]) => ({ a, b, w }));
      setMessage("");
      invalidate();
      renderRows();
    }

    function setMessage(text, type = "") {
      const message = $("formMsg");
      message.textContent = text;
      message.className = type;
      drawGraph();
    }

    function invalidate() {
      stopTracePlayback();
      chosen = [];
      activeEdge = null;
      activeTrace = null;
      $("resultBox").innerHTML = '<div class="notice">Belum ada hasil perhitungan.</div>';
      drawGraph();
    }

    function stopTracePlayback() {
      if (playTimer) {
        clearInterval(playTimer);
        playTimer = null;
      }
    }

    function addEdge() {
      const a = $("selA").value;
      const b = $("selB").value;
      const rawWeight = $("inW").value;
      const w = Number(rawWeight);

      if (!a || !b) {
        setMessage("Pilih gedung asal dan gedung tujuan.", "error");
        return;
      }
      if (a === b) {
        setMessage("Gedung asal dan tujuan harus berbeda.", "error");
        return;
      }
      if (edges.some((edge) => edgeKey(edge.a, edge.b) === edgeKey(a, b))) {
        setMessage("Jalur kedua gedung tersebut sudah tercatat.", "error");
        return;
      }
      if (rawWeight === "" || !Number.isFinite(w) || w <= 0) {
        setMessage("Masukkan jarak positif dalam satuan meter.", "error");
        return;
      }

      edges.push({ a, b, w });
      $("inW").value = "";
      setMessage(`Jalur ${a} - ${b} ditambahkan: ${w} meter.`, "success");
      invalidate();
      renderRows();
    }

    function removeEdge(index) {
      const edge = edges[index];
      edges.splice(index, 1);
      setMessage(`Jalur ${edge.a} - ${edge.b} dihapus.`, "success");
      invalidate();
      renderRows();
    }

    function editWeight(index, input) {
      const w = Number(input.value);

      if (input.value === "" || !Number.isFinite(w) || w <= 0) {
        input.value = edges[index].w;
        setMessage("Jarak harus berupa angka positif.", "error");
        return;
      }

      if (w === edges[index].w) return;

      edges[index].w = w;
      setMessage(
        `Jarak ${edges[index].a} - ${edges[index].b} diubah menjadi ${w} meter.`,
        "success"
      );
      invalidate();
    }

    function renderRows() {
      $("rows").innerHTML = edges.map((edge, index) => `
        <tr>
          <td>${index + 1}</td>
          <td><span class="node-code">${edge.a}</span>${getName(edge.a)}</td>
          <td><span class="node-code">${edge.b}</span>${getName(edge.b)}</td>
          <td>
            <input
              type="number"
              min="1"
              step="any"
              value="${edge.w}"
              aria-label="Jarak ${edge.a}-${edge.b}"
              data-edit-index="${index}"
            >
          </td>
          <td><button class="danger" type="button" data-remove-index="${index}">Hapus</button></td>
        </tr>
      `).join("") || `
        <tr>
          <td colspan="5" class="empty">Belum ada jalur dalam jaringan.</td>
        </tr>
      `;
    }

    function wrapLabel(name) {
      const words = name.split(" ");
      const lines = [];
      let current = "";

      words.forEach((word) => {
        if (current && (current + " " + word).length > 19) {
          lines.push(current);
          current = word;
        } else {
          current = current ? current + " " + word : word;
        }
      });

      if (current) lines.push(current);
      return lines;
    }

    function drawGraph() {
      $("edgeCount").textContent =
        `${VERTICES.length} gedung · ${edges.length} jalur tersimpan` +
        (chosen.length ? ` · ${chosen.length} jalur MST` : "");

      const graph = $("graph");
      const graphWidth = graph.getBoundingClientRect().width || 1000;
      const graphHeaderHeight = document.querySelector(".graph-section .card-header")
        .getBoundingClientRect().height;
      const desktopLayout = window.matchMedia("(min-width: 901px)").matches;
      const minimumHeight = window.matchMedia("(max-width: 650px)").matches ? 330 : 420;
      const graphHeight = desktopLayout
        ? Math.max(
            minimumHeight,
            document.querySelector(".side").getBoundingClientRect().height - graphHeaderHeight - 2
          )
        : Math.max(minimumHeight, graphWidth * 0.62);
      const viewBoxHeight = 1000 * graphHeight / graphWidth;
      graph.style.height = `${graphHeight}px`;
      graph.setAttribute("viewBox", `0 0 1000 ${viewBoxHeight}`);

      const centerX = 500;
      const centerY = viewBoxHeight / 2;
      const radiusX = 340;
      const radiusY = Math.min(340, viewBoxHeight * 0.37);
      const positions = {};

      VERTICES.forEach((vertex, index) => {
        const angle = -Math.PI / 2 + (2 * Math.PI * index) / VERTICES.length;
        positions[vertex.code] = {
          x: centerX + radiusX * Math.cos(angle),
          y: centerY + radiusY * Math.sin(angle),
          c: Math.cos(angle),
          s: Math.sin(angle)
        };
      });

      const vertexLabels = VERTICES.map((vertex) => {
        const p = positions[vertex.code];
        const lines = wrapLabel(vertex.name);
        let labelX;
        let labelY;
        let anchor;

        if (Math.abs(p.c) < 0.25) {
          anchor = "middle";
          labelX = p.x;
          labelY = p.s < 0 ? p.y - 34 - (lines.length - 1) * 15 : p.y + 42;
        } else {
          anchor = p.c > 0 ? "start" : "end";
          labelX = p.x + (p.c > 0 ? 34 : -34);
          labelY = p.y + 4 - (lines.length - 1) * 7.5;
        }

        return { vertex, p, lines, labelX, labelY, anchor };
      });

      const obstacles = [];
      vertexLabels.forEach(({ p, lines, labelX, labelY, anchor }) => {
        obstacles.push({
          left: p.x - 26,
          right: p.x + 26,
          top: p.y - 26,
          bottom: p.y + 26
        });

        lines.forEach((line, index) => {
          const width = line.length * 7;
          const y = labelY + index * 15;
          const left = anchor === "middle"
            ? labelX - width / 2
            : anchor === "start" ? labelX : labelX - width;
          obstacles.push({
            left: left - 3,
            right: left + width + 3,
            top: y - 14,
            bottom: y + 3
          });
        });
      });

      const isSelected = (edge) =>
        chosen.some((item) => edgeKey(item.a, item.b) === edgeKey(edge.a, edge.b));
      const isActive = (edge) => activeEdge &&
        edgeKey(edge.a, edge.b) === edgeKey(activeEdge.a, activeEdge.b);

      let svg = "";

      [false, true].forEach((selected) => {
        edges.forEach((edge) => {
          if (isSelected(edge) !== selected) return;
          const p = positions[edge.a];
          const q = positions[edge.b];
          svg += `<line
            x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}"
            stroke="${selected ? "#22c55e" : "#93acd0"}"
            stroke-width="${selected ? 5 : 2}"
            stroke-linecap="round"
          />`;
        });
      });

      if (activeEdge) {
        const p = positions[activeEdge.a];
        const q = positions[activeEdge.b];
        svg += `<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}"
          stroke="#f59e0b" stroke-width="7" stroke-linecap="round"/>`;
      }

      const labelBoxes = [];
      const edgesByLength = [...edges].sort((a, b) => {
        const aStart = positions[a.a];
        const aEnd = positions[a.b];
        const bStart = positions[b.a];
        const bEnd = positions[b.b];
        return Math.hypot(aEnd.x - aStart.x, aEnd.y - aStart.y) -
          Math.hypot(bEnd.x - bStart.x, bEnd.y - bStart.y);
      });

      edgesByLength.forEach((edge) => {
        const p = positions[edge.a];
        const q = positions[edge.b];
        const dx = q.x - p.x;
        const dy = q.y - p.y;
        const length = Math.hypot(dx, dy);
        const normalX = -dy / length;
        const normalY = dx / length;
        let label = null;
        let bestScore = Infinity;

        [0.5, 0.35, 0.65, 0.25, 0.75].forEach((ratio) => {
          [0, 20, -20, 36, -36, 52, -52].forEach((offset) => {
            const x = p.x + dx * ratio + normalX * offset;
            const y = p.y + dy * ratio + normalY * offset;
            const box = {
              left: x - 29,
              right: x + 29,
              top: y - 11,
              bottom: y + 11
            };
            let score = Math.abs(offset) * 0.2 + Math.abs(ratio - 0.5) * 20;

            if (box.left < 4 || box.right > 996 ||
                box.top < 4 || box.bottom > viewBoxHeight - 4) {
              score += 10000;
            }

            obstacles.forEach((obstacle) => {
              if (box.left < obstacle.right && box.right > obstacle.left &&
                  box.top < obstacle.bottom && box.bottom > obstacle.top) {
                score += 10000;
              }
            });

            labelBoxes.forEach((other) => {
              if (box.left < other.right && box.right > other.left &&
                  box.top < other.bottom && box.bottom > other.top) {
                score += 10000;
              }
            });

            if (score < bestScore) {
              bestScore = score;
              label = { x, y, box };
            }
          });
        });

        labelBoxes.push(label.box);
        const selected = isSelected(edge);
        const active = isActive(edge);
        svg += `
          <rect x="${label.x - 29}" y="${label.y - 11}" width="58" height="22" rx="4"
            fill="${active ? "#fffbeb" : selected ? "#eff6ff" : "#ffffff"}"
            stroke="${active ? "#f59e0b" : selected ? "#2563eb" : "#cbdcf1"}"/>
          <text x="${label.x}" y="${label.y + 4}" text-anchor="middle"
            font-size="12" font-weight="700"
            fill="${active ? "#b45309" : selected ? "#1d4ed8" : "#64748b"}">${edge.w} m</text>
        `;
      });

      vertexLabels.forEach(({ vertex, p, lines, labelX, labelY, anchor }) => {
        svg += `
          <circle cx="${p.x}" cy="${p.y}" r="22" fill="#2563eb" stroke="#ffffff" stroke-width="3"/>
          <text x="${p.x}" y="${p.y + 5}" text-anchor="middle"
            font-size="15" font-weight="800" fill="#ffffff">${vertex.code}</text>
          <text text-anchor="${anchor}" font-family="Segoe UI, Segoe UI Variable, Segoe UI Symbol, sans-serif"
            font-size="12" font-weight="700" fill="#1e293b">
            ${lines.map((line, index) =>
              `<tspan x="${labelX}" y="${labelY + index * 15}">${line}</tspan>`
            ).join("")}
          </text>
        `;
      });

      graph.innerHTML = svg;
    }

    function renderRoutes(result) {
      return result.map((edge, index) => `
        <div class="route">
          <span class="route-index">${index + 1}</span>
          <div title="${getName(edge.a)} / ${getName(edge.b)}">
            <b>${edge.a} - ${edge.b}</b>
            <small>${getName(edge.a)} / ${getName(edge.b)}</small>
          </div>
          <span class="route-weight">${edge.w} m</span>
        </div>
      `).join("");
    }

    function renderResult(title, result) {
      const total = result.reduce((sum, edge) => sum + edge.w, 0);

      return `
        <div>
          <div class="metric">
            <strong>${total} m</strong>
            <span>${title} · ${result.length} jalur</span>
          </div>
          <details class="route-details">
            <summary>Lihat ${result.length} jalur terpilih</summary>
            <div class="result-list">${renderRoutes(result)}</div>
          </details>
        </div>
      `;
    }

    function renderTrace() {
      const { title, edges: result, steps, index } = activeTrace;
      const step = steps[index];
      const total = result.reduce((sum, edge) => sum + edge.w, 0);
      chosen = step.accepted;
      activeEdge = index === steps.length - 1 ? null : step.edge;
      const stepMessage = index === steps.length - 1
        ? "MST selesai. Seluruh jalur terpilih ditampilkan pada peta."
        : step.message;
      const playLabel = playTimer
        ? "Jeda simulasi"
        : index === steps.length - 1 ? "Putar simulasi dari awal" : "Putar simulasi";
      $("resultBox").innerHTML = `
        <div class="metric">
          <strong>${total} m</strong>
          <span>${title} · ${result.length} jalur minimum</span>
        </div>
        <div class="trace-controls">
          <div class="trace-toolbar">
            <span>Langkah ${index + 1} dari ${steps.length}</span>
            <div class="trace-buttons">
              <button type="button" data-trace-action="previous" aria-label="Langkah sebelumnya"
                title="Langkah sebelumnya" ${index === 0 ? "disabled" : ""}>
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20z"/>
                </svg>
              </button>
              <button type="button" class="${playTimer ? "pause" : "play"}"
                data-trace-action="play" aria-label="${playLabel}" title="${playLabel}">
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  ${playTimer
                    ? '<path d="M6 5h4v14H6zm8 0h4v14h-4z"/>'
                    : '<path d="M8 5v14l11-7z"/>'}
                </svg>
              </button>
              <button type="button" data-trace-action="next" aria-label="Langkah berikutnya"
                title="Langkah berikutnya" ${index === steps.length - 1 ? "disabled" : ""}>
                <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <path d="M4 11h12.17l-5.59-5.59L12 4l8 8-8 8-1.41-1.41L16.17 13H4z"/>
                </svg>
              </button>
            </div>
          </div>
          <div class="trace-message" aria-live="polite">${stepMessage}</div>
        </div>
        <details class="route-details">
          <summary>Lihat ${result.length} jalur MST</summary>
          <div class="result-list">${renderRoutes(result)}</div>
        </details>
      `;
      drawGraph();
    }

    function goToTraceStep(index) {
      if (!activeTrace) return;
      activeTrace.index = Math.max(0, Math.min(index, activeTrace.steps.length - 1));
      renderTrace();
    }

    function toggleTracePlayback() {
      if (!activeTrace) return;
      if (playTimer) {
        stopTracePlayback();
        renderTrace();
        return;
      }
      if (activeTrace.index === activeTrace.steps.length - 1) {
        activeTrace.index = 0;
      }
      playTimer = setInterval(() => {
        if (activeTrace.index >= activeTrace.steps.length - 1) {
          stopTracePlayback();
          renderTrace();
          return;
        }
        activeTrace.index += 1;
        if (activeTrace.index === activeTrace.steps.length - 1) {
          stopTracePlayback();
        }
        renderTrace();
      }, 1100);
      renderTrace();
    }

    function runAlgorithm(method) {
      stopTracePlayback();
      const missing = unreachableVertices(edges);

      if (missing.length) {
        chosen = [];
        activeEdge = null;
        activeTrace = null;
        $("resultBox").innerHTML = `
          <div class="notice error">
            Graf belum terhubung. Gedung belum terjangkau:
            ${missing.map((vertex) => `${vertex.code} (${vertex.name})`).join(", ")}.
          </div>
        `;
        drawGraph();
        return;
      }

      const primTrace = tracePrim(edges);
      const kruskalTrace = traceKruskal(edges);
      const prim = primTrace.edges;
      const kruskal = kruskalTrace.edges;

      if (method === "prim") {
        activeTrace = {
          title: "Algoritma Prim",
          edges: prim,
          steps: primTrace.steps,
          index: primTrace.steps.length - 1
        };
        renderTrace();
      } else if (method === "kruskal") {
        activeTrace = {
          title: "Algoritma Kruskal",
          edges: kruskal,
          steps: kruskalTrace.steps,
          index: kruskalTrace.steps.length - 1
        };
        renderTrace();
      } else {
        activeTrace = null;
        activeEdge = null;
        chosen = kruskal;
        const primTotal = prim.reduce((sum, edge) => sum + edge.w, 0);
        const kruskalTotal = kruskal.reduce((sum, edge) => sum + edge.w, 0);
        const sameEdges = prim.every((edge) =>
          kruskal.some((item) => edgeKey(item.a, item.b) === edgeKey(edge.a, edge.b))
        );

        const summary = primTotal === kruskalTotal
          ? `Kedua metode menghasilkan total ${kruskalTotal} meter. ${
              sameEdges
                ? "Rangkaian jalur yang dipilih sama."
                : "Susunan jalur dapat berbeda pada bobot yang setara."
            }`
          : `Total Prim ${primTotal} meter dan total Kruskal ${kruskalTotal} meter.`;

        $("resultBox").innerHTML = `
          <div class="notice success">${summary}</div>
          <div class="comparison" style="margin-top:12px">
            ${renderResult("Prim", prim)}
            ${renderResult("Kruskal", kruskal)}
          </div>
        `;
      }

      drawGraph();
    }

    async function initialize() {
      try {
        const response = await fetch("data.json");
        if (!response.ok) throw new Error("Gagal memuat data.json");
        const data = await response.json();
        VERTICES = data.vertices;
        DEFAULT_EDGES = data.edges.map((edge) => [edge.a, edge.b, edge.w]);
      } catch (error) {
        $("resultBox").innerHTML =
          '<div class="notice error">Data tidak dapat dimuat. Jalankan situs melalui server lokal.</div>';
        return;
      }

      const options =
        '<option value="">Pilih gedung</option>' +
        VERTICES.map((vertex) =>
          `<option value="${vertex.code}">${vertex.code} - ${vertex.name}</option>`
        ).join("");

      $("selA").innerHTML = options;
      $("selB").innerHTML = options;

      $("addEdge").addEventListener("click", addEdge);
      $("resetData").addEventListener("click", resetData);

      document.querySelectorAll("[data-algorithm]").forEach((button) => {
        button.addEventListener("click", () => runAlgorithm(button.dataset.algorithm));
      });

      $("resultBox").addEventListener("click", (event) => {
        const button = event.target.closest("[data-trace-action]");
        if (!button || !activeTrace) return;
        if (button.dataset.traceAction === "previous") {
          stopTracePlayback();
          goToTraceStep(activeTrace.index - 1);
        } else if (button.dataset.traceAction === "next") {
          stopTracePlayback();
          goToTraceStep(activeTrace.index + 1);
        } else if (button.dataset.traceAction === "play") {
          toggleTracePlayback();
        }
      });

      $("rows").addEventListener("click", (event) => {
        const button = event.target.closest("[data-remove-index]");
        if (button) removeEdge(Number(button.dataset.removeIndex));
      });

      $("rows").addEventListener("change", (event) => {
        const input = event.target.closest("[data-edit-index]");
        if (input) editWeight(Number(input.dataset.editIndex), input);
      });

      window.addEventListener("resize", drawGraph);
      resetData();
    }

    initialize();