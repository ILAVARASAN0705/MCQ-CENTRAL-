import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { EventManagementAppView } from './components/EventManagementAppView';
import { AuthModal } from './components/AuthModal';
import { GoogleSignInGate } from './components/GoogleSignInGate';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AppErrorBoundary } from './components/AppErrorBoundary';

const AppContent: React.FC = () => {
  const { authReady, isAuthenticatedUser } = useApp();

  if (!authReady) {
    return (
      <div className="min-h-screen w-full glass-canvas text-slate-900 dark:text-slate-100 flex items-center justify-center p-4">
        <div className="glass-surface rounded-2xl px-6 py-4 text-center space-y-1">
          <div className="text-sm font-bold">Event Management</div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Checking your Google account...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticatedUser) {
    return <GoogleSignInGate />;
  }

  return (
    <div className="min-h-screen glass-canvas text-slate-900 dark:text-slate-100 flex flex-col w-full max-w-full overflow-x-hidden relative transition-colors duration-200">
      <EventManagementAppView />
      <AuthModal />
    </div>
  );
};

export function App() {
  return (
    <AppErrorBoundary>
      <AppProvider>
        <OfflineIndicator />
        <AppContent />
      </AppProvider>
    </AppErrorBoundary>
  );
}

export default App;
