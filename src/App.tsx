/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { PageTab } from './types';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { TwoMinuteTourModal } from './components/TwoMinuteTourModal';
import { InstallAppModal } from './components/InstallAppModal';
import { SevaFirstBriefModal } from './components/SevaFirstBriefModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { HomeView } from './pages/HomeView';
import { HardwareView } from './pages/HardwareView';
import { CostView } from './pages/CostView';
import { PilotView } from './pages/PilotView';
import { HowItWorksView } from './pages/HowItWorksView';
import { InteractiveLabView } from './pages/InteractiveLabView';
import { ResearchView } from './pages/ResearchView';
import { AboutView } from './pages/AboutView';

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
        </main>

        <Footer
          onTabChange={handleTabChange}
          onOpenBrief={() => setIsBriefOpen(true)}
          onOpenTour={() => setIsTourOpen(true)}
          onOpenInstallApp={() => setIsInstallAppOpen(true)}
        />
      </div>

      {/* Interactive Modals */}
      <TwoMinuteTourModal
        isOpen={isTourOpen}
        onClose={() => setIsTourOpen(false)}
        onNavigateTab={handleTabChange}
      />

      <InstallAppModal
        isOpen={isInstallAppOpen}
        onClose={() => setIsInstallAppOpen(false)}
      />

      <SevaFirstBriefModal
        isOpen={isBriefOpen}
        onClose={() => setIsBriefOpen(false)}
      />

      <OfflineIndicator />
    </div>
  );
}
