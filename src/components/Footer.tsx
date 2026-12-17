import React from 'react';
import { PageTab } from '../types';
import { ShieldAlert, Cpu, Award, ExternalLink, Download, Play, Mail, Globe, CheckCircle2, WifiOff } from 'lucide-react';
import { SeeporaLogo } from './SeeporaLogo';
import { PROJECT_METADATA } from '../data/projectData';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface FooterProps {
  onTabChange: (tab: PageTab) => void;
  onOpenBrief?: () => void;
  onOpenTour?: () => void;
  onOpenInstallApp?: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  onTabChange,
  onOpenBrief,
  onOpenTour,
  onOpenInstallApp
}) => {
  const { isInstalled, offlineReady, isOnline } = usePWAInstall();

  return (
    <footer className="bg-slate-900 text-slate-400 text-sm border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-10">
          {/* Brand & mission */}
          <div className="md:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <SeeporaLogo className="w-8 h-8 shrink-0" />
              <span className="text-lg font-bold tracking-tight text-white">SEEPORA</span>
              {!isOnline && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-900/70 border border-amber-500/50 text-amber-200 text-[10px] font-mono">
                  <WifiOff className="w-3 h-3" />
                  <span>Offline</span>
                </span>
              )}
            </div>

            {/* Official Badge & Quick Utilities */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenBrief?.()}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-950/80 hover:bg-amber-900 border border-amber-500/60 text-amber-300 text-xs font-semibold transition-colors cursor-pointer group shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                title="Open official Seva First Innovation Brief"
              >
                <Award className="w-4 h-4 text-amber-400 shrink-0 group-hover:scale-110 transition-transform" />
                <span>Seva First Innovation Brief</span>
                <span className="text-[10px] bg-amber-500/20 px-1.5 py-0.2 rounded text-amber-200 uppercase font-mono">
                  Official Entry
                </span>
              </button>

              <button
                type="button"
                onClick={() => onOpenTour?.()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 hover:text-white text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <Play className="w-3.5 h-3.5 text-rose-400" />
                <span>2-Min Tour PPT</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenInstallApp?.()}
                aria-label="Download full SEEPORA website app for complete offline use"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/60 text-emerald-200 hover:text-white text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                title="Install the entire SEEPORA website as a standalone app that works 100% offline"
              >
                {isInstalled ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                )}
                <span>{isInstalled ? 'Offline App Installed' : 'Download Offline App'}</span>
                {offlineReady && !isInstalled && (
                  <span className="text-[10px] font-mono bg-emerald-500/20 px-1.5 py-0.2 rounded text-emerald-300">
                    Offline Ready
                  </span>
                )}
              </button>
            </div>

            <p className="text-xs text-slate-300 font-medium">
              Detect Leaks. Protect Every Drop.
            </p>
            <p className="text-xs text-slate-400 leading-relaxed max-w-md">
              A student engineering research project exploring low-cost, surface-mounted rainwater sensor-strip nodes for localized water pipeline leak detection. Developed by Affan Adil (Class 8 student) under the guidance of Principal Sandip Dutta at PM Shri Jawahar Navodaya Vidyalaya.
            </p>

            {/* Affan Adil Social & Contact Links */}
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <a
                href="https://affanadil.lovable.dev"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-600/20 hover:bg-blue-600/35 border border-blue-500/50 text-blue-200 hover:text-white transition-colors font-medium"
                title="Visit Affan Adil's Portfolio"
              >
                <Globe className="w-3.5 h-3.5 text-cyan-400" />
                <span>affanadil.lovable.dev</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href="mailto:affanadil119@gmail.com"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-cyan-400" />
                <span>affanadil119@gmail.com</span>
              </a>
              <a
                href="mailto:pedomatrix@gmail.com"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white transition-colors"
              >
                <Mail className="w-3.5 h-3.5 text-cyan-400" />
                <span>pedomatrix@gmail.com</span>
              </a>
            </div>

            {/* Version Switch & V1 Link */}
            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-blue-950/80 border border-blue-600/50 text-blue-300 font-mono text-[11px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                SEEPORA V2 (Current)
              </span>
              <a
                href="https://pipeguards.vercel.app/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white transition-colors font-mono text-[11px]"
                title="View original V1 prototype at pipeguards.vercel.app"
              >
                <span>PipeGuards (V1)</span>
                <ExternalLink className="w-3 h-3 text-cyan-400" />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Platform Sections
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <button
                  type="button"
                  onClick={() => onTabChange('home')}
                  className="hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
                >
                  Home & Overview
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onTabChange('hardware')}
                  className="hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
                >
                  Hardware & Lab Evidence
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onTabChange('cost')}
                  className="hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
                >
                  ₹600 Itemised Cost BOM
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onTabChange('pilot')}
                  className="hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
                >
                  School Pilot Deployment Plan
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onTabChange('research')}
                  className="hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
                >
                  Research & Trials Matrix
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onTabChange('lab')}
                  className="hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
                >
                  Interactive Pipeline Lab
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onTabChange('about')}
                  className="hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
                >
                  About (Affan Adil & Mentor)
                </button>
              </li>
              <li className="pt-2 border-t border-slate-800 space-y-1.5">
                <button
                  type="button"
                  onClick={() => onOpenBrief?.()}
                  className="flex items-center gap-1.5 text-amber-400 hover:text-amber-300 transition-colors font-semibold cursor-pointer"
                >
                  <Award className="w-3.5 h-3.5 shrink-0" />
                  <span>Seva First Innovation Brief</span>
                </button>
                <a
                  href="https://pipeguards.vercel.app/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 text-cyan-400 hover:text-cyan-300 transition-colors font-medium text-[11px]"
                >
                  <span>PipeGuards (V1 Prototype)</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </li>
            </ul>
          </div>

          {/* Scientific Disclaimer */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-200 flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
              <span>Scientific Disclosure</span>
            </h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              {PROJECT_METADATA.statusLine}
            </p>
            <p className="text-xs text-slate-400 leading-relaxed">
              The sensor shows surface electrolytic wetness, not a confirmed interior pipe burst. Contextual classification is required before municipal pipeline shutoff.
            </p>
            <div className="text-xs text-slate-500 flex items-center gap-2 pt-1">
              <Cpu className="w-3 h-3 text-slate-400" />
              <span>Hardware: ESP8266 + FC-37 Interdigitated Strip</span>
            </div>
          </div>
        </div>

        {/* Bottom Bar with Compact Offline App Download Option */}
        <div className="pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p className="text-slate-500">
            © {new Date().getFullYear()} Project SEEPORA. Affan Adil · PM Shri Jawahar Navodaya Vidyalaya.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span>Principal: Sandip Dutta</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onOpenInstallApp?.()}
              aria-label="Download full website app for complete offline access"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-300 hover:text-emerald-200 font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
            >
              <Download className="w-3 h-3" />
              <span>{isInstalled ? 'Offline App Active' : 'Get Offline App'}</span>
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onOpenBrief?.()}
              className="text-amber-400 hover:text-amber-300 font-semibold cursor-pointer underline underline-offset-2 flex items-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 rounded"
            >
              <Award className="w-3.5 h-3.5" />
              <span>Seva First Innovation Brief</span>
            </button>
            <span aria-hidden="true">·</span>
            <a
              href="https://pipeguards.vercel.app/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1 transition-colors"
            >
              <span>V1: pipeguards.vercel.app</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
