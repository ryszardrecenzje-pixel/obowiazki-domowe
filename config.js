// ============================================
//  KONFIGURACJA FIREBASE – WYPEŁNIJ PONIŻEJ
// ============================================
//
// 1. Wejdź na https://console.firebase.google.com/
// 2. Utwórz nowy projekt (może być nazwa "obowiazki-domowe")
// 3. W projekcie kliknij ikonę </> (Web) i zarejestruj aplikację
// 4. Skopiuj obiekt firebaseConfig i wklej poniżej
// 5. W Firebase → Realtime Database → Utwórz bazę (tryb testowy)
// 6. W Rules ustaw:
//
//    {
//      "rules": {
//        ".read": true,
//        ".write": true
//      }
//    }
//
// 7. Zapisz i odśwież stronę aplikacji
// ============================================

const firebaseConfig = {
  apiKey: "TUTAJ_WKLEJ_SWOJ_API_KEY",
  authDomain: "TUTAJ_WKLEJ_SWOJ_AUTH_DOMAIN",
  databaseURL: "TUTAJ_WKLEJ_SWOJ_DATABASE_URL",
  projectId: "TUTAJ_WKLEJ_SWOJ_PROJECT_ID",
  storageBucket: "TUTAJ_WKLEJ_SWOJ_STORAGE_BUCKET",
  messagingSenderId: "TUTAJ_WKLEJ_SWOJ_MESSAGING_SENDER_ID",
  appId: "TUTAJ_WKLEJ_SWOJ_APP_ID"
};

// Sprawdzenie czy konfiguracja jest wypełniona
window.FIREBASE_CONFIGURED = !firebaseConfig.apiKey.includes("TUTAJ_");