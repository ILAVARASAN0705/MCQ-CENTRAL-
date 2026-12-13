import React, { useRef, useState } from 'react';
import { Download, Save, Trash2, Upload } from 'lucide-react';
import { usePM } from '../../context/PMContext';
import { CurrencyCode, DateFormatOption } from '../../types/pm';
import { CURRENCY_CONFIG, downloadJSONFile, getTodayISO } from '../../utils/format';
import {
  ConfirmDialog,
  PageHeader,
  dangerBtnClassName,
  inputClassName,
  labelClassName,
  primaryBtnClassName,
  secondaryBtnClassName,
} from './ui';

export const SettingsPage: React.FC = () => {
  const {
    settings,
    updateSettings,
    exportSnapshot,
    importSnapshot,
    clearAllData,
    addToast,
  } = usePM();

  const [appName, setAppName] = useState(settings.appName);
  const [organizationName, setOrganizationName] = useState(settings.organizationName);
  const [currency, setCurrency] = useState<CurrencyCode>(settings.currency);
  const [dateFormat, setDateFormat] = useState<DateFormatOption>(settings.dateFormat);
  const [confirmClear, setConfirmClear] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      appName: appName.trim() || 'Project Hub',
      organizationName: organizationName.trim() || 'My Workspace',
      currency,
      dateFormat,
    });
    addToast('Workspace settings saved.');
  };

  const handleExportBackup = () => {
    const snapshot = exportSnapshot();
    downloadJSONFile(`project-hub-backup-${getTodayISO()}.json`, snapshot);
    addToast('Backup JSON downloaded.');
  };

  const handleImportBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = importSnapshot(parsed);
      if (!res.ok) {
        addToast(res.error || 'Failed to restore backup.', 'error');
      }
    } catch {
      addToast('Could not read backup JSON file.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="Workspace Settings"
        subtitle="Configure workspace identity, display preferences, and local backups."
      />

      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4"
      >
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          General Preferences
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClassName}>Tool Name</label>
            <input
              type="text"
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              placeholder="Project Hub"
              className={inputClassName}
            />
          </div>
          <div>
            <label className={labelClassName}>Organization / Team Name</label>
            <input
              type="text"
              value={organizationName}
              onChange={(e) => setOrganizationName(e.target.value)}
              placeholder="My Workspace"
              className={inputClassName}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClassName}>Currency</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className={inputClassName}
            >
              {(Object.keys(CURRENCY_CONFIG) as CurrencyCode[]).map((code) => (
                <option key={code} value={code}>
                  {CURRENCY_CONFIG[code].label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClassName}>Date Format</label>
            <select
              value={dateFormat}
              onChange={(e) => setDateFormat(e.target.value as DateFormatOption)}
              className={inputClassName}
            >
              <option value="DD/MM/YYYY">DD/MM/YYYY</option>
              <option value="MM/DD/YYYY">MM/DD/YYYY</option>
              <option value="YYYY-MM-DD">YYYY-MM-DD</option>
            </select>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button type="submit" className={primaryBtnClassName}>
            <Save className="w-4 h-4" />
            <span>Save Preferences</span>
          </button>
        </div>
      </form>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
          Backup &amp; Data Reset
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Export all projects, tasks, milestones, checklists, team members, and time logs to JSON,
          or restore from an earlier backup.
        </p>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={handleImportBackup}
        />

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportBackup}
            className={secondaryBtnClassName}
          >
            <Download className="w-4 h-4" />
            <span>Export JSON Backup</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={secondaryBtnClassName}
          >
            <Upload className="w-4 h-4" />
            <span>Restore Backup</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className={dangerBtnClassName}
          >
            <Trash2 className="w-4 h-4" />
            <span>Clear All Data</span>
          </button>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={clearAllData}
        title="Clear All Workspace Data"
        message="This will permanently erase all projects, tasks, milestones, checklists, team members, and time logs stored in this browser."
        confirmLabel="Erase Everything"
      />
    </div>
  );
};
