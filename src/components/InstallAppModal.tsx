import React, { useState, useEffect } from 'react';
import {
  X,
  Download,
  Smartphone,
  Apple,
  CheckCircle2,
  Share2,
  PlusSquare,
  ShieldCheck,
  WifiOff,
  Zap,
  RefreshCw,
  HardDriveDownload
} from 'lucide-react';
import { SeeporaLogo } from './SeeporaLogo';
import { usePWAInstall, PlatformKind } from '../hooks/usePWAInstall';

interface InstallAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({ isOpen, onClose }) => {
  const {
    isInstallable,
    isInstalled,
    platform: detectedPlatform,
    offlineReady,
    cachedAssetCount,
    isSyncingOffline,
    install,
    verifyAndCacheOffline
  } = usePWAInstall();

  const [platform, setPlatform] = useState<PlatformKind>(detectedPlatform);

  useEffect(() => {
    setPlatform(detectedPlatform);
  }, [detectedPlatform]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-900 max-h-[92vh] flex flex-col"
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-seepora-title"
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-800 via-blue-700 to-sky-700 p-6 text-white relative shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            aria-label="Close download offline app modal"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-white/15 p-2 border border-white/25 flex items-center justify-center shadow-inner">
              <SeeporaLogo className="w-full h-full" />
            </div>
            <div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-sky-200 font-semibold">
                Full Offline Web App (PWA)
              </span>
              <h2 id="install-seepora-title" className="text-xl font-bold tracking-tight text-white">
                Download SEEPORA for Offline Use
              </h2>
            </div>
          </div>
          <p className="text-xs text-blue-100 mt-2 leading-relaxed">
            Install SEEPORA onto your Android phone, iPhone, iPad, Windows, or Mac. Once installed, all 8 sections, 3D labs, calculators, and bench logs open and run anywhere with zero internet.
          </p>
        </div>

        {/* Platform Selector Tabs */}
        <div className="flex border-b border-slate-200 bg-slate-50 text-xs font-semibold shrink-0">
          <button
            type="button"
            onClick={() => setPlatform('android')}
            aria-pressed={platform === 'android'}
            className={`flex-1 py-3 text-center transition-colors flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              platform === 'android'
                ? 'bg-white text-blue-700 border-b-2 border-blue-700'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Smartphone className="w-4 h-4 text-emerald-700" />
            <span>Android / Chrome</span>
          </button>
          <button
            type="button"
            onClick={() => setPlatform('ios')}
            aria-pressed={platform === 'ios'}
            className={`flex-1 py-3 text-center transition-colors flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              platform === 'ios'
                ? 'bg-white text-blue-700 border-b-2 border-blue-700'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Apple className="w-4 h-4 text-slate-800" />
            <span>iPhone / iPad</span>
          </button>
          <button
            type="button"
            onClick={() => setPlatform('desktop')}
            aria-pressed={platform === 'desktop'}
            className={`flex-1 py-3 text-center transition-colors flex items-center justify-center gap-1.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
              platform === 'desktop'
                ? 'bg-white text-blue-700 border-b-2 border-blue-700'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Download className="w-4 h-4 text-blue-700" />
            <span>Windows / Mac</span>
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="p-6 space-y-5 overflow-y-auto">
          {/* 1-Click Native Browser Install Prompt */}
          {isInstallable && !isInstalled && (
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <span className="text-xs font-bold text-blue-900">1-Click Offline App Install Ready</span>
                <p className="text-[11px] text-blue-800">
                  Downloads the complete site onto this device for standalone offline launch.
                </p>
              </div>
              <button
                type="button"
                onClick={install}
                className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-bold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Install App</span>
              </button>
            </div>
          )}

          {isInstalled && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>SEEPORA is installed as a standalone offline app on this device.</span>
            </div>
          )}

          {/* Full-Site Offline Cache Status & Sync Verification */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                <HardDriveDownload className="w-4 h-4 text-blue-700" />
                <span>
                  {offlineReady
                    ? 'Full Website Cached for Offline Use'
                    : 'Local Offline Cache Preparing...'}
                </span>
              </div>
              <p className="text-[11px] text-slate-600">
                {cachedAssetCount > 0
                  ? `${cachedAssetCount} local cache entries stored (pages, 3D labs, photos & BOM data).`
                  : 'Syncs all pages, 3D rigs, bench images, and CSV trials into local browser storage.'}
              </p>
            </div>

            <button
              type="button"
              onClick={verifyAndCacheOffline}
              disabled={isSyncingOffline}
              aria-label="Cache and verify full website files for offline use"
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-mono font-semibold cursor-pointer shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncingOffline ? 'animate-spin' : ''}`} />
              <span>{isSyncingOffline ? 'Caching...' : offlineReady ? 'Re-Sync Offline' : 'Cache Offline Now'}</span>
            </button>
          </div>

          {/* Android Step-by-Step Instructions */}
          {platform === 'android' && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                How to Install on Android:
              </h3>
              <div className="space-y-2.5 text-xs text-slate-700">
                <div className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div>
                    <strong className="text-slate-900">Tap the browser menu (⋮)</strong> in Chrome or Samsung Internet at the top right.
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <div>
                    <strong className="text-slate-900">Tap "Add to Home screen" → "Install app"</strong> to download the standalone app package.
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center shrink-0">
                    3
                  </span>
                  <div>
                    <strong className="text-slate-900">Open SEEPORA from your Home Screen</strong> — even in Airplane Mode, every page and 3D simulation runs offline.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* iOS Step-by-Step Instructions */}
          {platform === 'ios' && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                How to Install on iPhone / iPad (Safari):
              </h3>
              <div className="space-y-2.5 text-xs text-slate-700">
                <div className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="w-5 h-5 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center shrink-0">
                    1
                  </div>
                  <div>
                    Open in <strong>Safari</strong> and tap the{' '}
                    <strong className="text-slate-900 inline-flex items-center gap-1 mx-0.5">
                      <Share2 className="w-3.5 h-3.5 text-blue-700" /> Share button
                    </strong>{' '}
                    in the toolbar.
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="w-5 h-5 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center shrink-0">
                    2
                  </div>
                  <div>
                    Scroll down and tap{' '}
                    <strong className="text-slate-900 inline-flex items-center gap-1 mx-0.5">
                      <PlusSquare className="w-3.5 h-3.5 text-slate-700" /> Add to Home Screen
                    </strong>
                    .
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <div className="w-5 h-5 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center shrink-0">
                    3
                  </div>
                  <div>
                    Tap <strong className="text-slate-900">"Add"</strong>. SEEPORA launches full-screen from your Home Screen with cached offline access.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Desktop Instructions */}
          {platform === 'desktop' && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                How to Install on Windows / Mac (Chrome or Edge):
              </h3>
              <div className="space-y-2.5 text-xs text-slate-700">
                <div className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center shrink-0">
                    1
                  </span>
                  <div>
                    Click <strong>"Install App"</strong> above if shown, or click the{' '}
                    <strong className="text-slate-900 inline-flex items-center gap-1">
                      <Download className="w-3 h-3 text-blue-700" /> Install SEEPORA
                    </strong>{' '}
                    icon in the browser address bar (or Menu → Save and share → Install page as app).
                  </div>
                </div>
                <div className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100">
                  <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-800 font-bold flex items-center justify-center shrink-0">
                    2
                  </span>
                  <div>
                    Open SEEPORA anytime from your Desktop or Start Menu — all 3D models, simulations, charts, and research data run 100% offline.
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Feature Highlights Grid */}
          <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-100 text-center">
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex flex-col items-center">
              <WifiOff className="w-4 h-4 text-blue-700 mb-1" />
              <span className="text-[11px] font-bold text-slate-800">Full Offline</span>
              <span className="text-[10px] text-slate-500">All 8 sections</span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex flex-col items-center">
              <Zap className="w-4 h-4 text-amber-700 mb-1" />
              <span className="text-[11px] font-bold text-slate-800">Local 3D Rigs</span>
              <span className="text-[10px] text-slate-500">Zero server needed</span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 flex flex-col items-center">
              <ShieldCheck className="w-4 h-4 text-emerald-700 mb-1" />
              <span className="text-[11px] font-bold text-slate-800">Auto-Sync</span>
              <span className="text-[10px] text-slate-500">Updates online</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs shrink-0">
          <span className="text-slate-600">PM Shri Jawahar Navodaya Vidyalaya</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
