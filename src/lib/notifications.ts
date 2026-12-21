import { isNativeAndroidApp, showNativeNotification } from './nativeBridge';

const PREF_KEY = 'poruch_notifications_enabled_v1';

export type NotifPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export function getNotificationsPref(): boolean {
  try {
    return localStorage.getItem(PREF_KEY) !== '0';
  } catch {
    return true;
  }
}

export function setNotificationsPref(enabled: boolean): void {
  try {
    localStorage.setItem(PREF_KEY, enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

export function getNotificationPermissionState(): NotifPermissionState {
  if (isNativeAndroidApp()) return 'granted';
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export async function requestPoruchNotificationPermission(): Promise<NotifPermissionState> {
  if (isNativeAndroidApp()) {
    setNotificationsPref(true);
    return 'granted';
  }
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') setNotificationsPref(true);
    return result;
  } catch {
    return Notification.permission;
  }
}

export interface PoruchNotifPayload {
  title: string;
  body: string;
  tag?: string;
}

/**
 * Displays a phone/browser notification with the Poruch monochrome heart badge icon
 * shown in the Android status bar (R.drawable.ic_stat_heart in APK, /badge-heart.png in PWA).
 */
export async function sendPoruchNotification({
  title,
  body,
  tag = 'poruch-msg',
}: PoruchNotifPayload): Promise<boolean> {
  if (!getNotificationsPref()) return false;

  // 1. Native Android APK path -> real NotificationManager with R.drawable.ic_stat_heart
  if (isNativeAndroidApp()) {
    return showNativeNotification(title, body);
  }

  if (typeof window === 'undefined' || typeof Notification === 'undefined') return false;
  if (Notification.permission !== 'granted') return false;

  const options: NotificationOptions & { vibrate?: number[] } = {
    body,
    icon: '/pwa-192x192.png',
    badge: '/badge-heart.png',
    tag,
    vibrate: [120, 60, 120],
  };

  // 2. Service Worker path (required on Android Chrome so the heart badge appears in the status bar)
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options);
        return true;
      }
    }
  } catch {
    // fallback below
  }

  // 3. Desktop browser Notification fallback
  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/badge-heart.png',
      tag,
    });
    return true;
  } catch {
    return false;
  }
}
