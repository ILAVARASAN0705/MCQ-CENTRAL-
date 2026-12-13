import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  FolderPlus,
  Info,
  ListPlus,
  Loader2,
  MousePointerClick,
  Pause,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Shuffle,
  SkipForward,
  Square,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import { useMCQ } from '../context/MCQContext';

export type IntervalUnit = 'seconds' | 'minutes' | 'hours';

export interface ClickLinkItem {
  id: string;
  label: string;
  url: string;
  enabled: boolean;
  openCount: number;
  lastOpenedAt?: string;
}

export interface ClickList {
  id: string;
  name: string;
  intervalValue: number;
  intervalUnit: IntervalUnit;
  openFirstImmediately: boolean;
  loopEnabled: boolean;
  maxLoops: number; // 0 = unlimited
  shuffleEnabled: boolean;
  links: ClickLinkItem[];
  createdAt: string;
}

export interface ClickRunLog {
  id: string;
  listId: string;
  linkId: string;
  label: string;
  url: string;
  openedAt: string;
  cycle: number;
  trigger: 'auto' | 'manual';
}

interface ClickStorageState {
  lists: ClickList[];
  activeListId: string;
  logs: ClickRunLog[];
}

export const CLICK_APP_STORAGE_KEY = 'wesphere_click_app_v1';

const PRESET_INTERVALS: { label: string; value: number; unit: IntervalUnit }[] = [
  { label: '5s', value: 5, unit: 'seconds' },
  { label: '15s', value: 15, unit: 'seconds' },
  { label: '30s', value: 30, unit: 'seconds' },
  { label: '1m', value: 1, unit: 'minutes' },
  { label: '5m', value: 5, unit: 'minutes' },
  { label: '15m', value: 15, unit: 'minutes' },
];

export const normalizeAndValidateUrl = (raw: string): string | null => {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Reject unsafe schemes explicitly
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return null;
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      // Allow localhost for developers/businesses
      if (parsed.hostname !== 'localhost') return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
};

