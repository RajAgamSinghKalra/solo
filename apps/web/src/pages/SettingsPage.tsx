import React from 'react';
import { motion } from 'framer-motion';
import { Monitor, Bell, Moon, Database, Shield, LogOut } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { signOut } from '@/lib/auth';

export const SettingsPage: React.FC = () => {
  const { user, profile } = useAuthStore();

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="max-w-2xl space-y-6"
    >
      <div>
        <h1 className="font-display mb-1 text-xl font-bold text-white">Settings</h1>
        <p className="font-mono text-xs text-gray-500">SYSTEM CONFIGURATION</p>
      </div>

      {/* Profile section */}
      <div className="glass-card p-5">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-white">
          <Shield size={14} className="text-neon-purple" />
          Account
        </h2>
        <div className="flex items-center gap-4">
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt="Profile"
              className="h-12 w-12 rounded-xl border border-white/10"
            />
          ) : (
            <div className="from-neon-purple to-neon-blue flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br text-lg font-bold text-white">
              {(profile?.displayName || 'S')[0]}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">
              {profile?.displayName || 'Solo Player'}
            </p>
            <p className="truncate text-xs text-gray-500">{user?.email}</p>
          </div>
        </div>
      </div>

      {/* Preferences */}
      <div className="glass-card space-y-4 p-5">
        <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-white">
          <Monitor size={14} className="text-neon-cyan" />
          Preferences
        </h2>

        <SettingRow
          icon={<Moon size={14} />}
          label="Dark Mode"
          description="Always on for the true Solo experience"
          trailing={
            <span className="bg-neon-purple/20 text-neon-purple rounded-full px-2 py-0.5 text-[10px]">
              ALWAYS
            </span>
          }
        />
        <SettingRow
          icon={<Bell size={14} />}
          label="Notifications"
          description="Quest reminders and level-up alerts"
          trailing={<ToggleStub />}
        />
        <SettingRow
          icon={<Database size={14} />}
          label="Offline Mode"
          description="Cache data for offline access"
          trailing={<ToggleStub />}
        />
      </div>

      {/* Danger zone */}
      <div className="glass-card p-5">
        <button
          onClick={signOut}
          className="flex items-center gap-2 text-sm text-red-400 transition-colors hover:text-red-300"
        >
          <LogOut size={14} />
          Sign Out
        </button>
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
  <div className="flex items-center justify-between border-b border-white/5 py-2 last:border-0">
    <div className="flex items-center gap-3">
      <span className="text-gray-400">{icon}</span>
      <div>
        <p className="text-sm text-white">{label}</p>
        <p className="text-[11px] text-gray-500">{description}</p>
      </div>
    </div>
    {trailing}
  </div>
);

const ToggleStub: React.FC = () => (
  <div className="flex h-5 w-9 cursor-pointer items-center rounded-full bg-white/10 px-0.5">
    <div className="h-4 w-4 rounded-full bg-gray-500 transition-transform" />
  </div>
);
