import { auth } from '../firebaseConfig';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string;
    email?: string | null;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
    },
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  return errInfo;
}

export function translateAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code || '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'Цей email уже зареєстрований. Спробуй увійти.';
    case 'auth/invalid-email':
      return 'Невірний формат email.';
    case 'auth/weak-password':
      return 'Пароль має містити щонайменше 6 символів.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Невірний email або пароль.';
    case 'auth/too-many-requests':
      return 'Забагато спроб. Зачекай хвилину й спробуй знову.';
    case 'auth/network-request-failed':
      return 'Немає зʼєднання з інтернетом.';
    case 'auth/operation-not-allowed':
      return 'У Firebase Console потрібно увімкнути Email/Password у розділі Authentication → Sign-in method.';
    default:
      return error instanceof Error ? error.message : 'Сталася помилка авторизації.';
  }
}