const extractDomainLabel = (url: string): string => {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

const toIntervalSeconds = (value: number, unit: IntervalUnit): number => {
  const safeVal = Math.max(1, Math.floor(Number(value) || 1));
  if (unit === 'hours') return safeVal * 3600;
  if (unit === 'minutes') return safeVal * 60;
  return safeVal;
};

const formatCountdown = (totalSeconds: number): string => {
  const s = Math.max(0, Math.floor(totalSeconds));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const formatNowTime = (): string => {
  const d = new Date();
  return d.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
};

const createDefaultState = (): ClickStorageState => {
  const defaultListId = 'click-list-default';
  return {
    activeListId: defaultListId,
    lists: [
      {
        id: defaultListId,
        name: 'Business Links Queue',
        intervalValue: 10,
        intervalUnit: 'seconds',
        openFirstImmediately: true,
        loopEnabled: false,
        maxLoops: 0,
        shuffleEnabled: false,
        links: [],
        createdAt: new Date().toISOString().slice(0, 10),
      },
    ],
    logs: [],
  };
};

export const loadClickStorage = (): ClickStorageState => {
  if (typeof window === 'undefined') return createDefaultState();
  try {
    const raw = localStorage.getItem(CLICK_APP_STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw) as Partial<ClickStorageState>;
    if (!Array.isArray(parsed.lists) || parsed.lists.length === 0) {
      return createDefaultState();
    }
    const activeExists = parsed.lists.some((l) => l.id === parsed.activeListId);
    return {
      lists: parsed.lists,
      activeListId: activeExists && parsed.activeListId ? parsed.activeListId : parsed.lists[0].id,
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
    };
  } catch {
    return createDefaultState();
  }
};

const shuffleIndices = (count: number): number[] => {
  const arr = Array.from({ length: count }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

/**
 * Programmatically clicks a real <a target="_blank" rel="noopener noreferrer">
 * to launch a URL in the default browser without invoking window.open.
 */
const triggerBrowserLinkClick = (safeUrl: string): void => {
  if (typeof document === 'undefined') return;
  const anchor = document.createElement('a');
  anchor.href = safeUrl;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
};

export const ClickAppView: React.FC = () => {
  const { setCurrentView } = useMCQ();

  const [store, setStore] = useState<ClickStorageState>(() => loadClickStorage());

  // Persist changes to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(CLICK_APP_STORAGE_KEY, JSON.stringify(store));
    } catch {
      // ignore quota errors
    }
  }, [store]);

  const activeList = useMemo(
    () => store.lists.find((l) => l.id === store.activeListId) || store.lists[0],
    [store.lists, store.activeListId]
  );

  // Add links UI state
  const [inputMode, setInputMode] = useState<'single' | 'bulk'>('single');
  const [singleUrl, setSingleUrl] = useState('');
  const [singleLabel, setSingleLabel] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [autoArrangeOnPaste, setAutoArrangeOnPaste] = useState(true);
  const [aiOrderMode, setAiOrderMode] = useState<'smart' | 'paste-order' | 'workflow'>('smart');
  const [bulkInsertMode, setBulkInsertMode] = useState<'end' | 'top' | 'replace'>('end');
  const [allowBulkDuplicates, setAllowBulkDuplicates] = useState(false);
  const [isArrangingAI, setIsArrangingAI] = useState(false);
  const [aiArrangedPreview, setAiArrangedPreview] = useState<{ label: string; url: string }[]>([]);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [formNotice, setFormNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  // Edit link inline state
  const [editingLinkId, setEditingLinkId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editUrl, setEditUrl] = useState('');

  // List management UI state
  const [showNewListForm, setShowNewListForm] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [isRenamingList, setIsRenamingList] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteListId, setConfirmDeleteListId] = useState<string | null>(null);

  // Runner state
  const [runnerStatus, setRunnerStatus] = useState<'idle' | 'running' | 'paused' | 'completed'>(
    'idle'
  );
  const [queueOrderIds, setQueueOrderIds] = useState<string[]>([]);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [cycleNumber, setCycleNumber] = useState<number>(1);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const [lastTriggeredLink, setLastTriggeredLink] = useState<ClickLinkItem | null>(null);

  const noticeTimeoutRef = useRef<number | null>(null);

  const showNotice = useCallback((text: string, type: 'success' | 'error' = 'success') => {
    setFormNotice({ type, text });
    if (noticeTimeoutRef.current) {
      window.clearTimeout(noticeTimeoutRef.current);
    }
    noticeTimeoutRef.current = window.setTimeout(() => {
      setFormNotice(null);
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (noticeTimeoutRef.current) window.clearTimeout(noticeTimeoutRef.current);
    };
  }, []);

  const enabledLinks = useMemo(
    () => activeList.links.filter((link) => link.enabled),
    [activeList.links]
  );

  const intervalSeconds = useMemo(
    () => toIntervalSeconds(activeList.intervalValue, activeList.intervalUnit),
    [activeList.intervalValue, activeList.intervalUnit]
  );

  const updateActiveList = useCallback(
    (updater: (list: ClickList) => ClickList) => {
      setStore((prev) => ({
        ...prev,
        lists: prev.lists.map((l) => (l.id === prev.activeListId ? updater(l) : l)),
      }));
    },
    []
  );

  const recordAndOpenLink = useCallback(
    (link: ClickLinkItem, cycle: number, trigger: 'auto' | 'manual') => {
      const safeUrl = normalizeAndValidateUrl(link.url);
      if (!safeUrl) return;

      triggerBrowserLinkClick(safeUrl);
      const nowTime = formatNowTime();
      setLastTriggeredLink(link);

      setStore((prev) => {
        const logEntry: ClickRunLog = {
          id: `clk-log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          listId: prev.activeListId,
          linkId: link.id,
          label: link.label || extractDomainLabel(safeUrl),
          url: safeUrl,
          openedAt: nowTime,
          cycle,
          trigger,
        };
        return {
          ...prev,
          lists: prev.lists.map((l) =>
            l.id === prev.activeListId
              ? {
                  ...l,
                  links: l.links.map((item) =>
                    item.id === link.id
                      ? { ...item, openCount: item.openCount + 1, lastOpenedAt: nowTime }
                      : item
                  ),
                }
              : l
          ),
          logs: [logEntry, ...prev.logs].slice(0, 100),
        };
      });
    },
    []
  );

  // Stop runner if user switches active list
  const handleSwitchList = (listId: string) => {
    setRunnerStatus('idle');
    setQueueOrderIds([]);
    setCurrentStepIndex(0);
    setCycleNumber(1);
    setSecondsLeft(0);
    setLastTriggeredLink(null);
    setEditingLinkId(null);
    setConfirmDeleteListId(null);
    setStore((prev) => ({ ...prev, activeListId: listId }));
  };

  const handleCreateList = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newListName.trim();
    if (!cleaned) return;
    const created: ClickList = {
      id: `click-list-${Date.now()}`,
      name: cleaned,
      intervalValue: 10,
      intervalUnit: 'seconds',
      openFirstImmediately: true,
      loopEnabled: false,
      maxLoops: 0,
      shuffleEnabled: false,
      links: [],
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setRunnerStatus('idle');
    setStore((prev) => ({
      ...prev,
      lists: [...prev.lists, created],
      activeListId: created.id,
    }));
    setNewListName('');
    setShowNewListForm(false);
    showNotice(`Created link list "${cleaned}".`);
  };

  const handleSaveRenameList = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = renameDraft.trim();
    if (!cleaned) return;
    updateActiveList((list) => ({ ...list, name: cleaned }));
    setIsRenamingList(false);
    showNotice('List renamed.');
  };

  const handleDeleteList = (listId: string) => {
    if (store.lists.length <= 1) {
      showNotice('Keep at least one link list.', 'error');
      return;
    }
    setRunnerStatus('idle');
    setStore((prev) => {
      const remaining = prev.lists.filter((l) => l.id !== listId);
      return {
        ...prev,
        lists: remaining,
        activeListId: prev.activeListId === listId ? remaining[0].id : prev.activeListId,
      };
    });
    setConfirmDeleteListId(null);
    showNotice('Link list deleted.');
  };

  // Add single link
  const handleAddSingleLink = (e: React.FormEvent) => {
    e.preventDefault();
    const validUrl = normalizeAndValidateUrl(singleUrl);
    if (!validUrl) {
      showNotice('Enter a valid website URL (for example, https://example.com).', 'error');
      return;
    }

    const duplicate = activeList.links.some(
      (l) => l.url.toLowerCase() === validUrl.toLowerCase()
    );
    if (duplicate) {
      showNotice('This link is already in your queue.', 'error');
      return;
    }

    const newItem: ClickLinkItem = {
      id: `lnk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      label: singleLabel.trim() || extractDomainLabel(validUrl),
      url: validUrl,
      enabled: true,
      openCount: 0,
    };

    updateActiveList((list) => ({
      ...list,
      links: [...list.links, newItem],
    }));

    setSingleUrl('');
    setSingleLabel('');
    showNotice(`Added "${newItem.label}" to queue.`);
  };

  // Call server-side Gemini AI to extract, label, and arrange pasted bulk links
  const runAIArrange = useCallback(
    async (
      rawInput: string,
      orderOverride?: 'smart' | 'paste-order' | 'workflow',
      duplicatesOverride?: boolean
    ) => {
      const text = rawInput.trim();
      if (!text) {
        setAiError('Paste text with one or more links first.');
        return;
      }

      setIsArrangingAI(true);
      setAiError(null);
      setAiSummary(null);

      try {
        const res = await fetch('/api/click/arrange', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            rawText: text,
            orderMode: orderOverride ?? aiOrderMode,
            allowDuplicates: duplicatesOverride ?? allowBulkDuplicates,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || 'Could not arrange links with AI.');
        }

        const items: { label: string; url: string }[] = Array.isArray(data.items)
          ? data.items
          : [];

        if (items.length === 0) {
          setAiArrangedPreview([]);
          setAiError('No valid website links were found in the pasted text.');
          return;
        }

        setAiArrangedPreview(items);
        setAiSummary(data.summary || `Arranged ${items.length} links in order.`);
        setBulkText(items.map((item) => `${item.label} | ${item.url}`).join('\n'));
      } catch (err: any) {
        setAiError(err?.message || 'Failed to arrange links with AI.');
      } finally {
        setIsArrangingAI(false);
      }
    },
    [aiOrderMode, allowBulkDuplicates]
  );

  // Automatically trigger AI arrangement when user pastes into Bulk Paste box
  const handleBulkPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (!autoArrangeOnPaste) return;
    const pasted = e.clipboardData.getData('text');
    if (!pasted || !pasted.trim()) return;

    e.preventDefault();
    const target = e.currentTarget;
    const start = target.selectionStart ?? bulkText.length;
    const end = target.selectionEnd ?? bulkText.length;
    const nextText = `${bulkText.slice(0, start)}${pasted}${bulkText.slice(end)}`;
    setBulkText(nextText);
    void runAIArrange(nextText);
  };

  const handleMovePreviewItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= aiArrangedPreview.length) return;
    const updated = [...aiArrangedPreview];
    const [moved] = updated.splice(index, 1);
    updated.splice(target, 0, moved);
    setAiArrangedPreview(updated);
    setBulkText(updated.map((item) => `${item.label} | ${item.url}`).join('\n'));
  };

  const handleRemovePreviewItem = (index: number) => {
    const updated = aiArrangedPreview.filter((_, i) => i !== index);
    setAiArrangedPreview(updated);
    setBulkText(updated.map((item) => `${item.label} | ${item.url}`).join('\n'));
  };

  // Bulk add multiple links (uses AI-arranged preview when present, or parses lines directly)
  const handleAddBulkLinks = (e: React.FormEvent) => {
    e.preventDefault();

    const candidatePairs: { label: string; url: string }[] = [];
    let skippedInvalid = 0;

    if (aiArrangedPreview.length > 0) {
      aiArrangedPreview.forEach((item) => {
        const validUrl = normalizeAndValidateUrl(item.url);
        if (!validUrl) {
          skippedInvalid += 1;
          return;
        }
        candidatePairs.push({
          label: item.label.trim() || extractDomainLabel(validUrl),
          url: validUrl,
        });
      });
    } else {
      const rawLines = bulkText
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);

      if (rawLines.length === 0) {
        showNotice('Paste one or more URLs first.', 'error');
        return;
      }

      rawLines.forEach((line) => {
        let customLabel = '';
        let rawUrl = line;
        if (line.includes('|')) {
          const parts = line.split('|');
          customLabel = parts[0].trim();
          rawUrl = parts.slice(1).join('|').trim();
        }
        const validUrl = normalizeAndValidateUrl(rawUrl);
        if (!validUrl) {
          skippedInvalid += 1;
          return;
        }
        candidatePairs.push({
          label: customLabel || extractDomainLabel(validUrl),
          url: validUrl,
        });
      });
    }

    const existingSet = new Set(
      bulkInsertMode === 'replace'
        ? []
        : activeList.links.map((l) => l.url.toLowerCase())
    );
    const toAdd: ClickLinkItem[] = [];
    let skippedDuplicate = 0;

    candidatePairs.forEach((pair, idx) => {
      const lower = pair.url.toLowerCase();
      if (!allowBulkDuplicates && existingSet.has(lower)) {
        skippedDuplicate += 1;
        return;
      }
      existingSet.add(lower);
      toAdd.push({
        id: `lnk-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        label: pair.label,
        url: pair.url,
        enabled: true,
        openCount: 0,
      });
    });

    if (toAdd.length === 0) {
      showNotice(
        skippedInvalid > 0
          ? 'No valid URLs found. Click "Arrange with AI" to extract links automatically.'
          : 'All pasted links are already in this list.',
        'error'
      );
      return;
    }

    updateActiveList((list) => ({
      ...list,
      links:
        bulkInsertMode === 'replace'
          ? toAdd
          : bulkInsertMode === 'top'
          ? [...toAdd, ...list.links]
          : [...list.links, ...toAdd],
    }));

    setBulkText('');
    setAiArrangedPreview([]);
    setAiSummary(null);
    setAiError(null);
    const details: string[] = [
      bulkInsertMode === 'replace'
        ? `Replaced queue with ${toAdd.length} ${toAdd.length === 1 ? 'link' : 'links'}`
        : `Added ${toAdd.length} ${toAdd.length === 1 ? 'link' : 'links'}`,
    ];
    if (skippedDuplicate > 0) details.push(`${skippedDuplicate} duplicate skipped`);
    if (skippedInvalid > 0) details.push(`${skippedInvalid} invalid skipped`);
    showNotice(`${details.join(' · ')}.`);
  };

  const handleToggleLink = (linkId: string) => {
    updateActiveList((list) => ({
      ...list,
      links: list.links.map((l) => (l.id === linkId ? { ...l, enabled: !l.enabled } : l)),
    }));
  };

  const handleMoveLink = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= activeList.links.length) return;
    updateActiveList((list) => {
      const copy = [...list.links];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return { ...list, links: copy };
    });
  };

  const handleDeleteLink = (linkId: string) => {
    updateActiveList((list) => ({
      ...list,
      links: list.links.filter((l) => l.id !== linkId),
    }));
  };

  const handleStartEditLink = (link: ClickLinkItem) => {
    setEditingLinkId(link.id);
    setEditLabel(link.label);
    setEditUrl(link.url);
  };

  const handleSaveEditLink = (linkId: string) => {
    const validUrl = normalizeAndValidateUrl(editUrl);
    if (!validUrl) {
      showNotice('Please enter a valid http/https URL.', 'error');
      return;
    }
    updateActiveList((list) => ({
      ...list,
      links: list.links.map((l) =>
        l.id === linkId
          ? {
              ...l,
              label: editLabel.trim() || extractDomainLabel(validUrl),
              url: validUrl,
            }
          : l
      ),
    }));
    setEditingLinkId(null);
    showNotice('Link updated.');
  };

  // Build ordered queue IDs from currently enabled links
  const buildQueueIds = useCallback((): string[] => {
    const activeIds = enabledLinks.map((l) => l.id);
    if (activeList.shuffleEnabled && activeIds.length > 1) {
      return shuffleIndices(activeIds.length).map((i) => activeIds[i]);
    }
    return activeIds;
  }, [enabledLinks, activeList.shuffleEnabled]);

  // Execute the current scheduled link and advance pointer
  const executeStep = useCallback(
    (orderIds: string[], stepIdx: number, currentCycle: number) => {
      const linkId = orderIds[stepIdx];
      const linkObj = activeList.links.find((l) => l.id === linkId && l.enabled);

      if (linkObj) {
        recordAndOpenLink(linkObj, currentCycle, 'auto');
      }

      const nextIdx = stepIdx + 1;
      if (nextIdx < orderIds.length) {
        setCurrentStepIndex(nextIdx);
        setSecondsLeft(intervalSeconds);
        return;
      }

      // Reached end of queue
      const canLoop =
        activeList.loopEnabled &&
        (activeList.maxLoops === 0 || currentCycle < activeList.maxLoops);

      if (canLoop) {
        const nextOrder = buildQueueIds();
        if (nextOrder.length === 0) {
          setRunnerStatus('completed');
          setSecondsLeft(0);
          return;
        }
        setQueueOrderIds(nextOrder);
        setCurrentStepIndex(0);
        setCycleNumber(currentCycle + 1);
        setSecondsLeft(intervalSeconds);
      } else {
        setCurrentStepIndex(orderIds.length);
        setRunnerStatus('completed');
        setSecondsLeft(0);
      }
    },
    [activeList.links, activeList.loopEnabled, activeList.maxLoops, buildQueueIds, intervalSeconds, recordAndOpenLink]
  );

  // Start automatic clicking
  const handleStartRunner = () => {
    const order = buildQueueIds();
    if (order.length === 0) {
      showNotice('Add and enable at least one link before starting.', 'error');
      return;
    }

    setQueueOrderIds(order);
    setCycleNumber(1);
    setRunnerStatus('running');

    if (activeList.openFirstImmediately) {
      // Opens immediately inside the Start button click gesture
      executeStep(order, 0, 1);
    } else {
      setCurrentStepIndex(0);
      setSecondsLeft(intervalSeconds);
    }
  };

  const handlePauseResume = () => {
    if (runnerStatus === 'running') {
      setRunnerStatus('paused');
    } else if (runnerStatus === 'paused') {
      setRunnerStatus('running');
    }
  };

  const handleStopRunner = () => {
    setRunnerStatus('idle');
    setQueueOrderIds([]);
    setCurrentStepIndex(0);
    setCycleNumber(1);
    setSecondsLeft(0);
  };

  const handleSkipNextNow = () => {
    if (runnerStatus !== 'running' && runnerStatus !== 'paused') return;
    if (queueOrderIds.length === 0 || currentStepIndex >= queueOrderIds.length) return;
    executeStep(queueOrderIds, currentStepIndex, cycleNumber);
  };

  // 1-second interval tick when running
  useEffect(() => {
    if (runnerStatus !== 'running') return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [runnerStatus]);

  // Trigger next link when countdown reaches 0 while running
  useEffect(() => {
    if (runnerStatus !== 'running') return;
    if (secondsLeft !== 0) return;
    if (queueOrderIds.length === 0 || currentStepIndex >= queueOrderIds.length) return;
    executeStep(queueOrderIds, currentStepIndex, cycleNumber);
  }, [runnerStatus, secondsLeft, queueOrderIds, currentStepIndex, cycleNumber, executeStep]);

  const nextScheduledLink = useMemo(() => {
    if (runnerStatus === 'idle' || runnerStatus === 'completed') return null;
    const nextId = queueOrderIds[currentStepIndex];
    return activeList.links.find((l) => l.id === nextId) || null;
  }, [runnerStatus, queueOrderIds, currentStepIndex, activeList.links]);

  const activeLogs = useMemo(
    () => store.logs.filter((log) => log.listId === activeList.id),
    [store.logs, activeList.id]
  );

  const handleExportLinksTxt = () => {
    if (activeList.links.length === 0) {
      showNotice('No links to export.', 'error');
      return;
    }
    const content = activeList.links.map((l) => `${l.label} | ${l.url}`).join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `${activeList.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-links.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(blobUrl);
    showNotice('Links exported as .txt file.');
  };

  const handleClearLogs = () => {
    setStore((prev) => ({
      ...prev,
      logs: prev.logs.filter((log) => log.listId !== activeList.id),
    }));
  };

  const handleResetCounts = () => {
    updateActiveList((list) => ({
      ...list,
      links: list.links.map((l) => ({ ...l, openCount: 0, lastOpenedAt: undefined })),
    }));
    showNotice('Click counters reset.');
  };

  const progressPercent =
    queueOrderIds.length > 0
      ? Math.min(100, Math.round((currentStepIndex / queueOrderIds.length) * 100))
      : 0;

  return (
    <div className="min-h-screen w-full flex flex-col bg-transparent text-slate-900 dark:text-slate-100">
      {/* Top Bar */}
      <header className="sticky top-0 z-40 w-full glass-header">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-15 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => {
                handleStopRunner();
                setCurrentView('home');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg glass-inset hover:bg-white/80 dark:hover:bg-white/12 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>WeSphere Home</span>
            </button>

            <div className="h-5 w-px bg-slate-300/60 dark:bg-white/15 shrink-0" />

            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                <MousePointerClick className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 leading-tight truncate">
                  Click
                </h1>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Auto-Link Scheduler · Business Pro
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {runnerStatus === 'running' || runnerStatus === 'paused' ? (
              <button
                type="button"
                onClick={handleStopRunner}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                <span>Stop Auto-Click</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartRunner}
                disabled={enabledLinks.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Start Auto-Click</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6 pb-24">
        {/* Saved Link Lists Switcher Row */}
        <section className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {store.lists.map((list) => {
              const isActive = list.id === activeList.id;
              return (
                <button
                  key={list.id}
                  type="button"
                  onClick={() => handleSwitchList(list.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'glass-inset text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>{list.name}</span>
                  <span className="ml-1.5 font-mono tabular-nums opacity-75">
                    {list.links.length}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setShowNewListForm((v) => !v)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-dashed border-slate-300 hover:border-blue-400 text-xs font-semibold text-slate-600 hover:text-blue-700 transition-colors cursor-pointer whitespace-nowrap"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>New List</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {isRenamingList ? (
              <form onSubmit={handleSaveRenameList} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={renameDraft}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  className="px-2.5 py-1 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-blue-500 w-40"
                  autoFocus
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setIsRenamingList(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </form>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setRenameDraft(activeList.name);
                    setIsRenamingList(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Rename</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportLinksTxt}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export</span>
                </button>
                {store.lists.length > 1 &&
                  (confirmDeleteListId === activeList.id ? (
                    <div className="inline-flex items-center gap-1.5 text-xs">
                      <button
                        type="button"
                        onClick={() => handleDeleteList(activeList.id)}
                        className="px-2.5 py-1 rounded-lg bg-red-600 text-white font-semibold cursor-pointer"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteListId(null)}
                        className="px-2 py-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteListId(activeList.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete List</span>
                    </button>
                  ))}
              </>
            )}
          </div>
        </section>

        {/* New List Collapsible Form */}
        {showNewListForm && (
          <form
            onSubmit={handleCreateList}
            className="glass-surface rounded-3xl p-4 flex flex-wrap items-center gap-3"
          >
            <input
              type="text"
              value={newListName}
              onChange={(e) => setNewListName(e.target.value)}
              placeholder="List name (e.g., Daily Ad Dashboards, Supplier Portals)..."
              className="flex-1 min-w-[220px] px-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
              autoFocus
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowNewListForm(false)}
                className="px-3 py-2 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!newListName.trim()}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-40 cursor-pointer"
              >
                Create List
              </button>
            </div>
          </form>
        )}

        {/* Active Runner & Countdown Console */}
        <section className="glass-surface rounded-3xl p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="font-semibold text-slate-900">
                  {runnerStatus === 'running'
                    ? 'Auto-Click Running'
                    : runnerStatus === 'paused'
                    ? 'Paused'
                    : runnerStatus === 'completed'
                    ? 'Queue Completed'
                    : 'Ready to Run'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {enabledLinks.length} active {enabledLinks.length === 1 ? 'link' : 'links'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Every {activeList.intervalValue} {activeList.intervalUnit}
                </span>
                {activeList.loopEnabled && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Cycle {cycleNumber}
                      {activeList.maxLoops > 0 ? ` / ${activeList.maxLoops}` : ''}
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-baseline gap-3">
                <span className="text-3xl font-bold font-mono tabular-nums tracking-tight text-slate-900">
                  {runnerStatus === 'running' || runnerStatus === 'paused'
                    ? formatCountdown(secondsLeft)
                    : formatCountdown(intervalSeconds)}
                </span>
                <span className="text-xs text-slate-500">
                  {runnerStatus === 'running' && nextScheduledLink
                    ? `Next link: ${nextScheduledLink.label}`
                    : runnerStatus === 'paused' && nextScheduledLink
                    ? `Paused before: ${nextScheduledLink.label}`
                    : runnerStatus === 'completed'
                    ? 'All enabled links have been opened in your browser.'
                    : 'Set your interval below and click Start to automatically open each link.'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {runnerStatus === 'idle' || runnerStatus === 'completed' ? (
                <button
                  type="button"
                  onClick={handleStartRunner}
                  disabled={enabledLinks.length === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{runnerStatus === 'completed' ? 'Run Again' : 'Start Auto-Click'}</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handlePauseResume}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-black text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {runnerStatus === 'running' ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>Resume</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleSkipNextNow}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-50 text-slate-800 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    <span>Open Next Now</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleStopRunner}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                    <span>Stop</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Progress Bar */}
          {(runnerStatus === 'running' ||
            runnerStatus === 'paused' ||
            runnerStatus === 'completed') &&
            queueOrderIds.length > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500">
                  <span>
                    Opened {Math.min(currentStepIndex, queueOrderIds.length)} of{' '}
                    {queueOrderIds.length} links
                  </span>
                  <span>{progressPercent}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-blue-600 transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            )}

          {/* Direct fallback anchor for last opened or next link + Popup permission tip */}
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex items-start sm:items-center gap-2">
              <Info className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5 sm:mt-0" />
              <span>
                Links open in new tabs in your default browser. If your browser blocks background
                tabs, allow pop-ups for this site in the address bar.
              </span>
            </div>

            {lastTriggeredLink && (
              <a
                href={lastTriggeredLink.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-700 font-semibold whitespace-nowrap shrink-0"
              >
                <span>Open last: {lastTriggeredLink.label}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </section>

        {/* Main 2-Column Workspace: Left = Links & Add Form, Right = Schedule Settings & History */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 cols: Add Links + Link Queue */}
          <div className="lg:col-span-7 space-y-5">
            {/* Add Links Panel */}
            <section className="glass-surface rounded-3xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Add Links</h2>
                  <p className="text-xs text-slate-500">
                    Add one URL at a time or paste multiple links at once.
                  </p>
                </div>

                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100">
                  <button
                    type="button"
                    onClick={() => setInputMode('single')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      inputMode === 'single'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Single Link
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode('bulk')}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      inputMode === 'bulk'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Bulk Paste
                  </button>
                </div>
              </div>

              {inputMode === 'single' ? (
                <form onSubmit={handleAddSingleLink} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <div className="sm:col-span-7">
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Website URL
                      </label>
                      <input
                        type="text"
                        value={singleUrl}
                        onChange={(e) => setSingleUrl(e.target.value)}
                        placeholder="https://example.com/dashboard"
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Label (optional)
                      </label>
                      <input
                        type="text"
                        value={singleLabel}
                        onChange={(e) => setSingleLabel(e.target.value)}
                        placeholder="e.g., Sales Sheet"
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-black text-white text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Link</span>
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleAddBulkLinks} className="space-y-3.5">
                  {/* AI Arrange Controls Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoArrangeOnPaste}
                        onChange={(e) => setAutoArrangeOnPaste(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <span>Auto-arrange with AI on paste</span>
                    </label>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={aiOrderMode}
                        onChange={(e) => {
                          const nextMode = e.target.value as 'smart' | 'paste-order' | 'workflow';
                          setAiOrderMode(nextMode);
                          if (bulkText.trim()) {
                            void runAIArrange(bulkText, nextMode);
                          }
                        }}
                        aria-label="AI arrangement order"
                        className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-700 focus:bg-white focus:outline-none focus:border-blue-500"
                      >
                        <option value="smart">Order: Smart (Numbers / Paste)</option>
                        <option value="paste-order">Order: Exact Paste Order</option>
                        <option value="workflow">Order: Group by Workflow</option>
                      </select>

                      <select
                        value={bulkInsertMode}
                        onChange={(e) =>
                          setBulkInsertMode(e.target.value as 'end' | 'top' | 'replace')
                        }
                        aria-label="Queue insert position"
                        className="px-2.5 py-1 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-700 focus:bg-white focus:outline-none focus:border-blue-500"
                      >
                        <option value="end">Insert: End of Queue</option>
                        <option value="top">Insert: Top of Queue</option>
                        <option value="replace">Insert: Replace Queue</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <label className="block text-xs font-medium text-slate-700">
                        Paste any links, numbered lists, messages, or sheets
                      </label>
                      {bulkText.trim() && (
                        <button
                          type="button"
                          onClick={() => {
                            setBulkText('');
                            setAiArrangedPreview([]);
                            setAiSummary(null);
                            setAiError(null);
                          }}
                          className="text-[11px] font-medium text-slate-400 hover:text-slate-700 cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={5}
                      value={bulkText}
                      onPaste={handleBulkPaste}
                      onChange={(e) => {
                        setBulkText(e.target.value);
                        if (aiArrangedPreview.length > 0) {
                          setAiArrangedPreview([]);
                          setAiSummary(null);
                        }
                      }}
                      placeholder={
                        'Paste anything here (e.g., "2. Check CRM https://crm.example.com, 1. Open Analytics analytics.google.com") — AI will extract, label, and arrange them in proper order.'
                      }
                      className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  {/* Loading & Error Feedback */}
                  {isArrangingAI && (
                    <div className="flex items-center gap-2 text-xs text-blue-700 font-medium">
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      <span>AI is extracting and arranging your links in order...</span>
                    </div>
                  )}

                  {aiError && (
                    <p className="text-xs font-medium text-red-600">{aiError}</p>
                  )}

                  {/* Live Numbered AI-Arranged Preview */}
                  {!isArrangingAI && aiArrangedPreview.length > 0 && (
                    <div className="rounded-lg border border-blue-200 bg-blue-50/40 overflow-hidden">
                      <div className="px-3.5 py-2 border-b border-blue-200/80 flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-blue-900">
                          AI Arranged Preview ({aiArrangedPreview.length})
                        </span>
                        {aiSummary && (
                          <span className="text-[11px] text-blue-700 truncate">{aiSummary}</span>
                        )}
                      </div>
                      <div className="divide-y divide-blue-100 max-h-52 overflow-y-auto bg-white">
                        {aiArrangedPreview.map((item, idx) => (
                          <div
                            key={`${item.url}-${idx}`}
                            className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <span className="font-mono tabular-nums text-[11px] font-semibold text-blue-700 shrink-0">
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 truncate">
                                  {item.label}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {item.url}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleMovePreviewItem(idx, -1)}
                                disabled={idx === 0}
                                title="Move up"
                                className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMovePreviewItem(idx, 1)}
                                disabled={idx === aiArrangedPreview.length - 1}
                                title="Move down"
                                className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRemovePreviewItem(idx)}
                                title="Remove from preview"
                                className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Bottom Action Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={allowBulkDuplicates}
                        onChange={(e) => setAllowBulkDuplicates(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <span>Allow duplicate links</span>
                    </label>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void runAIArrange(bulkText)}
                        disabled={isArrangingAI || !bulkText.trim()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {isArrangingAI ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Wand2 className="w-3.5 h-3.5" />
                        )}
                        <span>Arrange with AI</span>
                      </button>

                      <button
                        type="submit"
                        disabled={isArrangingAI || !bulkText.trim()}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-black text-white text-xs font-semibold disabled:opacity-40 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <ListPlus className="w-3.5 h-3.5" />
                        <span>
                          {aiArrangedPreview.length > 0
                            ? `Add ${aiArrangedPreview.length} Links to Queue`
                            : 'Add All Links'}
                        </span>
                      </button>
                    </div>
                  </div>
                </form>
              )}

              {formNotice && (
                <p
                  className={`text-xs font-medium ${
                    formNotice.type === 'error' ? 'text-red-600' : 'text-emerald-700'
                  }`}
                >
                  {formNotice.text}
                </p>
              )}
            </section>

            {/* Links Queue Table / List */}
            <section className="glass-surface rounded-3xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Link Queue ({activeList.links.length})
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    {enabledLinks.length} enabled · Opens top to bottom unless Shuffle is on
                  </p>
                </div>

                {activeList.links.some((l) => l.openCount > 0) && (
                  <button
                    type="button"
                    onClick={handleResetCounts}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset Counts</span>
                  </button>
                )}
              </div>

              {activeList.links.length === 0 ? (
                <div className="p-10 text-center space-y-2">
                  <p className="text-sm font-semibold text-slate-900">No links in this list yet</p>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Add your first URL above or switch to Bulk Paste to drop in multiple links at
                    once.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {activeList.links.map((link, index) => {
                    const isNext = nextScheduledLink?.id === link.id;
                    const isEditing = editingLinkId === link.id;
                    return (
                      <div
                        key={link.id}
                        className={`px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                          isNext
                            ? 'bg-blue-50/70'
                            : link.enabled
                            ? 'hover:bg-slate-50/80'
                            : 'opacity-55 bg-slate-50/50'
                        }`}
                      >
                        {isEditing ? (
                          <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                            <input
                              type="text"
                              value={editLabel}
                              onChange={(e) => setEditLabel(e.target.value)}
                              placeholder="Label"
                              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-blue-500 sm:w-36"
                            />
                            <input
                              type="text"
                              value={editUrl}
                              onChange={(e) => setEditUrl(e.target.value)}
                              placeholder="https://..."
                              className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:border-blue-500"
                            />
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleSaveEditLink(link.id)}
                                className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingLinkId(null)}
                                className="px-2 py-1.5 text-xs text-slate-500 hover:text-slate-800 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-start gap-3 min-w-0 flex-1">
                              <button
                                type="button"
                                onClick={() => handleToggleLink(link.id)}
                                aria-label={link.enabled ? 'Disable link' : 'Enable link'}
                                className={`mt-0.5 w-4.5 h-4.5 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                  link.enabled
                                    ? 'bg-blue-600 border-blue-600 text-white'
                                    : 'bg-white border-slate-300'
                                }`}
                              >
                                {link.enabled && <Check className="w-3 h-3 stroke-[3]" />}
                              </button>

                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2 text-xs">
                                  <span className="font-mono tabular-nums text-slate-400">
                                    {String(index + 1).padStart(2, '0')}
                                  </span>
                                  <span className="font-semibold text-slate-900 truncate">
                                    {link.label}
                                  </span>
                                  {isNext && (
                                    <span className="text-[11px] font-semibold text-blue-700 shrink-0">
                                      · Next up
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                  {link.url}
                                </div>
                                {link.openCount > 0 && (
                                  <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-0.5">
                                    Opened {link.openCount}x
                                    {link.lastOpenedAt ? ` · Last at ${link.lastOpenedAt}` : ''}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
                              <button
                                type="button"
                                onClick={() => handleMoveLink(index, -1)}
                                disabled={index === 0}
                                title="Move up"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleMoveLink(index, 1)}
                                disabled={index === activeList.links.length - 1}
                                title="Move down"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                              <a
                                href={link.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => {
                                  const nowTime = formatNowTime();
                                  setStore((prev) => ({
                                    ...prev,
                                    lists: prev.lists.map((l) =>
                                      l.id === prev.activeListId
                                        ? {
                                            ...l,
                                            links: l.links.map((item) =>
                                              item.id === link.id
                                                ? {
                                                    ...item,
                                                    openCount: item.openCount + 1,
                                                    lastOpenedAt: nowTime,
                                                  }
                                                : item
                                            ),
                                          }
                                        : l
                                    ),
                                    logs: [
                                      {
                                        id: `clk-log-${Date.now()}`,
                                        listId: prev.activeListId,
                                        linkId: link.id,
                                        label: link.label,
                                        url: link.url,
                                        openedAt: nowTime,
                                        cycle: cycleNumber,
                                        trigger: 'manual' as const,
                                      },
                                      ...prev.logs,
                                    ].slice(0, 100),
                                  }));
                                }}
                                title="Open in browser now"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 hover:bg-blue-50 transition-colors whitespace-nowrap"
                              >
                                <span>Open</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                              <button
                                type="button"
                                onClick={() => handleStartEditLink(link)}
                                title="Edit link"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteLink(link.id)}
                                title="Delete link"
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Right 5 cols: Time Interval Settings + Recent Click Log */}
          <div className="lg:col-span-5 space-y-5">
            {/* Schedule & Interval Controls */}
            <section className="glass-surface rounded-3xl p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-600" />
                <h2 className="text-sm font-bold text-slate-900">Time Interval &amp; Options</h2>
              </div>

              {/* Interval Value + Unit */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-700">
                  Open next link every
                </label>
                <div className="grid grid-cols-12 gap-2">
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={activeList.intervalValue}
                    onChange={(e) => {
                      const val = Math.max(1, parseInt(e.target.value, 10) || 1);
                      updateActiveList((list) => ({ ...list, intervalValue: val }));
                    }}
                    className="col-span-5 px-3 py-2 text-sm font-mono tabular-nums font-semibold rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                  />
                  <select
                    value={activeList.intervalUnit}
                    onChange={(e) =>
                      updateActiveList((list) => ({
                        ...list,
                        intervalUnit: e.target.value as IntervalUnit,
                      }))
                    }
                    className="col-span-7 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                  >
                    <option value="seconds">Seconds</option>
                    <option value="minutes">Minutes</option>
                    <option value="hours">Hours</option>
                  </select>
                </div>

                {/* Quick Interval Presets */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {PRESET_INTERVALS.map((preset) => {
                    const isSelected =
                      activeList.intervalValue === preset.value &&
                      activeList.intervalUnit === preset.unit;
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          updateActiveList((list) => ({
                            ...list,
                            intervalValue: preset.value,
                            intervalUnit: preset.unit,
                          }))
                        }
                        className={`px-2.5 py-1 rounded-md text-xs font-mono tabular-nums font-semibold transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Behavior Checkboxes */}
              <div className="pt-3 border-t border-slate-100 space-y-3">
                <label className="flex items-start justify-between gap-3 cursor-pointer">
                  <div>
                    <span className="block text-xs font-semibold text-slate-800">
                      Open first link immediately
                    </span>
                    <span className="block text-[11px] text-slate-500">
                      Opens link #1 right when you press Start, then waits for link #2.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={activeList.openFirstImmediately}
                    onChange={(e) =>
                      updateActiveList((list) => ({
                        ...list,
                        openFirstImmediately: e.target.checked,
                      }))
                    }
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                </label>

                <label className="flex items-start justify-between gap-3 cursor-pointer">
                  <div className="flex items-start gap-2">
                    <Repeat className="w-3.5 h-3.5 text-slate-500 mt-0.5 shrink-0" />
                    <div>
                      <span className="block text-xs font-semibold text-slate-800">
                        Repeat queue in loop
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        Restart from the first link automatically after finishing all links.
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={activeList.loopEnabled}
                    onChange={(e) =>
                      updateActiveList((list) => ({
                        ...list,
                        loopEnabled: e.target.checked,
                      }))
                    }
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                </label>

                {activeList.loopEnabled && (
                  <div className="pl-5 flex items-center justify-between gap-3">
                    <span className="text-xs text-slate-600">
                      Max cycles (0 = unlimited)
                    </span>
                    <input
                      type="number"
                      min={0}
                      max={999}
                      value={activeList.maxLoops}
                      onChange={(e) =>
                        updateActiveList((list) => ({
                          ...list,
                          maxLoops: Math.max(0, parseInt(e.target.value, 10) || 0),
                        }))
                      }
                      className="w-20 px-2.5 py-1 text-xs font-mono tabular-nums rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                )}

                <label className="flex items-start justify-between gap-3 cursor-pointer">
                  <div className="flex items-start gap-2">
                    <Shuffle className="w-3.5 h-3.5 text-slate-500 mt-0.5 shrink-0" />
                    <div>
                      <span className="block text-xs font-semibold text-slate-800">
                        Shuffle link order
                      </span>
                      <span className="block text-[11px] text-slate-500">
                        Randomize the queue order each time a cycle begins.
                      </span>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={activeList.shuffleEnabled}
                    onChange={(e) =>
                      updateActiveList((list) => ({
                        ...list,
                        shuffleEnabled: e.target.checked,
                      }))
                    }
                    className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                </label>
              </div>
            </section>

            {/* Recent Click Log */}
            <section className="glass-surface rounded-3xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Recent Clicks ({activeLogs.length})
                </h2>
                {activeLogs.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearLogs}
                    className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              {activeLogs.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  Opened links and timestamps will appear here once you run the scheduler.
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                  {activeLogs.slice(0, 25).map((log) => (
                    <div
                      key={log.id}
                      className="px-5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0 flex-1">
                        <a
                          href={log.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-slate-900 hover:text-blue-600 truncate block"
                        >
                          {log.label}
                        </a>
                        <span className="text-[11px] text-slate-400">
                          {log.trigger === 'auto' ? `Auto · Cycle ${log.cycle}` : 'Manual click'}
                        </span>
                      </div>
                      <span className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
                        {log.openedAt}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
};
