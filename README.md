# Obowiązki Domowe 🧹

Aplikacja do wspólnego zaznaczania obowiązków domowych.
Oboje widzicie na żywo, kto co zrobił.

**Strona:** https://ryszardrecenzje-pixel.github.io/obowiazki-domowe/

---

## Jak uruchomić synchronizację (raz na zawsze)

### 1. Utwórz projekt Firebase (2 minuty)

1. Wejdź na [https://console.firebase.google.com/](https://console.firebase.google.com/)
2. Kliknij **"Dodaj projekt"** → nazwa np. `obowiazki-domowe`
3. Wyłącz Google Analytics (niepotrzebne) → Utwórz projekt

### 2. Dodaj aplikację Web

1. Na stronie głównej projektu kliknij ikonę **`</>`** (Web)
2. Nazwa aplikacji: `obowiazki`
3. **Nie** zaznaczaj Firebase Hosting
4. Kliknij **Zarejestruj aplikację**
5. Skopiuj obiekt `firebaseConfig` (wygląda mniej więcej tak):

```js
const firebaseConfig = {
  apiKey: "AIza...",
  authDomain: "obowiazki-domowe-xxxx.firebaseapp.com",
  databaseURL: "https://obowiazki-domowe-xxxx-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "obowiazki-domowe-xxxx",
  storageBucket: "obowiazki-domowe-xxxx.appspot.com",
  messagingSenderId: "123456789",
  appId: "1:123456789:web:abcdef"
};
```

### 3. Włącz Realtime Database

1. W menu po lewej kliknij **Build** → **Realtime Database**
2. Kliknij **Utwórz bazę danych**
3. Wybierz lokalizację **europe-west1** (Belgia)
4. Wybierz **Tryb testowy** → Włącz

### 4. Ustaw reguły (ważne!)

1. Przejdź do zakładki **Rules**
2. Wklej to:

```json
{
  "rules": {
    ".read": true,
    ".write": true
  }
}
```

3. Kliknij **Publish**

> Uwaga: to pozwala każdemu kto zna link zapisywać dane. Dla dwóch osób w domu jest OK. Później można zaostrzyć.

### 5. Wklej konfigurację do projektu

1. Otwórz plik `config.js` w tym repozytorium
2. Zamień zawartość obiektu `firebaseConfig` na tę skopiowaną z Firebase
3. Zapisz (commit + push)

Albo edytuj plik bezpośrednio na GitHubie:
- Wejdź w `config.js` → ołówek → wklej → Commit changes

### 6. Gotowe!

Odśwież stronę aplikacji. Na górze powinno pojawić się:
**✅ Połączono – synchronizacja działa**

Teraz Ty i partnerka widzicie na żywo co drugi zaznaczy.

---

## Funkcje

- Codzienne, raz w tygodniu, co dwa tygodnie, zwierzęta
- Wybór osoby (Ty / Partnerka)
- Synchronizacja w czasie rzeczywistym
- Działa też offline (zapis lokalny)
- Zakładka **Podsumowanie tygodnia** (przełącznik nad czasookresami) – kto zrobił więcej obowiązków, podział na kategorie i dni, przeglądanie poprzednich tygodni (historia zapisuje się w Firebase w `historia`)
