import React, { useState } from 'react';
import { PageTab } from '../types';
import { Menu, X, ArrowUpRight, Award, Download, Play, Smartphone } from 'lucide-react';
import { SeeporaLogo } from './SeeporaLogo';

interface NavbarProps {
  activeTab: PageTab;
  onTabChange: (tab: PageTab) => void;
  onOpenInstallApp?: () => void;
  onOpenTour?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onTabChange,
  onOpenInstallApp,
  onOpenTour
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: { tab: PageTab; label: string }[] = [
    { tab: 'home', label: 'Home' },
    { tab: 'hardware', label: 'Hardware' },
    { tab: 'cost', label: 'Cost' },
    { tab: 'pilot', label: 'Pilot' },
    { tab: 'research', label: 'Research' },
    { tab: 'lab', label: 'Virtual Lab' },
    { tab: 'about', label: 'About' },
  ];

  const handleSelect = (tab: PageTab) => {
    onTabChange(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-2 md:gap-3 lg:gap-4 h-14 sm:h-16">
          {/* Zone 1: Single element brand wordmark + Seva First badge */}
          <div className="flex items-center gap-2.5 lg:gap-3 shrink-0">
            <button
              onClick={() => handleSelect('home')}
              className="flex items-center gap-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md py-1 cursor-pointer"
            >
              <SeeporaLogo className="w-7 h-7 sm:w-8 sm:h-8 shrink-0" />
              <span className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap">
                SEEPORA
              </span>
            </button>

            {/* Official Badge for Seva First Innovation Challenge */}
            <div className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-semibold shrink-0">
              <Award className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>Seva First Innovation Challenge</span>
            </div>
          </div>

          {/* Zone 2: Clean single-line nav links (comfortable tablet fit) */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-3 lg:gap-5 xl:gap-6 text-[13px] lg:text-sm font-medium text-slate-600 py-1"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.tab || (item.tab === 'about' && activeTab === 'team');
              return (
                <button
                  key={item.tab}
                  onClick={() => handleSelect(item.tab)}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded px-0.5 ${
                    isActive
                      ? 'text-blue-600 font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600 rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Action button + Mobile trigger */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Take 2-Min Tour Button */}
            <button
              onClick={() => onOpenTour?.()}
              className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition-colors whitespace-nowrap cursor-pointer shadow-2xs"
              title="Launch interactive slideshow tour"
            >
              <Play className="w-3 h-3 text-rose-600 fill-rose-600" />
              <span>2-Min Tour</span>
            </button>

            <button
              onClick={() => handleSelect('lab')}
              className="hidden lg:inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm active:scale-95"
            >
              <span>Launch Lab</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>

            {/* Mobile menu trigger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 cursor-pointer"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-5 space-y-1.5 shadow-lg max-h-[calc(100dvh-3.5rem)] overflow-y-auto animate-in slide-in-from-top-2 duration-150">
          {/* Seva First Innovation Challenge Badge on Mobile */}
          <div className="mb-2 p-2.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-600 shrink-0" />
            <span>Seva First Innovation Challenge Entry</span>
          </div>

          {/* Quick Tour Button on Mobile */}
          <div className="pb-2">
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenTour?.();
              }}
              className="w-full py-2.5 px-3 text-xs font-bold rounded-lg bg-gradient-to-r from-amber-500 via-rose-500 to-purple-600 text-white flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>Take the 2-Minute Tour (Interactive Slides)</span>
            </button>
          </div>

          {navItems.map((item) => {
            const isActive = activeTab === item.tab || (item.tab === 'about' && activeTab === 'team');
            return (
              <button
                key={item.tab}
                onClick={() => handleSelect(item.tab)}
                className={`w-full text-left px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-blue-50 text-blue-700 font-bold'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <div className="pt-2 grid grid-cols-2 gap-2">
            <button
              onClick={() => handleSelect('lab')}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors cursor-pointer"
            >
              <span>Open 3D Lab</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
            {onOpenInstallApp && (
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenInstallApp();
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors cursor-pointer"
              >
                <Smartphone className="w-4 h-4" />
                <span>Offline App</span>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
