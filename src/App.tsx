import React, { useState, useEffect } from 'react';
import MobileHeader from './components/MobileHeader.jsx';
import MobileBottomNav from './components/MobileBottomNav.jsx';
import MobileContests from './components/MobileContests.jsx';
import MobileFeed from './components/MobileFeed.jsx';
import MobileDraw from './components/MobileDraw.jsx';
import DrawModeLauncher from './components/DrawModeLauncher.jsx';
import EditMugguStudio from './components/EditMugguStudio.jsx';
import MobileJudge from './components/MobileJudge.jsx';
import MobileProfile from './components/MobileProfile.jsx';
import MobileEntryDetail from './components/MobileEntryDetail.jsx';
import MobileSubmitModal from './components/MobileSubmitModal.jsx';
import OfflineBanner from './components/OfflineBanner.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { LanguageProvider, useLanguage } from './utils/i18n.jsx';
import {
  getStoredContests,
  saveStoredContests,
  getStoredEntries,
  saveStoredEntries,
  getUserVotes,
  toggleUserVote,
  getUserProfile,
  saveUserProfile,
  getDailyStreak,
  recordDailyStreakActivity
} from './utils/storage.js';
import { App as NativeApp } from '@capacitor/app';
import { COMMUNITY_ENABLED } from './config.js';
import { isNative } from './utils/platform.js';
import { loadGallery, addToGallery, removeFromGallery } from './v1/gallery.js';
import TodayTab from './v1/TodayTab.jsx';
import GalleryTab from './v1/GalleryTab.jsx';
import MugguDetail from './v1/MugguDetail.jsx';
import SaveMugguSheet from './v1/SaveMugguSheet.jsx';

const TABS = COMMUNITY_ENABLED
  ? ['feed', 'draw', 'contests', 'judge', 'profile']
  : ['today', 'draw', 'feed', 'profile'];
const HOME_TAB = TABS[0];
const SAVED_DRAWING_KEY = 'muggu_saved_drawing_v1';
const CHALLENGE_KEY = 'muggu_challenge_started_v1';

const drawingSignature = (history: any[]) =>
  `${history.length}:${history[history.length - 1]?.points?.length ?? 0}`;

