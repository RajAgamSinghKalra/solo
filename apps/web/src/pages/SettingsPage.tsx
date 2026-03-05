import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bell,
  BrainCircuit,
  Database,
  LayoutGrid,
  LogOut,
  Monitor,
  Moon,
  Shield,
} from 'lucide-react';
import { PRESET_SEEDS } from '@shared/constants/defaults';
import { useAuthStore } from '@/stores/authStore';
import { useGamificationStore } from '@/stores/gamificationStore';
import { useLayoutStore } from '@/stores/layoutStore';
import { useSyncStore } from '@/stores/syncStore';
import { useTaskStore } from '@/stores/taskStore';
import { signOut } from '@/lib/auth';
import { suggestPreset, type PresetSuggestion } from '@/lib/ai/presetPolicyEngine';
import {
  getOfflineModeEnabled,
  isFirestorePersistenceEnabled,
  setOfflineModeEnabled as setOfflineMode,
} from '@/lib/firebase';
import {
  applySeedPreset,
  ensureSeedPresets,
  getDefaultSeedPresetId,
  resolveActiveSeedPresetId,
} from '@/lib/presets';
import { updateUserProfile } from '@/lib/repositories/userRepository';

export const SettingsPage: React.FC = () => {
  const { user, profile, setProfile } = useAuthStore();
  const { tasks } = useTaskStore();
  const { level, streakDays } = useGamificationStore();
  const { hydrateLayout } = useLayoutStore();
  const {
    offlineModeEnabled,
    setOfflineModeEnabled: setOfflineModeInStore,
    status: syncStatus,
  } = useSyncStore();

  const [offlineSaving, setOfflineSaving] = useState(false);
  const [offlineError, setOfflineError] = useState('');

  const [presetLoading, setPresetLoading] = useState(false);
  const [presetApplying, setPresetApplying] = useState(false);
  const [presetError, setPresetError] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState(getDefaultSeedPresetId());
  const [activePresetId, setActivePresetId] = useState<string | null>(null);

  const [aiGoal, setAiGoal] = useState('');
  const [suggesting, setSuggesting] = useState(false);
  const [suggestion, setSuggestion] = useState<PresetSuggestion | null>(null);

  useEffect(() => {
    if (typeof profile?.offlineModeEnabled === 'boolean') {
      setOfflineModeInStore(profile.offlineModeEnabled);
      return;
    }
    setOfflineModeInStore(getOfflineModeEnabled());
  }, [profile?.offlineModeEnabled, setOfflineModeInStore]);

  const handleToggleOfflineMode = async () => {
    if (!user || !profile) return;

    const nextValue = !offlineModeEnabled;
    setOfflineSaving(true);
    setOfflineError('');

    try {
      await setOfflineMode(nextValue);
      setOfflineModeInStore(nextValue);
      await updateUserProfile(user.uid, { offlineModeEnabled: nextValue });
      setProfile({ ...profile, offlineModeEnabled: nextValue });
    } catch {
      setOfflineError('Could not change offline mode. Please try again.');
    } finally {
      setOfflineSaving(false);
    }
  };

  useEffect(() => {
    if (!user) return;

    let cancelled = false;

    const loadPresets = async () => {
      setPresetLoading(true);
      setPresetError('');

      try {
        const { layouts } = await ensureSeedPresets(user.uid);
        if (cancelled) return;

        const resolvedActivePreset =
          resolveActiveSeedPresetId(layouts) ??
          profile?.defaultPresetId ??
          getDefaultSeedPresetId();

        setActivePresetId(resolvedActivePreset);
        setSelectedPresetId(resolvedActivePreset);
      } catch {
        if (!cancelled) {
          setPresetError('Could not load preset library. Please try again.');
        }
      } finally {
        if (!cancelled) {
          setPresetLoading(false);
        }
      }
    };

    void loadPresets();

    return () => {
      cancelled = true;
    };
  }, [user, profile?.defaultPresetId]);

  const handleApplyPreset = async (presetId = selectedPresetId) => {
    if (!user || !presetId || presetApplying) return;

    setPresetApplying(true);
    setPresetError('');

    try {
      const appliedLayout = await applySeedPreset(user.uid, presetId);
      hydrateLayout(appliedLayout.widgets, appliedLayout.id);
      setActivePresetId(presetId);
      setSelectedPresetId(presetId);

      await updateUserProfile(user.uid, { defaultPresetId: presetId });
      if (profile) {
        setProfile({
          ...profile,
          defaultPresetId: presetId,
        });
      }
    } catch {
      setPresetError('Could not apply preset. Please try again.');
    } finally {
      setPresetApplying(false);
    }
  };

  const handleSuggestPreset = () => {
    setSuggesting(true);
    try {
      const nextSuggestion = suggestPreset({
        tasks,
        level,
        streakDays,
        syncStatus,
        offlineModeEnabled,
        activePresetId,
        intent: aiGoal,
      });
      setSuggestion(nextSuggestion);
      setSelectedPresetId(nextSuggestion.presetId);
    } finally {
      setSuggesting(false);
    }
  };

  const handleApplySuggestion = async () => {
    if (!suggestion) return;
    await handleApplyPreset(suggestion.presetId);
  };

  const selectedPreset = PRESET_SEEDS.find((preset) => preset.id === selectedPresetId) ?? null;
  const suggestedPreset = suggestion
    ? (PRESET_SEEDS.find((preset) => preset.id === suggestion.presetId) ?? null)
    : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <div className="space-y-1">
        <h1 className="font-display text-gradient text-4xl tracking-[0.08em]">System Settings</h1>
        <p className="text-text-dim font-mono text-[11px] uppercase tracking-[0.14em]">
          Control account, sync behavior, and workspace presets
        </p>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_1.2fr]">
        <section className="space-y-5">
          <div className="glass-card p-5">
            <h2 className="text-text-primary mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.08em]">
              <Shield size={14} className="text-accent-primary" />
              Account
            </h2>
            <div className="flex items-center gap-4">
              {user?.photoURL ? (
                <img
                  src={user.photoURL}
                  alt="Profile"
                  className="border-border-strong/80 h-14 w-14 rounded-2xl border object-cover"
                />
              ) : (
                <div className="from-accent-primary to-accent-secondary text-text-inverse flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br text-xl font-bold">
                  {(profile?.displayName || 'S')[0]}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="text-text-primary truncate text-base font-semibold">
                  {profile?.displayName || 'Solo Player'}
                </p>
                <p className="text-text-dim truncate text-sm">{user?.email}</p>
              </div>
            </div>
            <button
              onClick={signOut}
              className="text-state-error hover:bg-state-error/12 border-state-error/30 mt-5 inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition-colors"
            >
              <LogOut size={15} />
              Sign Out
            </button>
          </div>

          <div className="glass-card p-5">
            <h2 className="text-text-primary mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.08em]">
              <Monitor size={14} className="text-accent-secondary" />
              Preferences
            </h2>

            <div className="space-y-3">
              <SettingRow
                icon={<Moon size={14} />}
                label="Theme"
                description="Dark mode is always enabled in the current build"
                trailing={<StatusPill tone="accent" label="DARK" />}
              />

              <SettingRow
                icon={<Bell size={14} />}
                label="Notifications"
                description="Quest reminders and level-up alerts"
                trailing={<ToggleSwitch checked={false} onChange={() => {}} disabled />}
              />

              <SettingRow
                icon={<Database size={14} />}
                label="Offline Mode"
                description={
                  isFirestorePersistenceEnabled
                    ? 'Cache reads and queue writes while disconnected'
                    : 'Offline cache unavailable in this browser'
                }
                trailing={
                  <ToggleSwitch
                    checked={offlineModeEnabled}
                    onChange={handleToggleOfflineMode}
                    disabled={offlineSaving || !isFirestorePersistenceEnabled}
                  />
                }
              />
            </div>

            <div className="border-border-subtle/70 bg-bg-elevated/50 text-text-muted mt-4 rounded-xl border px-3 py-2 text-xs">
              Sync status:{' '}
              <span className="text-text-secondary font-mono">{syncStatus.toUpperCase()}</span>
            </div>

            {offlineError && <p className="text-state-error mt-3 text-xs">{offlineError}</p>}
          </div>
        </section>

        <section className="space-y-5">
          <div className="glass-card p-5">
            <h2 className="text-text-primary mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.08em]">
              <LayoutGrid size={14} className="text-accent-secondary" />
              Preset Library
            </h2>

            <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-center">
              <div>
                <p className="text-text-primary text-sm font-semibold">
                  {selectedPreset ? selectedPreset.name : 'Preset'}
                </p>
                <p className="text-text-dim mt-1 text-xs">
                  {selectedPreset
                    ? selectedPreset.description
                    : 'Switch between seeded workspace layouts'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={selectedPresetId}
                  onChange={(event) => setSelectedPresetId(event.target.value)}
                  disabled={presetLoading || presetApplying}
                  className="border-border-strong/70 bg-bg-canvas text-text-secondary rounded-xl border px-3 py-2 text-xs"
                >
                  {PRESET_SEEDS.map((preset) => (
                    <option key={preset.id} value={preset.id}>
                      {preset.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    void handleApplyPreset();
                  }}
                  disabled={presetLoading || presetApplying || selectedPresetId === activePresetId}
                  className="from-accent-primary/85 to-accent-secondary/85 text-text-inverse rounded-xl bg-gradient-to-r px-3 py-2 text-xs font-semibold transition disabled:opacity-50"
                >
                  {presetApplying
                    ? 'Applying...'
                    : selectedPresetId === activePresetId
                      ? 'Active'
                      : 'Apply'}
                </button>
              </div>
            </div>

            {presetError && <p className="text-state-error mt-3 text-xs">{presetError}</p>}
          </div>

          <div className="glass-card p-5">
            <h2 className="text-text-primary mb-4 flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.08em]">
              <BrainCircuit size={14} className="text-accent-primary" />
              AI Preset Optimizer
            </h2>

            <div className="flex flex-col gap-2 md:flex-row">
              <input
                value={aiGoal}
                onChange={(event) => setAiGoal(event.target.value)}
                placeholder="Goal: deep work, review, creator mode..."
                className="border-border-strong/70 bg-bg-canvas text-text-secondary focus:border-accent-secondary/55 flex-1 rounded-xl border px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={handleSuggestPreset}
                disabled={suggesting || presetLoading}
                className="border-accent-secondary/40 bg-accent-secondary/15 text-accent-secondary hover:bg-accent-secondary/22 rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-50"
              >
                {suggesting ? 'Thinking...' : 'Suggest'}
              </button>
            </div>

            {suggestion && suggestedPreset && (
              <div className="border-border-subtle/80 bg-bg-elevated/45 mt-4 rounded-2xl border p-4 text-xs">
                <p className="text-text-primary mb-1 font-semibold">
                  Suggested: <span className="text-accent-secondary">{suggestedPreset.name}</span>{' '}
                  <span className="text-text-dim">(confidence: {suggestion.confidence})</span>
                </p>
                <p className="text-text-muted">Reasoning:</p>
                <ul className="text-text-secondary mt-2 space-y-1">
                  {suggestion.reasons.map((reason) => (
                    <li key={reason}>- {reason}</li>
                  ))}
                </ul>
                {suggestion.alternatives.length > 0 && (
                  <p className="text-text-dim mt-2">
                    Alternatives:{' '}
                    {suggestion.alternatives
                      .map((candidate) => {
                        return PRESET_SEEDS.find((preset) => preset.id === candidate.presetId)
                          ?.name;
                      })
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                )}
                <div className="mt-4 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void handleApplySuggestion();
                    }}
                    disabled={presetApplying}
                    className="from-accent-primary/85 to-accent-secondary/85 text-text-inverse rounded-xl bg-gradient-to-r px-3 py-2 text-xs font-semibold transition disabled:opacity-50"
                  >
                    {presetApplying ? 'Applying...' : 'Apply Suggested'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSuggestion(null)}
                    className="border-border-subtle/80 text-text-secondary hover:bg-bg-elevated/55 rounded-xl border px-3 py-2 text-xs font-semibold transition"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </motion.div>
  );
};

const SettingRow: React.FC<{
  icon: React.ReactNode;
  label: string;
  description: string;
  trailing?: React.ReactNode;
}> = ({ icon, label, description, trailing }) => (
  <div className="border-border-subtle/70 bg-bg-elevated/35 flex items-center justify-between rounded-xl border px-3 py-2.5">
    <div className="flex items-center gap-3">
      <span className="text-text-muted">{icon}</span>
      <div>
        <p className="text-text-primary text-sm font-semibold">{label}</p>
        <p className="text-text-dim text-[11px]">{description}</p>
      </div>
    </div>
    {trailing}
  </div>
);

const StatusPill: React.FC<{ tone: 'accent' | 'muted'; label: string }> = ({ tone, label }) => (
  <span
    className={`rounded-full px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] ${
      tone === 'accent'
        ? 'border-accent-secondary/40 bg-accent-secondary/15 text-accent-secondary border'
        : 'border-border-subtle/70 bg-bg-elevated/55 text-text-muted border'
    }`}
  >
    {label}
  </span>
);

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: () => void;
  disabled?: boolean;
}> = ({ checked, onChange, disabled }) => (
  <button
    type="button"
    onClick={onChange}
    disabled={disabled}
    className={`flex h-6 w-10 items-center rounded-full px-0.5 transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
      checked ? 'bg-accent-secondary/35' : 'bg-bg-elevated/85'
    }`}
  >
    <div
      className={`h-5 w-5 rounded-full transition-transform ${
        checked ? 'bg-accent-secondary translate-x-4' : 'bg-text-dim'
      }`}
    />
  </button>
);
