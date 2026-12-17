import { useCallback, useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type PlatformKind = 'ios' | 'android' | 'desktop';

// Shared singleton state so Navbar, Footer, Modal, and OfflineIndicator stay synchronized
let deferredPromptSingleton: BeforeInstallPromptEvent | null = null;
let swInitialized = false;
let swOfflineReady = false;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

function initPwaSingletons() {
  if (swInitialized || typeof window === 'undefined') return;
  swInitialized = true;

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    deferredPromptSingleton = e as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredPromptSingleton = null;
    swOfflineReady = true;
    notifyListeners();
  });

  try {
    registerSW({
      immediate: true,
      onOfflineReady() {
        swOfflineReady = true;
        notifyListeners();
      },
      onRegisteredSW(_swUrl, reg) {
        if (reg && (reg.active || reg.waiting)) {
          swOfflineReady = true;
          notifyListeners();
        }
      },
      onRegisterError() {
        // Fallback manual CacheStorage remains available if SW registration fails
      }
    });
  } catch {
    // Graceful no-op in restricted sandboxes
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready
      .then(() => {
        swOfflineReady = true;
        notifyListeners();
      })
      .catch(() => {
        // Ignore if unsupported
      });
  }
}

export function usePWAInstall() {
  const [, setTick] = useState(0);
  const [isInstalled, setIsInstalled] = useState(false);
  const [platform, setPlatform] = useState<PlatformKind>('desktop');
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [cachedAssetCount, setCachedAssetCount] = useState<number>(0);
  const [isSyncingOffline, setIsSyncingOffline] = useState(false);

  const countCachedEntries = useCallback(async () => {
    if (typeof window === 'undefined' || !('caches' in window)) return 0;
    try {
      const names = await window.caches.keys();
      let total = 0;
      for (const name of names) {
        const cache = await window.caches.open(name);
        const keys = await cache.keys();
        total += keys.length;
      }
      setCachedAssetCount(total);
      if (total > 0) {
        swOfflineReady = true;
      }
      return total;
    } catch {
      return 0;
    }
  }, []);

  useEffect(() => {
    initPwaSingletons();

    const sub = () => setTick((t) => t + 1);
    listeners.add(sub);

    const ua = window.navigator.userAgent.toLowerCase();
    if (/iphone|ipad|ipod/.test(ua)) {
      setPlatform('ios');
    } else if (/android/.test(ua)) {
      setPlatform('android');
    } else {
      setPlatform('desktop');
    }

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    void countCachedEntries();

    return () => {
      listeners.delete(sub);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [countCachedEntries]);

  const install = useCallback(async () => {
    if (!deferredPromptSingleton) return false;
    await deferredPromptSingleton.prompt();
    const { outcome } = await deferredPromptSingleton.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      deferredPromptSingleton = null;
      swOfflineReady = true;
      notifyListeners();
      return true;
    }
    return false;
  }, []);

  // Explicitly warm browser CacheStorage with shell, manifest, icons, and loaded assets
  const verifyAndCacheOffline = useCallback(async () => {
    if (typeof window === 'undefined' || !('caches' in window)) return false;
    setIsSyncingOffline(true);
    try {
      const cache = await window.caches.open('seepora-offline-pack-v2');
      const shellUrls = [
        '/',
        '/index.html',
        '/manifest.webmanifest',
        '/favicon.svg',
        '/logo.svg',
        '/apple-touch-icon.png',
        '/pwa-192x192.png',
        '/pwa-512x512.png',
        '/pwa-maskable-512x512.png'
      ];

      // Also collect any loaded scripts, stylesheets, and images currently in the DOM
      const assetUrls = new Set<string>(shellUrls);
      document.querySelectorAll('script[src], link[rel="stylesheet"][href], img[src]').forEach((el) => {
        const attr = el.getAttribute('src') || el.getAttribute('href');
        if (attr && (attr.startsWith('/') || attr.startsWith(window.location.origin))) {
          assetUrls.add(attr);
        }
      });

      await Promise.allSettled(
        Array.from(assetUrls).map(async (url) => {
          try {
            const res = await fetch(url, { cache: 'reload' });
            if (res.ok) {
              await cache.put(url, res.clone());
            }
          } catch {
            // Skip unreachable URL when already offline
          }
        })
      );

      await countCachedEntries();
      swOfflineReady = true;
      notifyListeners();
      return true;
    } finally {
      setIsSyncingOffline(false);
    }
  }, [countCachedEntries]);

  return {
    isInstallable: !!deferredPromptSingleton,
    isInstalled,
    platform,
    isOnline,
    offlineReady: swOfflineReady || cachedAssetCount > 0,
    cachedAssetCount,
    isSyncingOffline,
    install,
    verifyAndCacheOffline
  };
}