function AppShell() {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const action = params.get('action');
      if (action === 'draw') return 'draw';
      if (action === 'daily') return COMMUNITY_ENABLED ? 'contests' : 'today';
      // v1 always opens on Today: that is the daily habit.
      const savedTab = COMMUNITY_ENABLED ? localStorage.getItem('muggu_active_tab_v1') : null;
      if (savedTab && TABS.includes(savedTab)) {
        return savedTab;
      }
    } catch {
      // ignore storage errors
    }
    return HOME_TAB;
  });
  const [contests, setContests] = useState<any[]>([]);
  const [entries, setEntries] = useState<any[]>([]);
  const [userVotes, setUserVotes] = useState<Record<string, boolean>>({});
  const [profile, setProfile] = useState<any>(() => getUserProfile());
  const [dailyStreak, setDailyStreak] = useState<any>(() => getDailyStreak());
  const [drawMode, setDrawMode] = useState<'launcher' | 'edit' | 'canvas'>('launcher');
  const [drawingHistory, setDrawingHistory] = useState<any[]>(() => {
    try {
      const saved = localStorage.getItem('muggu_active_drawing_v1');
      const parsed = saved ? JSON.parse(saved) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const drawingHistoryRef = React.useRef(drawingHistory);
  drawingHistoryRef.current = drawingHistory;

  useEffect(() => {
    try {
      localStorage.setItem('muggu_active_tab_v1', activeTab);
    } catch {
      // ignore storage errors
    }
  }, [activeTab]);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        localStorage.setItem('muggu_active_drawing_v1', JSON.stringify(drawingHistoryRef.current));
      } catch (e) {
        console.error(e);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [drawingHistory]);

  useEffect(() => {
    const flushDrawing = () => {
      try {
        localStorage.setItem('muggu_active_drawing_v1', JSON.stringify(drawingHistoryRef.current));
      } catch (e) {
        console.error(e);
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') flushDrawing();
    };
    window.addEventListener('pagehide', flushDrawing);
    window.addEventListener('beforeunload', flushDrawing);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      flushDrawing();
      window.removeEventListener('pagehide', flushDrawing);
      window.removeEventListener('beforeunload', flushDrawing);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Modals & Filters
  const [selectedEntry, setSelectedEntry] = useState<any>(null);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [selectedContestFilter, setSelectedContestFilter] = useState<string | null>(null);
  const [submitPrefills, setSubmitPrefills] = useState({
    contestId: '',
    imageData: '',
    dotSpec: '',
    isEditedVector: false
  });

  useEffect(() => {
    if (COMMUNITY_ENABLED) {
      setContests(getStoredContests());
      setEntries(getStoredEntries());
      setUserVotes(getUserVotes());
    } else {
      loadGallery().then(setEntries).catch((err) => console.error('Could not open gallery:', err));
    }
    setDailyStreak(getDailyStreak());

    // Handle Android PWA home-screen shortcuts (?action=daily or ?action=draw)
    try {
      const params = new URLSearchParams(window.location.search);
      const action = params.get('action');
      if (action === 'daily') {
        setSubmitPrefills({ contestId: 'daily-streak', imageData: '', dotSpec: '', isEditedVector: false });
        setIsSubmitModalOpen(true);
      }
      if (action) {
        const cleanUrl = window.location.pathname + window.location.hash;
        window.history.replaceState({}, '', cleanUrl);
      }
    } catch {
      // ignore URL parsing errors
    }
  }, []);

  const handleSaveProfile = (updatedProfile: any) => {
    setProfile(updatedProfile);
    saveUserProfile(updatedProfile);
  };

  const handleVote = (entryId: string) => {
    const { updatedEntries } = toggleUserVote(entryId);
    setEntries(updatedEntries);
    setUserVotes(getUserVotes());
    if (selectedEntry && selectedEntry.id === entryId) {
      const refreshed = updatedEntries.find((e: any) => e.id === entryId);
      if (refreshed) setSelectedEntry(refreshed);
    }
  };

  const handleAddEntry = (newEntry: any) => {
    const updatedStreak = recordDailyStreakActivity();
    setDailyStreak(updatedStreak);

    const enrichedEntry = {
      ...newEntry,
      streakDay: newEntry.isDailyStreak ? updatedStreak.currentStreak : newEntry.streakDay
    };

    const updated = [enrichedEntry, ...entries];
    setEntries(updated);
    saveStoredEntries(updated);

    // Update contest entry count
    const updatedContests = contests.map(c => {
      if (c.id === enrichedEntry.contestId) {
        return { ...c, entriesCount: (c.entriesCount || 0) + 1 };
      }
      return c;
    });
    setContests(updatedContests);
    saveStoredContests(updatedContests);

    setSelectedContestFilter(null);
    setActiveTab('feed');
  };

  const handleUpdateEntryScore = (entryId: string, juryScore: any, isWinner: string) => {
    const updated = entries.map(e => {
      if (e.id === entryId) {
        return {
          ...e,
          juryScore,
          isWinner: isWinner || e.isWinner
        };
      }
      return e;
    });
    setEntries(updated);
    saveStoredEntries(updated);
  };

  const handleDrawingSubmit = React.useCallback((dataUrl: string, dotSpecLabel: string) => {
    setSubmitPrefills({
      contestId: contests[0]?.id || 'daily-streak',
      imageData: dataUrl,
      dotSpec: dotSpecLabel || '5 to 1 Diamond',
      isEditedVector: false
    });
    setIsSubmitModalOpen(true);
  }, [contests]);

  const handleEditedVectorSubmit = React.useCallback((dataUrl: string, dotSpecLabel: string) => {
    setSubmitPrefills({
      contestId: 'daily-streak',
      imageData: dataUrl,
      dotSpec: dotSpecLabel || 'Traced Vector',
      isEditedVector: true
    });
    setIsSubmitModalOpen(true);
  }, []);

  const handleSelectTab = React.useCallback((nextTab: string) => {
    if (nextTab === 'draw') {
      // Clicking Draw always presents the two options cleanly
      setDrawMode('launcher');
    }
    setActiveTab(nextTab);
  }, []);

  const openSaveSheet = () => {
    setSubmitPrefills({ contestId: '', imageData: '', dotSpec: '', isEditedVector: false });
    setIsSubmitModalOpen(true);
  };

  const handleStartChallenge = (challenge: any) => {
    const alreadyStarted = localStorage.getItem(CHALLENGE_KEY) === challenge.id && drawingHistory.length > 0;
    const isSaved = localStorage.getItem(SAVED_DRAWING_KEY) === drawingSignature(drawingHistory);
    const startFresh =
      !alreadyStarted && (drawingHistory.length === 0 || isSaved || window.confirm(t('unfinishedDrawing')));
    if (startFresh) {
      setDrawingHistory([]);
      localStorage.setItem(CHALLENGE_KEY, challenge.id);
      // MobileDraw reads its dot grid from this session record when it opens.
      localStorage.setItem(
        'muggu_canvas_session_v1',
        JSON.stringify({ gridPattern: challenge.gridPattern, dotCount: challenge.dotCount })
      );
    }
    setDrawMode('canvas');
    setActiveTab('draw');
  };

  // Rejects if storage fails, so the sheet can tell the user instead of losing the picture.
  const handleSaveMuggu = async (entry: any) => {
    const fromCanvas = Boolean(submitPrefills.imageData) && !submitPrefills.isEditedVector;
    setEntries(await addToGallery(entry, entries));
    setDailyStreak(recordDailyStreakActivity());
    if (fromCanvas) localStorage.setItem(SAVED_DRAWING_KEY, drawingSignature(drawingHistory));
    setIsSubmitModalOpen(false);
    setActiveTab('feed');
    setSelectedEntry(entry);
  };

  const handleDeleteMuggu = async (id: string) => {
    setEntries(await removeFromGallery(id, entries));
    setSelectedEntry(null);
  };

  // Android back button: close what is open, then go home, then leave the app.
  const goBackRef = React.useRef<() => void>(() => {});
  goBackRef.current = () => {
    if (isSubmitModalOpen) setIsSubmitModalOpen(false);
    else if (selectedEntry) setSelectedEntry(null);
    else if (activeTab === 'draw' && drawMode !== 'launcher') setDrawMode('launcher');
    else if (activeTab !== HOME_TAB) setActiveTab(HOME_TAB);
    else NativeApp.exitApp();
  };
  useEffect(() => {
    if (!isNative) return;
    const listener = NativeApp.addListener('backButton', () => goBackRef.current());
    return () => {
      listener.then((l) => l.remove());
    };
  }, []);

  // Keep the streak right when the app is reopened from the background on a new day.
  useEffect(() => {
    const refresh = () => document.visibilityState === 'visible' && setDailyStreak(getDailyStreak());
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, []);

  const handleSelectContestFromList = (contestId: string) => {
    setSelectedContestFilter(contestId);
    setActiveTab('feed');
  };

  const handleEnterContestFromList = (contestId: string) => {
    setSubmitPrefills({
      contestId,
      imageData: '',
      dotSpec: '',
      isEditedVector: false
    });
    setIsSubmitModalOpen(true);
  };

  const isDrawTab = activeTab === 'draw';
  const isContestsTab = activeTab === 'contests';
  const isViewportLocked = isDrawTab || isContestsTab;

  return (
    <div className="min-h-screen bg-black text-zinc-50 flex justify-center selection:bg-[#f5c518]/30 selection:text-[#facc15]">
      {/* Mobile-First Phone Container */}
      <div
        className={`w-full max-w-md bg-[#050507] flex flex-col shadow-2xl shadow-black border-x border-white/10 relative ${
          isViewportLocked ? 'h-[100dvh] overflow-hidden' : 'min-h-screen'
        }`}
      >
        {/* Translucent Glass Mobile Header */}
        <MobileHeader
          translucent={isDrawTab}
          onOpenSubmit={() => {
            setSubmitPrefills({ contestId: '', imageData: '', dotSpec: '', isEditedVector: false });
            setIsSubmitModalOpen(true);
          }}
        />

        {/* Non-intrusive offline indicator */}
        <OfflineBanner />

        {/* Main Content Area */}
        <main
          className={`flex-1 ${
            isDrawTab
              ? 'min-h-0 flex flex-col px-3 pt-1.5 pb-[58px] overflow-hidden'
              : isContestsTab
              ? 'min-h-0 flex flex-col px-3.5 pt-2 pb-[max(4rem,calc(3.75rem+env(safe-area-inset-bottom)))] overflow-hidden'
              : 'px-4 pt-3 overflow-y-auto'
          }`}
        >
          {activeTab === 'today' && (
            <TodayTab dailyStreak={dailyStreak} onDraw={handleStartChallenge} onAddPhoto={openSaveSheet} />
          )}

          {!COMMUNITY_ENABLED && activeTab === 'feed' && (
            <GalleryTab
              entries={entries}
              onSelect={setSelectedEntry}
              onDraw={() => handleSelectTab('draw')}
              onAddPhoto={openSaveSheet}
            />
          )}

          {COMMUNITY_ENABLED && activeTab === 'feed' && (
            <MobileFeed
              entries={entries}
              contests={contests}
              userVotes={userVotes}
              onVote={handleVote}
              onSelectEntry={setSelectedEntry}
              selectedContestId={selectedContestFilter}
              onClearContestFilter={() => setSelectedContestFilter(null)}
            />
          )}

          {activeTab === 'draw' && drawMode === 'launcher' && (
            <DrawModeLauncher
              onSelectEdit={() => setDrawMode('edit')}
              onSelectCanvas={() => setDrawMode('canvas')}
            />
          )}

          {activeTab === 'draw' && drawMode === 'edit' && (
            <EditMugguStudio
              onBack={() => setDrawMode('launcher')}
              onPostEdited={handleEditedVectorSubmit}
            />
          )}

          {activeTab === 'draw' && drawMode === 'canvas' && (
            <MobileDraw
              drawingHistory={drawingHistory}
              setDrawingHistory={setDrawingHistory}
              onSubmitDrawing={handleDrawingSubmit}
              onBack={() => setDrawMode('launcher')}
            />
          )}

          {activeTab === 'contests' && (
            <MobileContests
              contests={contests}
              dailyStreak={dailyStreak}
              onSelectContest={handleSelectContestFromList}
              onEnterContest={handleEnterContestFromList}
            />
          )}

          {activeTab === 'judge' && (
            <MobileJudge
              entries={entries}
              onUpdateEntryScore={handleUpdateEntryScore}
            />
          )}

          {activeTab === 'profile' && (
            <MobileProfile
              profile={profile}
              onSaveProfile={handleSaveProfile}
              entries={entries}
              userVotes={userVotes}
              dailyStreak={dailyStreak}
              onSelectEntry={setSelectedEntry}
              onOpenDraw={() => {
                setDrawMode('launcher');
                setActiveTab('draw');
              }}
              onOpenSubmit={() => {
                setSubmitPrefills({ contestId: '', imageData: '', dotSpec: '', isEditedVector: false });
                setIsSubmitModalOpen(true);
              }}
              onOpenDailyPost={() => {
                setSubmitPrefills({ contestId: 'daily-streak', imageData: '', dotSpec: '', isEditedVector: false });
                setIsSubmitModalOpen(true);
              }}
            />
          )}
        </main>

        {/* Translucent Glass Mobile Bottom Navigation */}
        <MobileBottomNav
          activeTab={activeTab}
          setActiveTab={handleSelectTab}
          translucent={isDrawTab}
        />

        {/* Modals */}
        {!COMMUNITY_ENABLED && selectedEntry && (
          <MugguDetail entry={selectedEntry} onDelete={handleDeleteMuggu} onClose={() => setSelectedEntry(null)} />
        )}

        {!COMMUNITY_ENABLED && isSubmitModalOpen && (
          <SaveMugguSheet
            image={submitPrefills.imageData}
            dotSpec={submitPrefills.dotSpec}
            onSave={handleSaveMuggu}
            onClose={() => setIsSubmitModalOpen(false)}
          />
        )}

        {COMMUNITY_ENABLED && selectedEntry && (
          <MobileEntryDetail
            entry={selectedEntry}
            hasVoted={!!userVotes[selectedEntry.id]}
            onVote={handleVote}
            onClose={() => setSelectedEntry(null)}
          />
        )}

        {COMMUNITY_ENABLED && isSubmitModalOpen && (
          <MobileSubmitModal
            contests={contests}
            dailyStreak={dailyStreak}
            defaultContestId={submitPrefills.contestId}
            defaultArtistName={profile.name}
            defaultLocation={profile.location}
            prefilledImage={submitPrefills.imageData}
            prefilledDotSpec={submitPrefills.dotSpec}
            isEditedVector={submitPrefills.isEditedVector}
            onSubmit={handleAddEntry}
            onClose={() => setIsSubmitModalOpen(false)}
          />
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
        <AppShell />
      </LanguageProvider>
    </ErrorBoundary>
  );
}
