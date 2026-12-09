// ===== DANE OBOWIĄZKÓW =====
const DUTIES = {
  codzienne: [
    { room: "Przedpokój", tasks: ["Odkurzanie"] },
    { room: "Kuchnia", tasks: ["Blaty", "Zmywarka", "Naczynia + zlew"] },
    { room: "Salon", tasks: ["Odkurzanie", "Czysty stół", "Poprawiony narożnik"] },
    { room: "Biuro", tasks: ["Odkurzanie", "Rzeczy na miejsce"] },
    { room: "Sypialnia", tasks: ["Odkurzanie"] },
    { room: "Łazienka", tasks: ["Odkurzanie"] }
  ],
  tygodnie: [
    { room: "Przedpokój", tasks: ["Mycie podłogi"] },
    { room: "Biuro", tasks: ["Podłoga", "Parapet + kurz"] },
    { room: "Łazienka", tasks: ["Mycie kibla", "Mycie wanny", "Mycie podłogi", "Mycie kafli"] },
    { room: "Kuchnia", tasks: ["Mycie podłogi", "Mycie kuchenki", "Mycie zlewu", "Przegląd lodówki"] },
    { room: "Salon", tasks: ["Podłoga", "Stół + kurz"] },
    { room: "Sypialnia", tasks: ["Podłoga", "Szafka + kurz"] }
  ],
  "dwa-tygodnie": [
    { room: "Przedpokój", tasks: ["Lustro", "Szafka + kurz"] },
    { room: "Biuro", tasks: ["Regał + kurz", "Półki + kurz"] },
    { room: "Kuchnia", tasks: ["Mycie frontów", "Sprawdzenie / mycie lodówki", "Mycie Air Fryer"] },
    { room: "Salon", tasks: ["Regały + kurz", "Parapet + kurz", "TV + kurz"] },
    { room: "Sypialnia", tasks: ["Parapet + kurz"] },
    { room: "Ogólne", tasks: ["Wymiana pościeli", "Wymiana ręczników"] }
  ],
  zwierzeta: [
    { room: "Jedzenie rano", tasks: ["Psy", "Koty"] },
    { room: "Jedzenie południe", tasks: ["Psy (14:00–16:00)", "Koty (12:00–16:00)"] },
    { room: "Jedzenie wieczór", tasks: ["Psy (21:00)", "Koty (23:00)"] },
    { room: "Kuwety i woda", tasks: ["Kuwety koty (wieczór)", "Miska 1 (woda)", "Miska 2 (woda)", "Miska 3 (woda)"] }
  ]
};

// ===== STAN =====
let currentPerson = "ja";
let data = {};
let db = null;
let isOnline = false;
let history = {};
let weekOffset = 0;

const SECTION_LABELS = {
  codzienne: "Codzienne",
  tygodnie: "Raz w tygodniu",
  "dwa-tygodnie": "Co dwa tygodnie",
  zwierzeta: "Zwierzęta"
};

// ===== DATY I OKRESY =====

// Data w lokalnej strefie (RRRR-MM-DD)
function dateKey(d) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function todayKey() {
  return dateKey(new Date());
}

/** Numer tygodnia ISO (1–53) + rok ISO */
function getISOWeek(d) {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  // Czwartek decyduje o numerze tygodnia ISO
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
  return { year: date.getUTCFullYear(), week };
}

function getISOWeekKey(d) {
  const { year, week } = getISOWeek(d);
  return `${year}-W${String(week).padStart(2, "0")}`;
}

/**
 * Klucz okresu dla danej sekcji:
 * - codzienne / zwierzeta  → dzień (zeruje o północy)
 * - tygodnie               → tydzień ISO (zeruje w niedzielę 23:59 / poniedziałek 00:00)
 * - dwa-tygodnie           → pary tygodni ISO (zeruje co drugą niedzielę)
 */
function getPeriodKey(section, d = new Date()) {
  if (section === "codzienne" || section === "zwierzeta") {
    return dateKey(d);
  }
  if (section === "tygodnie") {
    return getISOWeekKey(d);
  }
  if (section === "dwa-tygodnie") {
    const { year, week } = getISOWeek(d);
    // Łączymy tygodnie 1-2, 3-4, 5-6... (bi-week numerowany od 0)
    const bi = Math.floor((week - 1) / 2);
    return `${year}-BW${String(bi).padStart(2, "0")}`;
  }
  return dateKey(d);
}

function sectionFromKey(key) {
  return key.split("::")[0];
}

