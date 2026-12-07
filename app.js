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

function todayKey() {
  return new Date().toISOString().slice(0, 10);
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
    // Fallback do localStorage
    try {
      const raw = localStorage.getItem("obowiazki-domowe");
      data = raw ? JSON.parse(raw) : {};
    } catch {
      data = {};
    }
    renderAll();
    return;
  }

  try {
    firebase.initializeApp(firebaseConfig);
    db = firebase.database();

    // Nasłuchuj zmian w czasie rzeczywistym
    db.ref("obowiazki").on("value", (snapshot) => {
      data = snapshot.val() || {};
      isOnline = true;
      statusEl.textContent = "✅ Połączono – synchronizacja działa";
      statusEl.className = "sync-status online";
      renderAll();
    }, (error) => {
      console.error(error);
      statusEl.textContent = "❌ Błąd połączenia z bazą";
      statusEl.className = "sync-status offline";
    });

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
    // Fallback localStorage
    localStorage.setItem("obowiazki-domowe", JSON.stringify(data));
  }
}

// ===== RENDEROWANIE =====
function renderSection(sectionId) {
  const container = document.getElementById(`${sectionId}-list`);
  if (!container) return;
  container.innerHTML = "";

  const rooms = DUTIES[sectionId] || [];
  const today = todayKey();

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

      const taskEl = document.createElement("div");
      taskEl.className = "task";
      taskEl.dataset.key = key;

      const isDoneToday = entry && entry.date === today;

      if (isDoneToday) {
        taskEl.classList.add("done");
        taskEl.classList.add(`done-by-${entry.person}`);
      }

      const checkbox = document.createElement("div");
      checkbox.className = "checkbox";
      checkbox.innerHTML = isDoneToday ? "✓" : "";

      const name = document.createElement("div");
      name.className = "task-name";
      name.textContent = taskName;

      const meta = document.createElement("div");
      meta.className = "task-meta";
      if (isDoneToday) {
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
}

function toggleTask(key, sectionId) {
  const today = todayKey();
  const entry = data[key];

  if (entry && entry.date === today) {
    delete data[key];
  } else {
    data[key] = {
      date: today,
      person: currentPerson,
      timestamp: new Date().toISOString()
    };
  }

  saveToCloud();
  // renderAll() zostanie wywołane automatycznie przez listener Firebase
  // ale dla trybu offline robimy to ręcznie:
  if (!isOnline) renderSection(sectionId);
}

function resetSection(sectionId) {
  if (!confirm("Na pewno wyczyścić zaznaczenia w tej sekcji?")) return;

  const today = todayKey();
  Object.keys(data).forEach(key => {
    if (key.startsWith(sectionId + "::") && data[key] && data[key].date === today) {
      delete data[key];
    }
  });

  saveToCloud();
  if (!isOnline) renderSection(sectionId);
}

// ===== INICJALIZACJA =====
function init() {
  // Data
  const dateEl = document.getElementById("currentDate");
  dateEl.textContent = new Date().toLocaleDateString("pl-PL", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });

  // Zakładki
  document.querySelectorAll(".tab").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".tab-content").forEach(c => c.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(btn.dataset.tab).classList.add("active");
    });
  });

  // Wybór osoby
  document.querySelectorAll(".person-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".person-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      currentPerson = btn.dataset.person;
    });
  });

  // Reset
  document.querySelectorAll(".reset-btn").forEach(btn => {
    btn.addEventListener("click", () => resetSection(btn.dataset.reset));
  });

  // Start Firebase
  initFirebase();
}

init();