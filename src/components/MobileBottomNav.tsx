import React from 'react';
import {
  Layers,
  LayoutGrid,
  Settings,
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';
import { ViewTab } from '../types';
import { FloatingPillNav } from './FloatingPillNav';

interface MobileBottomNavProps {
  onOpenCreateModal: () => void;
}

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
};

export const MobileBottomNav: React.FC<MobileBottomNavProps> = () => {
  const { currentView, setCurrentView, bookmarks, currentUser, openSettingsWithTab } =
    useMCQ();

  const handleNavClick = (id: ViewTab) => {
    setCurrentView(id);
  };

  const activeNavId =
    currentView === 'home'
      ? 'home'
      : currentView === 'bookmarks'
      ? 'bookmarks'
      : currentView === 'profile'
      ? 'profile'
      : 'feed';

  return (
    <FloatingPillNav
      ariaLabel="Mobile Navigation"
      className="lg:hidden"
      activeId={activeNavId}
      items={[
        {
          id: 'home',
          label: 'Home',
          icon: <LayoutGrid className="w-[20px] h-[20px] stroke-[1.9]" />,
          onClick: () => handleNavClick('home'),
        },
        {
          id: 'feed',
          label: 'Arena',
          icon: <Layers className="w-[20px] h-[20px] stroke-[1.9]" />,
          badge: bookmarks.length > 0 ? bookmarks.length : undefined,
          onClick: () => handleNavClick('feed'),
        },
        {
          id: 'settings',
          label: 'Settings',
          icon: <Settings className="w-[20px] h-[20px] stroke-[1.9]" />,
          onClick: () => openSettingsWithTab('store'),
        },
        {
          id: 'profile',
          label: 'Profile',
          avatarInitials: getInitials(currentUser.name),
          onClick: () => handleNavClick('profile'),
        },
      ]}
    />
  );
};