function isDoneInCurrentPeriod(entry, section) {
  if (!entry) return false;
  const current = getPeriodKey(section);
  // Nowe wpisy mają pole period; stare mają tylko date – traktujemy je jako okres dzienny
  if (entry.period) return entry.period === current;
  // Kompatybilność wsteczna: jeśli to sekcja dzienna i data = dziś
  if (section === "codzienne" || section === "zwierzeta") {
    return entry.date === todayKey();
  }
  // Stare wpisy tygodniowe/dwutygodniowe uznajemy za nieważne (już minęły)
  return false;
}

// Firebase nie pozwala na znaki . # $ [ ] / w kluczach
function historyId(date, key) {
  return (date + "__" + key).replace(/[.#$\[\]\/%]/g, c => "%" + c.charCodeAt(0).toString(16));
}

function getTaskKey(section, room, task) {
  return `${section}::${room}::${task}`;
}

// ===== FIREBASE =====
function initFirebase() {
  const statusEl = document.getElementById("syncStatus");

  if (!window.FIREBASE_CONFIGURED) {
    statusEl.textContent = "⚠️ Brak konfiguracji Firebase – zobacz config.js";
    statusEl.className = "sync-status offline";
    try {
      const raw = localStorage.getItem("obowiazki-domowe");
      data = raw ? JSON.parse(raw) : {};
    } catch { data = {}; }
    try {
      const rawH = localStorage.getItem("obowiazki-historia");
      history = rawH ? JSON.parse(rawH) : {};
    } catch { history = {}; }
    cleanupExpired();
    renderAll();
    return;
  }

  try {
    firebase.initializeApp(firebaseConfig);
    db = firebase.database();

    db.ref("obowiazki").on("value", (snapshot) => {
      data = snapshot.val() || {};
      isOnline = true;
      statusEl.textContent = "✅ Połączono – synchronizacja działa";
      statusEl.className = "sync-status online";
      cleanupExpired();
      renderAll();
    }, (error) => {
      console.error(error);
      statusEl.textContent = "❌ Błąd połączenia z bazą";
      statusEl.className = "sync-status offline";
    });

    db.ref("historia").on("value", (snapshot) => {
      history = snapshot.val() || {};
      renderSummary();
    }, (error) => console.error(error));

  } catch (err) {
    console.error(err);
    statusEl.textContent = "❌ Błędna konfiguracja Firebase";
    statusEl.className = "sync-status offline";
  }
}

function saveToCloud() {
  if (db && isOnline) {
    db.ref("obowiazki").set(data);
  } else {
    localStorage.setItem("obowiazki-domowe", JSON.stringify(data));
  }
}

function addHistory(key, entry) {
  const id = historyId(entry.date, key);
  const record = { key, date: entry.date, person: entry.person, timestamp: entry.timestamp, period: entry.period };
  history[id] = record;
  if (db && isOnline) {
    db.ref("historia/" + id).set(record);
  } else {
    localStorage.setItem("obowiazki-historia", JSON.stringify(history));
  }
}

function removeHistory(key, date) {
  const id = historyId(date, key);
  delete history[id];
  if (db && isOnline) {
    db.ref("historia/" + id).remove();
  } else {
    localStorage.setItem("obowiazki-historia", JSON.stringify(history));
  }
}

/** Usuwa z aktywnych zaznaczeń wpisy z poprzednich okresów */
function cleanupExpired() {
  let changed = false;
  Object.keys(data).forEach(key => {
    const section = sectionFromKey(key);
    const entry = data[key];
    if (!entry) return;
    if (!isDoneInCurrentPeriod(entry, section)) {
      // Nie usuwamy historii – tylko aktywne zaznaczenie
      delete data[key];
      changed = true;
    }
  });
  if (changed) saveToCloud();
}

// ===== RENDEROWANIE =====
function renderSection(sectionId) {
  const container = document.getElementById(`${sectionId}-list`);
  if (!container) return;
  container.innerHTML = "";

  const rooms = DUTIES[sectionId] || [];

  rooms.forEach(roomData => {
    const roomEl = document.createElement("div");
    roomEl.className = "room";

    const title = document.createElement("div");
    title.className = "room-title";
    title.textContent = roomData.room;
    roomEl.appendChild(title);

    roomData.tasks.forEach(taskName => {
      const key = getTaskKey(sectionId, roomData.room, taskName);
      const entry = data[key];
      const done = isDoneInCurrentPeriod(entry, sectionId);

      const taskEl = document.createElement("div");
      taskEl.className = "task";
      taskEl.dataset.key = key;

      if (done) {
        taskEl.classList.add("done");
        taskEl.classList.add(`done-by-${entry.person}`);
      }

      const checkbox = document.createElement("div");
      checkbox.className = "checkbox";
      checkbox.innerHTML = done ? "✓" : "";

      const name = document.createElement("div");
      name.className = "task-name";
      name.textContent = taskName;

      const meta = document.createElement("div");
      meta.className = "task-meta";
      if (done) {
        meta.textContent = entry.person === "ja" ? "Ty" : "Partnerka";
      }

      taskEl.appendChild(checkbox);
      taskEl.appendChild(name);
      taskEl.appendChild(meta);

      taskEl.addEventListener("click", () => toggleTask(key, sectionId));

      roomEl.appendChild(taskEl);
    });

    container.appendChild(roomEl);
  });
}

function renderAll() {
  ["codzienne", "tygodnie", "dwa-tygodnie", "zwierzeta"].forEach(renderSection);
  renderSummary();
}

function toggleTask(key, sectionId) {
  const entry = data[key];
  const period = getPeriodKey(sectionId);
  const today = todayKey();

  if (isDoneInCurrentPeriod(entry, sectionId)) {
    // Odznacz
    if (entry && entry.date) removeHistory(key, entry.date);
    delete data[key];
  } else {
    // Zaznacz
    data[key] = {
      date: today,
      period: period,
      person: currentPerson,
      timestamp: new Date().toISOString()
    };
    addHistory(key, data[key]);
  }

  saveToCloud();
  if (!isOnline) {
    renderSection(sectionId);
    renderSummary();
  }
}

function resetSection(sectionId) {
  if (!confirm("Na pewno wyczyścić zaznaczenia w tej sekcji?")) return;

  Object.keys(data).forEach(key => {
    if (key.startsWith(sectionId + "::") && isDoneInCurrentPeriod(data[key], sectionId)) {
      if (data[key].date) removeHistory(key, data[key].date);
      delete data[key];
    }
  });

  saveToCloud();
  if (!isOnline) {
    renderSection(sectionId);
    renderSummary();
  }
}

// ===== PODSUMOWANIE TYGODNIA =====
function weekDays(offset) {
  const now = new Date();
  const dayIndex = (now.getDay() + 6) % 7; // poniedziałek = 0
  const days = [];
  for (let i = 0; i < 7; i++) {
    days.push(new Date(now.getFullYear(), now.getMonth(), now.getDate() - dayIndex + offset * 7 + i));
  }
  return days;
}

function allRecords() {
  const records = { ...history };
  Object.keys(data).forEach(key => {
    const e = data[key];
    if (!e || !e.date || !e.person) return;
    const id = historyId(e.date, key);
    if (!records[id]) records[id] = { key, date: e.date, person: e.person, timestamp: e.timestamp, period: e.period };
  });
  return Object.values(records);
}

function splitRow(label, ja, partnerka) {
  const total = ja + partnerka;
  const jaPct = total ? (ja / total) * 100 : 0;
  const pPct = total ? 100 - jaPct : 0;
  return `
    <div class="split-row">
      <div class="split-label">${label}</div>
      <div class="split-count ja">${ja}</div>
      <div class="split-bar${total ? "" : " empty"}">
        <div class="split-ja" style="width:${jaPct}%"></div>
        <div class="split-partnerka" style="width:${pPct}%"></div>
      </div>
      <div class="split-count partnerka">${partnerka}</div>
    </div>`;
}

function renderSummary() {
  const container = document.getElementById("summary");
  const labelEl = document.getElementById("weekLabel");
  if (!container) return;

  const days = weekDays(weekOffset);
  const dayKeys = days.map(dateKey);
  const fmt = d => d.toLocaleDateString("pl-PL", { day: "numeric", month: "short" });
  const prefix = weekOffset === 0 ? "Ten tydzień" : weekOffset === -1 ? "Poprzedni tydzień" : "Tydzień";
  labelEl.innerHTML = `<strong>${prefix}</strong><span>${fmt(days[0])} – ${fmt(days[6])}</span>`;
  document.getElementById("nextWeek").disabled = weekOffset >= 0;

  const records = allRecords().filter(r => dayKeys.includes(r.date));

  const totals = { ja: 0, partnerka: 0 };
  const bySection = {};
  const byDay = {};
  Object.keys(SECTION_LABELS).forEach(s => bySection[s] = { ja: 0, partnerka: 0 });
  dayKeys.forEach(d => byDay[d] = { ja: 0, partnerka: 0 });

  records.forEach(r => {
    if (!(r.person in totals)) return;
    totals[r.person]++;
    const section = r.key.split("::")[0];
    if (bySection[section]) bySection[section][r.person]++;
    byDay[r.date][r.person]++;
  });

  let verdict;
  if (totals.ja + totals.partnerka === 0) {
    verdict = `<div class="verdict">Brak zaznaczonych obowiązków w tym tygodniu</div>`;
  } else if (totals.ja === totals.partnerka) {
    verdict = `<div class="verdict">🤝 Remis!</div>`;
  } else {
    const winner = totals.ja > totals.partnerka ? "ja" : "partnerka";
    const name = winner === "ja" ? "Ty" : "Partnerka";
    const diff = Math.abs(totals.ja - totals.partnerka);
    const verb = weekOffset === 0 ? "prowadzi" : "wygrywa";
    verdict = `<div class="verdict ${winner}">🏆 ${name} ${verb} o ${diff}</div>`;
  }

  const dayNames = ["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"];

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const sorted = records
    .filter(r => r.person in totals)
    .sort((a, b) => (b.timestamp || b.date).localeCompare(a.timestamp || a.date));
  const rows = sorted.map(r => {
    const [section, room, task] = r.key.split("::");
    const d = new Date(r.date + "T00:00:00");
    let when = `${dayNames[(d.getDay() + 6) % 7]} ${d.getDate()}.${String(d.getMonth() + 1).padStart(2, "0")}`;
    if (r.timestamp) {
      when += ` <span class="log-time">${new Date(r.timestamp).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" })}</span>`;
    }
    const who = r.person === "ja" ? "Ty" : "Partnerka";
    return `
      <tr>
        <td class="log-when">${when}</td>
        <td><span class="log-who ${r.person}">${who}</span></td>
        <td>${esc(task)}<div class="log-sub">${esc(room)} · ${SECTION_LABELS[section] || esc(section)}</div></td>
      </tr>`;
  }).join("");
  const logTable = sorted.length
    ? `<table class="log-table">
         <thead><tr><th>Kiedy</th><th>Kto</th><th>Co</th></tr></thead>
         <tbody>${rows}</tbody>
       </table>`
    : `<div class="log-empty">Brak wpisów</div>`;

  container.innerHTML = `
    <div class="score-card">
      ${verdict}
      <div class="score">
        <div class="score-person ja"><span class="score-num">${totals.ja}</span>Ty</div>
        <div class="score-sep">:</div>
        <div class="score-person partnerka"><span class="score-num">${totals.partnerka}</span>Partnerka</div>
      </div>
      <div class="split-bar big${totals.ja + totals.partnerka ? "" : " empty"}">
        <div class="split-ja" style="width:${totals.ja + totals.partnerka ? totals.ja / (totals.ja + totals.partnerka) * 100 : 0}%"></div>
        <div class="split-partnerka" style="width:${totals.ja + totals.partnerka ? totals.partnerka / (totals.ja + totals.partnerka) * 100 : 0}%"></div>
      </div>
    </div>

    <div class="room">
      <div class="room-title">Według kategorii</div>
      ${Object.keys(SECTION_LABELS).map(s => splitRow(SECTION_LABELS[s], bySection[s].ja, bySection[s].partnerka)).join("")}
    </div>

    <div class="room">
      <div class="room-title">Dzień po dniu</div>
      ${days.map((d, i) => splitRow(`${dayNames[i]} ${d.getDate()}.${String(d.getMonth() + 1).padStart(2, "0")}`, byDay[dayKeys[i]].ja, byDay[dayKeys[i]].partnerka)).join("")}
    </div>

    <div class="room">
      <div class="room-title">Kto, co i kiedy (${sorted.length})</div>
      ${logTable}
    </div>`;
}

// ===== WIDOKI =====
function showView(viewId) {
  document.querySelectorAll(".view").forEach(v => v.classList.toggle("active", v.id === viewId));
  document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.view === viewId));
  if (viewId === "view-podsumowanie") renderSummary();
}

// ===== INICJALIZACJA =====
function init() {
  const dateEl = document.getElementById("currentDate");
  dateEl.textContent = new Date().toLocaleDateString("pl-PL", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });

  document.querySelectorAll(".tab").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.tab).classList.add("active");
    });
  });

  document.querySelectorAll(".person-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".person-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      currentPerson = btn.dataset.person;
    });
  });

  document.querySelectorAll(".reset-btn").forEach(btn => {
    btn.addEventListener("click", () => resetSection(btn.dataset.reset));
  });

  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.addEventListener("click", () => showView(btn.dataset.view));
  });

  document.getElementById("prevWeek").addEventListener("click", () => { weekOffset--; renderSummary(); });
  document.getElementById("nextWeek").addEventListener("click", () => {
    if (weekOffset < 0) { weekOffset++; renderSummary(); }
  });

  initFirebase();
}

init();
