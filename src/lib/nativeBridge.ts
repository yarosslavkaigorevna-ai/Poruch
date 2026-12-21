export interface NativePermissions {
  overlay: boolean;
  usageStats: boolean;
  ignoringBattery: boolean;
}

interface PoruchNativePlugin {
  checkPermissions(): Promise<NativePermissions>;
  requestOverlayPermission(): Promise<void>;
  requestUsageStatsPermission(): Promise<void>;
  startOverlay(options: { petName: string; status: string; emoji: string }): Promise<void>;
  updateOverlay(options: { petName: string; status: string; emoji: string }): Promise<void>;
  stopOverlay(): Promise<void>;
  startActivityTracking(options: {
    serverUrl: string;
    roomId: string;
    memberId: 'a' | 'b';
  }): Promise<void>;
  stopActivityTracking(): Promise<void>;
  showNotification(options: { title: string; body: string }): Promise<void>;
  updateDrawingWidget(options: { dataUrl: string | null; serverUrl: string; roomId: string }): Promise<void>;
}

declare global {
  interface Window {
    Capacitor?: {
      isNativePlatform?: () => boolean;
      Plugins?: {
        PoruchNative?: PoruchNativePlugin;
      };
    };
  }
}

export function getNativePlugin(): PoruchNativePlugin | null {
  if (typeof window === 'undefined') return null;
  return window.Capacitor?.Plugins?.PoruchNative ?? null;
}

export function isNativeAndroidApp(): boolean {
  return Boolean(getNativePlugin());
}

export async function checkNativePermissions(): Promise<NativePermissions> {
  const plugin = getNativePlugin();
  if (!plugin) {
    return { overlay: false, usageStats: false, ignoringBattery: false };
  }
  return plugin.checkPermissions();
}

export async function requestOverlayPermission(): Promise<void> {
  await getNativePlugin()?.requestOverlayPermission();
}

export async function requestUsageStatsPermission(): Promise<void> {
  await getNativePlugin()?.requestUsageStatsPermission();
}

export async function startNativeOverlay(petName: string, status: string, emoji = '🐾'): Promise<void> {
  const plugin = getNativePlugin();
  if (!plugin) throw new Error('Доступно лише в нативному Android APK.');
  await plugin.startOverlay({ petName, status, emoji });
}

export async function stopNativeOverlay(): Promise<void> {
  await getNativePlugin()?.stopOverlay();
}

export async function startNativeActivityTracking(
  serverUrl: string,
  roomId: string,
  memberId: 'a' | 'b'
): Promise<void> {
  const plugin = getNativePlugin();
  if (!plugin) throw new Error('Доступно лише в нативному Android APK.');
  await plugin.startActivityTracking({ serverUrl, roomId, memberId });
}

export async function stopNativeActivityTracking(): Promise<void> {
  await getNativePlugin()?.stopActivityTracking();
}

export async function showNativeNotification(title: string, body: string): Promise<boolean> {
  const plugin = getNativePlugin();
  if (!plugin) return false;
  try {
    await plugin.showNotification({ title, body });
    return true;
  } catch {
    return false;
  }
}

export async function updateNativeDrawingWidget(
  dataUrl: string | null,
  serverUrl: string,
  roomId: string
): Promise<void> {
  const plugin = getNativePlugin();
  if (!plugin?.updateDrawingWidget) return;
  try {
    await plugin.updateDrawingWidget({ dataUrl, serverUrl, roomId });
  } catch {
    // ignore
  }
}
