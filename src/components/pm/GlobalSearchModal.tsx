import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Clock,
  Flag,
  FolderKanban,
  KanbanSquare,
  ListChecks,
  Search,
  Users,
  X,
} from 'lucide-react';
import { usePM } from '../../context/PMContext';
import { PMNavSection } from '../../types/pm';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface SearchResult {
  id: string;
  section: PMNavSection;
  sectionLabel: string;
  title: string;
  meta: string;
  projectId?: string;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({ isOpen, onClose }) => {
  const {
    projects,
    tasks,
    milestones,
    checklists,
    teamMembers,
    setActiveNav,
    setSelectedProjectFilter,
  } = usePM();

  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      return;
    }
    window.setTimeout(() => inputRef.current?.focus(), 40);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const results = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const list: SearchResult[] = [];

    projects.forEach((p) => {
      if (
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.clientOrOwner.toLowerCase().includes(q)
      ) {
        list.push({
          id: p.id,
          section: 'projects',
          sectionLabel: 'Project',
          title: `${p.code} · ${p.name}`,
          meta: `${p.status} · ${p.priority} priority`,
        });
      }
    });

    tasks.forEach((t) => {
      if (
        t.title.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      ) {
        list.push({
          id: t.id,
          section: 'board',
          sectionLabel: 'Task',
          title: `${t.id} · ${t.title}`,
          meta: `${t.status} · ${t.priority}`,
          projectId: t.projectId,
        });
      }
    });

    milestones.forEach((m) => {
      if (m.title.toLowerCase().includes(q) || m.description.toLowerCase().includes(q)) {
        list.push({
          id: m.id,
          section: 'milestones',
          sectionLabel: 'Milestone',
          title: m.title,
          meta: `${m.status} · Due ${m.dueDate || 'TBD'}`,
        });
      }
    });

    checklists.forEach((c) => {
      if (c.title.toLowerCase().includes(q) || c.category.toLowerCase().includes(q)) {
        list.push({
          id: c.id,
          section: 'checklists',
          sectionLabel: 'Checklist',
          title: c.title,
          meta: `${c.category} · ${c.steps.filter((s) => s.done).length}/${c.steps.length} done`,
        });
      }
    });

    teamMembers.forEach((m) => {
      if (
        m.fullName.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        m.department.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q)
      ) {
        list.push({
          id: m.id,
          section: 'team',
          sectionLabel: 'Team',
          title: m.fullName,
          meta: `${m.role} · ${m.department || m.status}`,
        });
      }
    });

    return list.slice(0, 14);
  }, [query, projects, tasks, milestones, checklists, teamMembers]);

  if (!isOpen) return null;

  const quickNavs: { label: string; nav: PMNavSection; icon: React.ElementType }[] = [
    { label: 'Projects', nav: 'projects', icon: FolderKanban },
    { label: 'Task Board', nav: 'board', icon: KanbanSquare },
    { label: 'Milestones', nav: 'milestones', icon: Flag },
    { label: 'Checklists', nav: 'checklists', icon: ListChecks },
    { label: 'Time & Budget', nav: 'time-logs', icon: Clock },
    { label: 'Team Members', nav: 'team', icon: Users },
  ];

  const handleJump = (section: PMNavSection, projectId?: string) => {
    if (projectId) {
      setSelectedProjectFilter(projectId);
    }
    setActiveNav(section);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/50 backdrop-blur-[2px] pt-[12vh] px-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects, tasks, milestones, checklists, team..."
            className="flex-1 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-3">
          {!query.trim() ? (
            <div>
              <p className="px-2 pb-2 text-xs font-semibold text-slate-400 dark:text-slate-500">
                Jump to workspace section
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {quickNavs.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.nav}
                      type="button"
                      onClick={() => handleJump(item.nav)}
                      className="flex items-center gap-2 px-3 py-2.5 rounded-lg text-left text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <Icon className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : results.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
              No matches found for "{query}".
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {results.map((r) => (
                <button
                  key={`${r.section}-${r.id}`}
                  type="button"
                  onClick={() => handleJump(r.section, r.projectId)}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/70 rounded-lg transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {r.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                      <span className="font-medium text-blue-600 dark:text-blue-400">
                        {r.sectionLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{r.meta}</span>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
