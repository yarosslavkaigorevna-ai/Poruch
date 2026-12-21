import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';

/**
 * ============================================================================
 * КОНФІГУРАЦІЯ FIREBASE ДЛЯ PORUCH
 * ============================================================================
 * Де взяти ці ключі:
 * 1. Відкрий https://console.firebase.google.com/ і створи (або обери) проєкт.
 * 2. Натисни іконку шестерні (⚙️) -> "Project settings" (Налаштування проєкту).
 * 3. Прокрути вниз до "Your apps" -> натисни іконку веб-застосунку (</>).
 * 4. Зареєструй веб-застосунок і скопіюй об'єкт firebaseConfig нижче.
 *
 * Варіант А (найпростіший): встав свої значення прямо у поля нижче.
 * Варіант Б (для GitHub Actions / .env): задай змінні VITE_FIREBASE_* у .env.
 * ============================================================================
 */
export const firebaseConfig = {
  // <-- API Key проєкту poruch-8ffa3 (за бажанням можна перевизначити через VITE_FIREBASE_API_KEY)
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyC7Nn8O3ye2C2uwzAOP4yko6rz5vVQwXl8',

  // <-- Auth Domain
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'poruch-8ffa3.firebaseapp.com',

  // <-- Project ID
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'poruch-8ffa3',

  // <-- Storage Bucket
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'poruch-8ffa3.firebasestorage.app',

  // <-- Messaging Sender ID
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '1038056267687',

  // <-- App ID
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:1038056267687:web:84e134700bab86c2a12082',
};

/**
 * Перевіряє, чи користувач уже підставив справжні ключі Firebase.
 */
export const isFirebaseConfigured: boolean = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.appId &&
    !firebaseConfig.apiKey.startsWith('PASTE_') &&
    !firebaseConfig.projectId.startsWith('PASTE_') &&
    !firebaseConfig.appId.startsWith('PASTE_')
);

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

if (isFirebaseConfigured) {
  appInstance = initializeApp(firebaseConfig);
  authInstance = getAuth(appInstance);
  try {
    // Офлайн-кеш Firestore для стабільної роботи чату навіть без інтернету
    dbInstance = initializeFirestore(appInstance, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    dbInstance = getFirestore(appInstance);
  }
}

export const firebaseApp = appInstance;
export const auth = authInstance;
export const db = dbInstance;
