// ===== DANE OBOWIĄZKÓW =====
const DUTIES = {
  codzienne: [
    {
      room: "Przedpokój",
      tasks: ["Odkurzanie"]
    },
    {
      room: "Kuchnia",
      tasks: ["Blaty", "Zmywarka", "Naczynia + zlew"]
    },
    {
      room: "Salon",
      tasks: ["Odkurzanie", "Czysty stół", "Poprawiony narożnik"]
    },
    {
      room: "Biuro",
      tasks: ["Odkurzanie", "Rzeczy na miejsce"]
    },
    {
      room: "Sypialnia",
      tasks: ["Odkurzanie"]
    },
    {
      room: "Łazienka",
      tasks: ["Odkurzanie"]
    }
  ],
  tygodnie: [
    {
      room: "Przedpokój",
      tasks: ["Mycie podłogi"]
    },
    {
      room: "Biuro",
      tasks: ["Podłoga", "Parapet + kurz"]
    },
    {
      room: "Łazienka",
      tasks: ["Mycie kibla", "Mycie wanny", "Mycie podłogi", "Mycie kafli"]
    },
    {
      room: "Kuchnia",
      tasks: ["Mycie podłogi", "Mycie kuchenki", "Mycie zlewu", "Przegląd lodówki"]
    },
    {
      room: "Salon",
      tasks: ["Podłoga", "Stół + kurz"]
    },
    {
      room: "Sypialnia",
      tasks: ["Podłoga", "Szafka + kurz"]
    }
  ],
  "dwa-tygodnie": [
    {
      room: "Przedpokój",
      tasks: ["Lustro", "Szafka + kurz"]
    },
    {
      room: "Biuro",
      tasks: ["Regał + kurz", "Półki + kurz"]
    },
    {
      room: "Kuchnia",
      tasks: ["Mycie frontów", "Sprawdzenie / mycie lodówki", "Mycie Air Fryer"]
    },
    {
      room: "Salon",
      tasks: ["Regały + kurz", "Parapet + kurz", "TV + kurz"]
    },
    {
      room: "Sypialnia",
      tasks: ["Parapet + kurz"]
    },
    {
      room: "Ogólne",
      tasks: ["Wymiana pościeli", "Wymiana ręczników"]
    }
  ],
  zwierzeta: [
    {
      room: "Jedzenie rano",
      tasks: ["Psy", "Koty"]
    },
    {
      room: "Jedzenie południe",
      tasks: ["Psy (14:00–16:00)", "Koty (12:00–16:00)"]
    },
    {
      room: "Jedzenie wieczór",
      tasks: ["Psy (21:00)", "Koty (23:00)"]
    },
    {
      room: "Kuwety i woda",
      tasks: ["Kuwety koty (wieczór)", "Miska 1 (woda)", "Miska 2 (woda)", "Miska 3 (woda)"]
    }
  ]
};

// ===== STAN =====
let currentPerson = "ja";
let data = loadData();

function loadData() {
  try {
    const raw = localStorage.getItem("obowiazki-domowe");
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveData() {
  localStorage.setItem("obowiazki-domowe", JSON.stringify(data));
}

function todayKey() {
  const d = new Date();
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
}

function getTaskKey(section, room, task) {
  return `${section}::${room}::${task}`;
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
        const who = entry.person === "ja" ? "Ty" : "Partnerka";
        meta.textContent = who;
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

function toggleTask(key, sectionId) {
  const today = todayKey();
  const entry = data[key];

  if (entry && entry.date === today) {
    // Odznacz
    delete data[key];
  } else {
    // Zaznacz jako wykonane przez aktualną osobę
    data[key] = {
      date: today,
      person: currentPerson,
      timestamp: new Date().toISOString()
    };
  }

  saveData();
  renderSection(sectionId);
}

function resetSection(sectionId) {
  if (!confirm("Na pewno wyczyścić zaznaczenia w tej sekcji?")) return;

  const today = todayKey();
  Object.keys(data).forEach(key => {
    if (key.startsWith(sectionId + "::") && data[key].date === today) {
      delete data[key];
    }
  });

  saveData();
  renderSection(sectionId);
}

// ===== INICJALIZACJA =====
function init() {
  // Data
  const dateEl = document.getElementById("currentDate");
  const now = new Date();
  dateEl.textContent = now.toLocaleDateString("pl-PL", {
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

  // Eksport / Import
  document.getElementById("exportBtn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `obowiazki-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById("importBtn").addEventListener("click", () => {
    document.getElementById("importFile").click();
  });

  document.getElementById("importFile").addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        data = JSON.parse(ev.target.result);
        saveData();
        ["codzienne", "tygodnie", "dwa-tygodnie", "zwierzeta"].forEach(renderSection);
        alert("Dane zaimportowane!");
      } catch {
        alert("Błąd podczas importu pliku.");
      }
    };
    reader.readAsText(file);
  });

  // Render wszystkich sekcji
  ["codzienne", "tygodnie", "dwa-tygodnie", "zwierzeta"].forEach(renderSection);
}

init();