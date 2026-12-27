const PYTHON_API = "http://127.0.0.1:8000";
const RAILS_API = "http://127.0.0.1:3000/api/v1";

const exprInput = document.getElementById("expr");
const resultEl = document.getElementById("result");
const historyList = document.getElementById("history-list");
const evalBtn = document.getElementById("eval-btn");
const clearBtn = document.getElementById("clear-history");
const keypadEl = document.getElementById("keypad");
const financePanel = document.getElementById("finance-panel");
const finNpvForm = document.getElementById("fin-npv");
const finCacForm = document.getElementById("fin-cac");

let mode = "standard";

document.querySelectorAll(".mode-switch button").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".mode-switch button").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    mode = btn.dataset.mode;

    const isFinance = mode === "finance";
    if (financePanel) financePanel.hidden = !isFinance;
    if (keypadEl) keypadEl.hidden = isFinance;
  });
});

document.querySelectorAll(".fin-tabs button").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".fin-tabs button").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const tab = btn.dataset.fin;
    if (finNpvForm) finNpvForm.hidden = tab !== "npv";
    if (finCacForm) finCacForm.hidden = tab !== "cac";
  });
});

document.querySelectorAll(".keypad button[data-val]").forEach((btn) => {
  btn.addEventListener("click", () => {
    exprInput.value += btn.dataset.val;
    exprInput.focus();
  });
});

function parseLocal(input) {
  const tokens = input.match(/\d+(\.\d+)?|[()+\-*/]/g);
  if (!tokens) throw new Error("Invalid expression");
  let pos = 0;
  const parseExpr = () => {
    let v = parseTerm();
    while (pos < tokens.length && (tokens[pos] === "+" || tokens[pos] === "-")) {
      const op = tokens[pos++];
      v = op === "+" ? v + parseTerm() : v - parseTerm();
    }
    return v;
  };
  const parseTerm = () => {
    let v = parseFactor();
    while (pos < tokens.length && (tokens[pos] === "*" || tokens[pos] === "/")) {
      const op = tokens[pos++];
      const r = parseFactor();
      if (op === "/" && r === 0) throw new Error("Division by zero");
      v = op === "*" ? v * r : v / r;
    }
    return v;
  };
  const parseFactor = () => {
    const t = tokens[pos++];
    if (t === "(") {
      const v = parseExpr();
      if (tokens[pos++] !== ")") throw new Error("Missing )");
      return v;
    }
    if (t === "-") return -parseFactor();
    const n = Number(t);
    if (Number.isNaN(n)) throw new Error(`Unexpected token: ${t}`);
    return n;
  };
  const out = parseExpr();
  if (pos !== tokens.length) throw new Error("Trailing input");
  return out;
}

async function evaluateExpression() {
  const expression = exprInput.value.trim();
  if (!expression) return;
  try {
    let value;
    if (mode === "backend") {
      const res = await fetch(`${PYTHON_API}/eval`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expression }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "API error");
      value = data.result;
    } else {
      value = parseLocal(expression);
    }
    resultEl.textContent = String(value);
    await saveCalculation(expression, String(value), mode);
    await loadHistory();
  } catch (err) {
    resultEl.textContent = err.message;
  }
}

document.getElementById("run-npv")?.addEventListener("click", async () => {
  try {
    const rate = document.getElementById("npv-rate").value.trim();
    const initial_investment = document.getElementById("npv-init").value.trim();
    const cash_flows = document
      .getElementById("npv-flows")
      .value.split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const res = await fetch(`${PYTHON_API}/finance/npv`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rate, initial_investment, cash_flows }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "NPV error");

    const label = `NPV(r=${rate}, I0=${initial_investment})`;
    exprInput.value = label;
    resultEl.textContent = `$${data.npv}`;
    await saveCalculation(label, `$${data.npv}`, "finance");
    await loadHistory();
  } catch (err) {
    resultEl.textContent = err.message;
  }
});

document.getElementById("run-cac")?.addEventListener("click", async () => {
  try {
    const cac = document.getElementById("cac-val").value.trim();
    const monthly_arpa = document.getElementById("cac-arpa").value.trim();
    const gross_margin = document.getElementById("cac-gm").value.trim();

    const res = await fetch(`${PYTHON_API}/finance/cac-payback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cac, monthly_arpa, gross_margin }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "CAC Payback error");

    const label = `CAC Payback(cac=${cac}, arpa=${monthly_arpa}, gm=${gross_margin})`;
    const out = `${data.payback_months} mo`;
    exprInput.value = label;
    resultEl.textContent = out;
    await saveCalculation(label, out, "finance");
    await loadHistory();
  } catch (err) {
    resultEl.textContent = err.message;
  }
});

async function saveCalculation(expression, result, calcMode) {
  try {
    await fetch(`${RAILS_API}/calculations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ calculation: { expression, result, mode: calcMode } }),
    });
  } catch {
    const local = JSON.parse(localStorage.getItem("calc_history") || "[]");
    local.unshift({ expression, result, mode: calcMode });
    localStorage.setItem("calc_history", JSON.stringify(local.slice(0, 50)));
  }
}

async function loadHistory() {
  let items = [];
  try {
    const res = await fetch(`${RAILS_API}/calculations`);
    if (res.ok) items = await res.json();
  } catch {
    items = JSON.parse(localStorage.getItem("calc_history") || "[]");
  }

  historyList.innerHTML = "";
  items.forEach((item, idx) => {
    const li = document.createElement("li");
    li.className = "history-item";

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "history-btn";
    btn.innerHTML = `<span>${item.expression}</span><strong>${item.result}</strong>`;
    btn.addEventListener("click", () => {
      exprInput.value = item.expression;
      resultEl.textContent = item.result;
      exprInput.focus();
    });

    const del = document.createElement("button");
    del.type = "button";
    del.className = "history-del";
    del.textContent = "×";
    del.title = "Delete entry";
    del.addEventListener("click", async () => {
      if (item.id) {
        try {
          await fetch(`${RAILS_API}/calculations/${item.id}`, { method: "DELETE" });
        } catch {}
      } else {
        const local = JSON.parse(localStorage.getItem("calc_history") || "[]");
        local.splice(idx, 1);
        localStorage.setItem("calc_history", JSON.stringify(local));
      }
      loadHistory();
    });

    li.append(btn, del);
    historyList.appendChild(li);
  });
}

evalBtn.addEventListener("click", evaluateExpression);
exprInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") evaluateExpression();
});
clearBtn.addEventListener("click", () => {
  localStorage.removeItem("calc_history");
  historyList.innerHTML = "";
});

loadHistory();
