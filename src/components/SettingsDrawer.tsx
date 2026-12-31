import React, {useEffect, useRef, useState} from 'react';
import {BookOpen, Download, Monitor, Moon, Sun, Trash2, Upload, X} from 'lucide-react';
import {AiProviderId, AiProviderPreference, AppData, ThemeMode} from '../types';
import {AiHealthResponse, fetchAiHealth} from '../utils/ai';
import {PWAInstallButton} from './PWAInstallButton';

interface SettingsDrawerProps {
  open: boolean;
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  aiProvider: AiProviderPreference;
  onChangeAiProvider: (provider: AiProviderPreference) => void;
  data: AppData;
  onImportData: (incoming: AppData, photoBlobs?: Record<string, string>) => void;
  onOpenGuide: () => void;
  onClearAll: () => void;
  photoUrls: Record<string, string>;
  onClose: () => void;
}

const PROVIDER_OPTIONS: {id: AiProviderPreference; label: string}[] = [
  {id: 'auto', label: 'Auto'},
  {id: 'gemini', label: 'Gemini'},
  {id: 'openai', label: 'ChatGPT'},
  {id: 'grok', label: 'Grok'},
];

const PROVIDER_LABELS: Record<AiProviderId, string> = {
  gemini: 'Gemini',
  openai: 'OpenAI ChatGPT',
  grok: 'xAI Grok',
};

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  open,
  themeMode,
  onChangeTheme,
  aiProvider,
  onChangeAiProvider,
  data,
  onImportData,
  onOpenGuide,
  onClearAll,
  photoUrls,
  onClose,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [confirmClear, setConfirmClear] = useState(false);
  const [aiHealth, setAiHealth] = useState<AiHealthResponse | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setHealthLoading(true);
    fetchAiHealth()
      .then((res) => {
        if (active) setAiHealth(res);
      })
      .finally(() => {
        if (active) setHealthLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  if (!open) return null;

  const handleExport = () => {
    const payload = {
      ...data,
      exportedAt: new Date().toISOString(),
      photoData: photoUrls,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `daymark-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Backup downloaded.');
    setTimeout(() => setStatusMsg(''), 3000);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.goals)) {
        setStatusMsg('Invalid backup file.');
        return;
      }
      const nextData: AppData = {
        version: 1,
        goals: parsed.goals,
        journals: Array.isArray(parsed.journals) ? parsed.journals : [],
        photos: Array.isArray(parsed.photos) ? parsed.photos : [],
        widgetConfig: parsed.widgetConfig || data.widgetConfig,
      };
      onImportData(nextData, parsed.photoData);
      setStatusMsg('Backup restored.');
    } catch {
      setStatusMsg('Could not read backup file.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-sm"
      onClick={onClose}
    >
      <aside
        className="w-full max-w-sm h-full bg-white dark:bg-[#161B1F] border-l border-[#E2E6E9] dark:border-[#262E35] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#EDF0F2] dark:border-[#222A30]">
          <h2 className="text-base font-semibold text-[#111618] dark:text-[#EEF2F4]">
            Settings & Backup
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-2 rounded-lg text-[#647077] hover:bg-[#F1F3F5] dark:hover:bg-[#222A30]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-8">
          <section className="space-y-3">
            <h3 className="text-xs font-medium text-[#647077] dark:text-[#8E9AA3]">Appearance</h3>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F1F3F5] dark:bg-[#0E1113]">
              {(
                [
                  {id: 'light', label: 'Light', icon: Sun},
                  {id: 'dark', label: 'Dark', icon: Moon},
                  {id: 'system', label: 'Auto', icon: Monitor},
                ] as const
              ).map(({id, label, icon: Icon}) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeTheme(id)}
                  className={`flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-lg transition-colors ${
                    themeMode === id
                      ? 'bg-white dark:bg-[#1E252B] text-[#111618] dark:text-[#EEF2F4] shadow-sm'
                      : 'text-[#647077] dark:text-[#8E9AA3]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </section>

          <section className="space-y-3 pt-6 border-t border-[#EDF0F2] dark:border-[#222A30]">
            <h3 className="text-xs font-medium text-[#647077] dark:text-[#8E9AA3]">AI provider</h3>
            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#F1F3F5] dark:bg-[#0E1113]">
              {PROVIDER_OPTIONS.map(({id, label}) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeAiProvider(id)}
                  className={`py-2 text-xs font-medium rounded-lg transition-colors ${
                    aiProvider === id
                      ? 'bg-white dark:bg-[#1E252B] text-[#111618] dark:text-[#EEF2F4] shadow-sm'
                      : 'text-[#647077] dark:text-[#8E9AA3]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="divide-y divide-[#EDF0F2] dark:divide-[#222A30] text-xs">
              {(['gemini', 'openai', 'grok'] as AiProviderId[]).map((pid) => {
                const info = aiHealth?.providers?.[pid];
                return (
                  <div key={pid} className="flex items-center justify-between py-2 gap-3">
                    <div className="min-w-0">
                      <div className="font-medium text-[#111618] dark:text-[#EEF2F4]">
                        {PROVIDER_LABELS[pid]}
                      </div>
                      {info?.model && (
                        <div className="font-mono text-[11px] text-[#8E9AA3] truncate">
                          {info.model}
                        </div>
                      )}
                    </div>
                    <span
                      className={`shrink-0 font-medium ${
                        healthLoading
                          ? 'text-[#8E9AA3]'
                          : info?.configured
                            ? 'text-[#0F766E] dark:text-[#2DD4BF]'
                            : 'text-[#8E9AA3]'
                      }`}
                    >
                      {healthLoading ? 'Checking…' : info?.configured ? 'Ready' : 'Not set'}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="text-[11px] text-[#647077] dark:text-[#8E9AA3] leading-relaxed">
              API keys are loaded on the server from <span className="font-mono">.env</span> or Settings &gt; Secrets. Auto mode uses whichever provider is ready and falls back if one hits a limit.
            </p>
          </section>

          <section className="space-y-3 pt-6 border-t border-[#EDF0F2] dark:border-[#222A30]">
            <h3 className="text-xs font-medium text-[#647077] dark:text-[#8E9AA3]">Home screen</h3>
            <p className="text-xs text-[#647077] dark:text-[#8E9AA3] leading-relaxed">
              Install Daymark on your phone or desktop to launch straight into your streaks offline.
            </p>
            <PWAInstallButton />
          </section>

          <section className="space-y-3 pt-6 border-t border-[#EDF0F2] dark:border-[#222A30]">
            <h3 className="text-xs font-medium text-[#647077] dark:text-[#8E9AA3]">
              Local data & backup
            </h3>
            <p className="text-xs text-[#647077] dark:text-[#8E9AA3] leading-relaxed">
              Everything is stored privately in this browser. Export a JSON backup anytime to move devices or keep a copy.
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={handleExport}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-[#E2E6E9] dark:border-[#262E35] text-sm font-medium text-[#111618] dark:text-[#EEF2F4] hover:bg-[#F1F3F5] dark:hover:bg-[#222A30] transition-colors"
              >
                <Download className="w-4 h-4" />
                Export JSON backup
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-[#E2E6E9] dark:border-[#262E35] text-sm font-medium text-[#111618] dark:text-[#EEF2F4] hover:bg-[#F1F3F5] dark:hover:bg-[#222A30] transition-colors"
              >
                <Upload className="w-4 h-4" />
                Import backup file
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                onChange={handleImport}
                className="hidden"
              />
            </div>
            {statusMsg && (
              <p className="text-xs font-medium text-[#0F766E] dark:text-[#2DD4BF]">{statusMsg}</p>
            )}
          </section>

          <section className="space-y-3 pt-6 border-t border-[#EDF0F2] dark:border-[#222A30]">
            <h3 className="text-xs font-medium text-[#647077] dark:text-[#8E9AA3]">Workspace</h3>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenGuide();
              }}
              className="w-full flex items-center gap-2 py-2 text-sm text-[#323B41] dark:text-[#C7D0D6] hover:text-[#111618] dark:hover:text-white transition-colors"
            >
              <BookOpen className="w-4 h-4" />
              Open how-to guide
            </button>

            {!confirmClear ? (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="w-full flex items-center gap-2 py-2 text-sm text-[#B91C1C] dark:text-[#FCA5A5] hover:opacity-80 transition-opacity"
              >
                <Trash2 className="w-4 h-4" />
                Clear all data on this device
              </button>
            ) : (
              <div className="p-3.5 rounded-xl border border-[#FCA5A5]/60 dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2A1414] space-y-2.5">
                <p className="text-xs text-[#991B1B] dark:text-[#FECACA]">
                  This permanently removes all goals, journals, and photos from this browser.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAll();
                      setConfirmClear(false);
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-md bg-[#B91C1C] text-white text-xs font-medium"
                  >
                    Yes, clear all
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-3 py-1.5 rounded-md text-xs font-medium text-[#323B41] dark:text-[#C7D0D6]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
};
