/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useState, useEffect } from 'react';
import { PageTab } from './types';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { OfflineIndicator } from './components/OfflineIndicator';
import { HomeView } from './pages/HomeView';

// Route-level & modal code splitting for lightweight initial mobile/tablet load
const HardwareView = lazy(() =>
  import('./pages/HardwareView').then((m) => ({ default: m.HardwareView }))
);
const CostView = lazy(() =>
  import('./pages/CostView').then((m) => ({ default: m.CostView }))
);
const PilotView = lazy(() =>
  import('./pages/PilotView').then((m) => ({ default: m.PilotView }))
);
const HowItWorksView = lazy(() =>
  import('./pages/HowItWorksView').then((m) => ({ default: m.HowItWorksView }))
);
const InteractiveLabView = lazy(() =>
  import('./pages/InteractiveLabView').then((m) => ({ default: m.InteractiveLabView }))
);
const ResearchView = lazy(() =>
  import('./pages/ResearchView').then((m) => ({ default: m.ResearchView }))
);
const AboutView = lazy(() =>
  import('./pages/AboutView').then((m) => ({ default: m.AboutView }))
);

const TwoMinuteTourModal = lazy(() =>
  import('./components/TwoMinuteTourModal').then((m) => ({ default: m.TwoMinuteTourModal }))
);
const InstallAppModal = lazy(() =>
  import('./components/InstallAppModal').then((m) => ({ default: m.InstallAppModal }))
);
const SevaFirstBriefModal = lazy(() =>
  import('./components/SevaFirstBriefModal').then((m) => ({ default: m.SevaFirstBriefModal }))
);

const TabContainerFallback: React.FC = () => (
  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
    <div className="h-8 w-56 rounded-lg bg-slate-200/80" />
    <div className="h-44 w-full rounded-2xl bg-slate-100 border border-slate-200" />
  </div>
);

export default function App() {
  const [activeTab, setActiveTab] = useState<PageTab>('home');
  const [labPreset, setLabPreset] = useState<'NORMAL' | 'PINHOLE' | 'RAIN' | 'BURST' | null>(null);
  const [isTourOpen, setIsTourOpen] = useState<boolean>(false);
  const [isInstallAppOpen, setIsInstallAppOpen] = useState<boolean>(false);
  const [isBriefOpen, setIsBriefOpen] = useState<boolean>(false);

  // Sync hash routing if present
  useEffect(() => {
    const validTabs: PageTab[] = [
      'home',
      'hardware',
      'cost',
      'pilot',
      'research',
      'lab',
      'about',
      'team',
      'how-it-works'
    ];

    const handleHashChange = () => {
      const hash = window.location.hash.replace('#', '') as PageTab;
      if (validTabs.includes(hash)) {
        setActiveTab(hash);
      }
    };

    if (window.location.hash) {
      handleHashChange();
    }

    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const handleTabChange = (tab: PageTab) => {
    setActiveTab(tab);
    window.location.hash = tab;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLaunchLabPreset = (preset: 'NORMAL' | 'PINHOLE' | 'RAIN' | 'BURST') => {
    setLabPreset(preset);
    handleTabChange('lab');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 selection:bg-blue-100 selection:text-blue-900">
      <div className="flex flex-col min-h-screen">
        <Navbar
          activeTab={activeTab}
          onTabChange={handleTabChange}
          onOpenInstallApp={() => setIsInstallAppOpen(true)}
          onOpenTour={() => setIsTourOpen(true)}
        />

        <main className="flex-1">
          {activeTab === 'home' && (
            <HomeView
              onTabChange={handleTabChange}
              onLaunchLabPreset={handleLaunchLabPreset}
              onOpenTour={() => setIsTourOpen(true)}
              onOpenInstallApp={() => setIsInstallAppOpen(true)}
            />
          )}

          {activeTab !== 'home' && (
            <Suspense fallback={<TabContainerFallback />}>
              {activeTab === 'hardware' && <HardwareView />}
              {activeTab === 'cost' && <CostView />}
              {activeTab === 'pilot' && <PilotView />}
              {activeTab === 'how-it-works' && <HowItWorksView />}
              {activeTab === 'lab' && (
                <InteractiveLabView
                  initialPreset={labPreset}
                  onClearInitialPreset={() => setLabPreset(null)}
                />
              )}
              {activeTab === 'research' && <ResearchView />}
              {(activeTab === 'about' || activeTab === 'team') && (
                <AboutView onTabChange={handleTabChange} />
              )}
            </Suspense>
          )}
        </main>

        <Footer
          onTabChange={handleTabChange}
          onOpenBrief={() => setIsBriefOpen(true)}
          onOpenTour={() => setIsTourOpen(true)}
          onOpenInstallApp={() => setIsInstallAppOpen(true)}
        />
      </div>

      {/* Lazy-loaded Interactive Modals */}
      <Suspense fallback={null}>
        {isTourOpen && (
          <TwoMinuteTourModal
            isOpen={isTourOpen}
            onClose={() => setIsTourOpen(false)}
            onNavigateTab={handleTabChange}
          />
        )}
        {isInstallAppOpen && (
          <InstallAppModal
            isOpen={isInstallAppOpen}
            onClose={() => setIsInstallAppOpen(false)}
          />
        )}
        {isBriefOpen && (
          <SevaFirstBriefModal
            isOpen={isBriefOpen}
            onClose={() => setIsBriefOpen(false)}
          />
        )}
      </Suspense>

      <OfflineIndicator />
    </div>
  );
}
