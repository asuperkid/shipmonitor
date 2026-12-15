(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const titles = ["進港預報", "船舶資料", "船席申請", "港灣委託"];
  const reasons = {
    forecast: "缺少進港預報或簽證",
    identity: "船舶資料不一致",
    berth: "缺少公用碼頭船席申請",
    service: "港灣委託資料不完整"
  };
  const templates = [
    ["海岳輪", "9123451", "公用碼頭", ""],
    ["晨星號", "9234562", "專用碼頭", ""],
    ["南灣一號", "9345673", "公用碼頭", ""],
    ["東洋之光", "9456784", "專用碼頭", ""],
    ["港灣星辰", "9567895", "公用碼頭", ""],
    ["藍潮輪", "9678906", "公用碼頭", "forecast", "missing"],
    ["遠洋春曉", "9789017", "專用碼頭", "forecast", "visa"],
    ["海風商號", "9890128", "公用碼頭", "identity", "imo"],
    ["碧海輪", "9012345", "專用碼頭", "identity", "name"],
    ["金港號", "9123463", "公用碼頭", "berth", "missing"],
    ["星河輪", "9234574", "公用碼頭", "service", "missing"],
    ["晴港號", "9345685", "專用碼頭", "service", "item"],
    ["海盛輪", "9456796", "公用碼頭", "identity", "imo"],
    ["銀帆號", "9567807", "公用碼頭", "berth", "missing"]
  ];
  let queue = [], index = 0, score = 100, strikes = 0, tab = 0;
  let marks = new Set(), phase = "play", modalMode = "";
  const shuffle = items => {
    const a = items.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  function buildCase(row, n) {
    const [name, imo, berth, issue, detail] = row;
    const visa = "KH-" + String(260100 + n).padStart(6, "0");
    const docs = [
      [["簽證編號", visa], ["船舶名稱", name], ["IMO 編號", imo], ["預計到港", "12/16  " + String(8 + n % 10).padStart(2, "0") + ":30"]],
      [["船舶名稱", name], ["IMO 編號", imo], ["船舶種類", "貨櫃商船"], ["船籍港", "高雄"]],
      [["申請船舶", name], ["碼頭類別", berth], ["申請狀態", "已登錄"]],
      [["簽證編號", visa], ["服務項目", "引水、拖船、帶解纜"], ["委託狀態", "已登錄"]]
    ];
    if (issue === "forecast") {
      if (detail === "missing") docs[0] = null;
      else docs[0][0][1] = "未填寫";
    }
    if (issue === "identity") {
      if (detail === "imo") docs[1][1][1] = String(Number(imo) + 17);
      else docs[1][0][1] = name + "二號";
    }
    if (berth === "專用碼頭") docs[2] = "na";
    else if (issue === "berth") docs[2] = null;
    if (issue === "service") {
      if (detail === "missing") docs[3] = null;
      else docs[3][1][1] = "未填寫";
    }
    const explanations = {
      "": berth === "公用碼頭" ? "預報、船舶資料、港灣委託與公用碼頭船席申請均齊全。" : "預報、船舶資料與港灣委託均齊全，專用碼頭免附公用船席申請。",
      forecast: detail === "missing" ? "未附進港預報，須補齊預報資料。" : "進港預報缺少簽證編號。",
      identity: detail === "imo" ? "船舶資料的 IMO 編號與進港預報不一致。" : "船舶資料的船名與進港預報不一致。",
      berth: "申請公用碼頭，卻未附船席申請。",
      service: detail === "missing" ? "未附港灣委託紀錄。" : "港灣委託缺少服務項目。"
    };
    const evidence = {
      forecast: detail === "missing" ? ["missing-0", "進港預報文件"] : ["0-0", "簽證編號"],
      identity: detail === "imo" ? ["1-1", "IMO 編號"] : ["1-0", "船舶名稱"],
      berth: ["missing-2", "船席申請文件"],
      service: detail === "missing" ? ["missing-3", "港灣委託文件"] : ["3-1", "服務項目"]
    };
    const [evidenceKey, evidenceLabel] = evidence[issue] || ["", ""];
    return { name, berth, docs, issue, explanation: explanations[issue], evidenceKey, evidenceLabel };
  }
  function restart() {
    const valid = shuffle(templates.filter(x => !x[3])).slice(0, 3);
    const invalid = shuffle(templates.filter(x => x[3])).slice(0, 5);
    queue = shuffle([...valid, ...invalid]).map(buildCase);
    index = 0; score = 100; strikes = 0; phase = "play";
    closeModal(); renderCase();
  }
  function updateStats() {
    $("progress").textContent = index + " / " + queue.length;
    $("bar").style.width = (index / queue.length * 100) + "%";
    $("score").textContent = score;
    $("lives").textContent = Array.from({length: 3}, (_, i) => i < 3 - strikes ? "●" : "○").join(" ");
    $("lives").setAttribute("aria-label", "剩餘容錯 " + (3 - strikes) + " 次");
  }
  function renderCase() {
    phase = "play"; tab = 0; marks = new Set();
    $("scene").classList.remove("sinking", "allowed");
    $("sceneStatus").textContent = "等待審查";
    $("stampFx").hidden = true; $("stampFx").classList.remove("play");
    $("confirmReject").disabled = false;
    $("reasons").hidden = true; $("reason").value = "";
    $("approve").disabled = false; $("reject").disabled = false;
    const c = queue[index];
    $("caseNo").textContent = "KH-" + String(index + 1).padStart(3, "0");
    $("vesselName").textContent = c.name;
    $("berthType").textContent = c.berth;
    updateStats(); renderPaper();
  }
  function renderPaper() {
    const c = queue[index];
    $("tabs").innerHTML = titles.map((t, i) =>
      '<button type="button" role="tab" class="tab ' + (i === tab ? "active" : "") +
      '" aria-selected="' + (i === tab) + '" data-tab="' + i + '">' + t + '</button>'
    ).join("");
    $("tabs").querySelectorAll("button").forEach(b => b.onclick = () => {
      tab = Number(b.dataset.tab); renderPaper();
    });
    const doc = c.docs[tab];
    if (doc === null) {
      const key = "missing-" + tab, marked = marks.has(key);
      $("paper").innerHTML = '<div class="paper-header"><div><small>DOCUMENT RECORD</small><h3>' + titles[tab] +
        '</h3></div></div><button type="button" class="missing missing-mark ' + (marked ? "marked" : "") +
        '" data-key="' + key + '" aria-pressed="' + marked + '"><strong>未附文件</strong><span>卷宗內沒有這項紀錄。</span>' +
        '<span class="flag">' + (marked ? "已標記" : "點選標記此缺漏") + '</span></button>';
      wireMarkButtons();
      return;
    }
    if (doc === "na") {
      $("paper").innerHTML = '<div class="paper-header"><div><small>DOCUMENT RECORD</small><h3>' + titles[tab] +
        '</h3></div></div><div class="missing"><strong>不適用</strong>' +
        '<span>此案為專用碼頭，免附公用碼頭船席申請。</span></div>';
      return;
    }
    $("paper").innerHTML = '<div class="paper-header"><div><small>PORT DOCUMENT / 0' + (tab + 1) +
      '</small><h3>' + titles[tab] + '</h3></div><span class="paper-stamp">申報紀錄</span></div>' +
      doc.map(([label, value], i) => {
        const key = tab + "-" + i, marked = marks.has(key);
        return '<button type="button" class="field ' + (marked ? "marked" : "") + '" data-key="' + key +
          '" aria-pressed="' + marked + '"><span class="label">' + label + '</span><span class="value">' +
          value + '</span><span class="flag">' + (marked ? "已標記" : "") + '</span></button>';
      }).join("");
    wireMarkButtons();
  }
  function wireMarkButtons() {
    $("paper").querySelectorAll("[data-key]").forEach(b => b.onclick = () => {
      const key = b.dataset.key;
      if (marks.has(key)) marks.delete(key); else marks.add(key);
      const active = marks.has(key);
      b.classList.toggle("marked", active);
      b.setAttribute("aria-pressed", String(active));
      b.querySelector(".flag").textContent = active ? "已標記" : (b.classList.contains("missing-mark") ? "點選標記此缺漏" : "");
    });
  }
  function showModal(mode, html) {
    modalMode = mode; $("modalContent").innerHTML = html;
    if (!$("modal").open) $("modal").showModal();
  }
  function closeModal() { if ($("modal").open) $("modal").close(); modalMode = ""; }
  function help() {
    if (phase !== "play") return;
    showModal("help", '<span class="eyebrow">HOW TO PLAY</span><h2>值班操作說明</h2>' +
      '<p>你是商船進港資料審查員。每班審查 8 案，逐一切換四份文件。</p>' +
      '<ul><li>確認預報有簽證編號，船名與 IMO 編號一致。</li><li>公用碼頭須有船席申請，專用碼頭免附。</li>' +
      '<li>港灣委託須有服務項目。</li><li>資料齊全選放行，發現問題選拒絕並指定原因。</li></ul>' +
      '<p>拒絕案件請只標記正確的疑義欄位；資料完整的案件請勿標記。判斷或標記錯誤都會扣 15 分及一次容錯。用 A 放行、R 拒絕。</p>' +
      '<p>本遊戲使用虛構資料與簡化規則，僅供教學。</p><button class="approve" id="helpClose">開始審查</button>');
    $("helpClose").onclick = closeModal;
  }
  function chooseReject() {
    if (phase !== "play") return;
    $("reasons").hidden = false; $("reason").focus();
  }
  function decide(reason) {
    if (phase !== "play") return;
    phase = "animating";
    $("approve").disabled = true; $("reject").disabled = true;
    $("confirmReject").disabled = true; $("reasons").hidden = true;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reason) {
      $("sceneStatus").textContent = "申請遭拒絕";
      $("scene").classList.add("sinking");
      $("scene").scrollIntoView({behavior: reduced ? "auto" : "smooth", block: "center"});
    } else {
      $("sceneStatus").textContent = "准予進港";
      $("scene").classList.add("allowed");
      $("stampFx").hidden = false;
      $("stampFx").classList.add("play");
      $("stampFx").closest(".dossier").scrollIntoView({behavior: reduced ? "auto" : "smooth", block: "center"});
    }
    window.setTimeout(() => {
      $("stampFx").hidden = true; $("stampFx").classList.remove("play");
      resolveDecision(reason);
    }, reduced ? (reason ? 2300 : 1500) : reason ? 2700 : 1700);
  }
  function resolveDecision(reason) {
    if (phase !== "animating") return;
    const c = queue[index], decisionCorrect = c.issue === reason;
    const evidenceCorrect = c.issue
      ? marks.size === 1 && marks.has(c.evidenceKey)
      : marks.size === 0;
    const correct = decisionCorrect && evidenceCorrect;
    phase = "feedback";
    if (!correct) { strikes++; score = Math.max(0, score - 15); }
    index++; updateStats();
    const expected = c.issue ? "拒絕申請 · " + reasons[c.issue] : "放行申請";
    const evidenceFeedback = c.issue
      ? evidenceCorrect
        ? "證據標記正確：" + c.evidenceLabel + "。"
        : marks.has(c.evidenceKey)
          ? "有標到正確欄位，但多標了其他欄位；只標記疑義證據。正確證據：" + c.evidenceLabel + "。"
          : "漏標或標錯疑義證據。應標記：" + c.evidenceLabel + "。"
      : evidenceCorrect
        ? "未標記疑義欄位，符合本案資料完整。"
        : "本案資料完整，不應標記疑義欄位。";
    showModal("feedback", '<span class="eyebrow">CASE REVIEW</span><h2 class="' + (correct ? "good" : "bad") +
      '">' + (correct ? "審查正確" : decisionCorrect ? "證據標記需修正" : "審查有誤") + '</h2><p>' + c.name + ' 的案件已完成審查。</p>' +
      '<div class="result-box"><b>正確決定</b><p>' + expected + '</p><p>' + c.explanation + '</p>' +
      '<b>證據標記</b><p>' + evidenceFeedback + '</p></div>' +
      '<p>' + (correct ? "積分維持不變。" : (decisionCorrect ? "判斷正確，但證據標記未通過。" : "審查判斷錯誤。") + " 扣除 15 分，使用一次容錯。") + '</p>' +
      '<button class="approve" id="next">' + (strikes >= 3 || index >= queue.length ? "查看班次結算" : "下一件申請") + '</button>');
    $("next").onclick = () => {
      closeModal();
      if (strikes >= 3 || index >= queue.length) finish(); else renderCase();
    };
  }
  function finish() {
    phase = "end";
    showModal("end", '<span class="eyebrow">SHIFT REPORT</span><h2>' + (strikes >= 3 ? "本班容錯用盡" : "本班審查完成") +
      '</h2><p>完成 ' + index + ' / ' + queue.length + ' 案，正確 ' + (index - strikes) + ' 案。</p>' +
      '<div class="result-box"><b>最終積分</b><h2>' + score + ' / 100</h2></div>' +
      '<button class="approve" id="again">開始新班次</button>');
    $("again").onclick = restart;
  }
  $("help").onclick = help;
  $("approve").onclick = () => decide("");
  $("reject").onclick = chooseReject;
  $("confirmReject").onclick = () => {
    const r = $("reason").value;
    if (r) decide(r); else $("reason").focus();
  };
  $("restart").onclick = () => {
    if (phase === "animating") return;
    showModal("restart", '<span class="eyebrow">NEW SHIFT</span><h2>重新開始班次？</h2><p>目前的進度與積分將重設。</p>' +
      '<button class="approve" id="resetYes">確認重新開始</button><button class="reject" id="resetNo">繼續值班</button>');
    $("resetYes").onclick = restart; $("resetNo").onclick = closeModal;
  };
  $("modal").addEventListener("cancel", e => {
    e.preventDefault();
    if (modalMode === "help" || modalMode === "restart") closeModal();
  });
  document.addEventListener("keydown", e => {
    if ($("modal").open || phase !== "play" || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key.toLowerCase() === "a") { e.preventDefault(); decide(""); }
    if (e.key.toLowerCase() === "r") { e.preventDefault(); chooseReject(); }
  });
  restart();
})();
