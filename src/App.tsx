import React from 'react';
import { AppProvider } from './context/AppContext';
import { EventManagementAppView } from './components/EventManagementAppView';
import { AuthModal } from './components/AuthModal';
import { OfflineIndicator } from './components/OfflineIndicator';
import { AppErrorBoundary } from './components/AppErrorBoundary';

export function App() {
  return (
    <AppErrorBoundary>
      <AppProvider>
        <OfflineIndicator />
        <div className="min-h-screen glass-canvas text-slate-900 dark:text-slate-100 flex flex-col w-full max-w-full overflow-x-hidden relative transition-colors duration-200">
          <EventManagementAppView />
          <AuthModal />
        </div>
      </AppProvider>
    </AppErrorBoundary>
  );
}

export default App;
