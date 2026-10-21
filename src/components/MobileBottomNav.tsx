import React from 'react';
import { 
  Layers, 
  Compass, 
  Plus, 
  Bookmark, 
  User, 
  Trophy 
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { ViewTab } from '../types';

interface MobileBottomNavProps {
  onOpenCreateModal: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({ onOpenCreateModal }) => {
  const { currentView, setCurrentView, bookmarks } = useMCQ();

  const handleNavClick = (id: ViewTab) => {
    setCurrentView(id);
  };

  const navItems: { id: ViewTab; label: string; icon: React.ElementType; badge?: number }[] = [
    { id: 'feed', label: 'Feed', icon: Layers },
    { id: 'topics', label: 'Explore', icon: Compass },
    { id: 'leaderboard', label: 'Ranks', icon: Trophy },
    { id: 'bookmarks', label: 'Saved', icon: Bookmark, badge: bookmarks.length },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <nav 
      aria-label="Mobile Navigation"
      className="fixed bottom-0 left-0 right-0 z-40 lg:hidden pointer-events-none pb-[calc(env(safe-area-inset-bottom,0px)+0.25rem)] px-2 sm:px-4"
    >
      {/* Glassmorphic frosted bottom container */}
      <div className="pointer-events-auto rounded-2xl bg-white/90 backdrop-blur-2xl border border-white/80 shadow-[0_12px_36px_rgba(15,23,42,0.15)] px-2 py-1.5 flex items-center justify-around transition-all">
        {navItems.slice(0, 2).map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNavClick(item.id)}
              className={`flex-1 min-h-[44px] flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all relative active:scale-95 ${
                isActive 
                  ? 'text-blue-600 font-semibold bg-blue-50/80 shadow-2xs' 
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-2'}`} />
              <span className="text-[10px] tracking-tight mt-0.5">{item.label}</span>
              {isActive && (
                <span className="absolute bottom-0.5 w-1 h-1 rounded-full bg-blue-600" />
              )}
            </button>
          );
        })}

        {/* Central Floating Glassmorphic Post Button */}
        <div className="px-1.5 flex items-center justify-center">
          <button
            onClick={onOpenCreateModal}
            aria-label="Contribute new MCQ"
            className="w-11 h-11 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 active:from-blue-700 active:to-indigo-700 text-white flex items-center justify-center shadow-lg shadow-blue-500/35 border border-white/40 active:scale-90 transition-transform"
          >
            <Plus className="w-6 h-6 stroke-[2.8]" />
          </button>
        </div>

        {navItems.slice(2).map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNavClick(item.id)}
              className={`flex-1 min-h-[44px] flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-all relative active:scale-95 ${
                isActive 
                  ? 'text-blue-600 font-semibold bg-blue-50/80 shadow-2xs' 
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <div className="relative">
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.5]' : 'stroke-2'}`} />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="absolute -top-1 -right-2 px-1 min-w-[14px] h-[14px] bg-blue-600 text-white text-[9px] font-bold rounded-full flex items-center justify-center ring-2 ring-white">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="text-[10px] tracking-tight mt-0.5">{item.label}</span>
              {isActive && (
                <span className="absolute bottom-0.5 w-1 h-1 rounded-full bg-blue-600" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
};
