import React from 'react';
import { NavLink } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { BarChart3, ChevronLeft, Flame, LogOut, Settings, Swords } from 'lucide-react';
import { useAuthStore } from '@/stores/authStore';
import { useGamificationStore } from '@/stores/gamificationStore';
import { signOut } from '@/lib/auth';
import { ProgressBar } from '@ui/components/ProgressBar';

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

const navItems = [
  { icon: Swords, label: 'Quest Board', to: '/app/quests' },
  { icon: BarChart3, label: 'Stats', to: '/app/stats' },
  { icon: Settings, label: 'Settings', to: '/app/settings' },
];

export const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggle }) => {
  const { profile } = useAuthStore();
  const { level, currentXP, xpNeeded, streakDays } = useGamificationStore();

  const handleSignOut = async () => {
    await signOut();
  };

  return (
    <motion.aside
      initial={false}
      animate={{ width: collapsed ? 72 : 260 }}
      transition={{ duration: 0.28, ease: 'easeInOut' }}
      className="border-border-subtle/80 bg-bg-surface/88 fixed left-0 top-0 z-40 flex h-screen flex-col border-r backdrop-blur-xl"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(100%_55%_at_0%_0%,rgba(249,115,22,0.12),transparent_60%),radial-gradient(90%_55%_at_100%_10%,rgba(34,211,238,0.08),transparent_62%)]" />

      <div className="border-border-subtle/65 relative flex items-center justify-between border-b p-4">
        <AnimatePresence mode="wait">
          {!collapsed && (
            <motion.div
              key="brand"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="flex items-center gap-2"
            >
              <div className="from-accent-primary/85 to-accent-secondary/85 shadow-glow-sm flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br">
                <Swords size={17} className="text-text-inverse" />
              </div>
              <div>
                <p className="font-display text-gradient text-xl leading-none tracking-[0.08em]">
                  SOLO
                </p>
                <p className="text-text-dim font-mono text-[10px] uppercase tracking-[0.14em]">
                  COMMAND HUD
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          onClick={onToggle}
          className="hover:border-border-strong/90 hover:bg-bg-elevated/70 text-text-muted rounded-lg border border-transparent p-1.5 transition-colors"
        >
          <ChevronLeft
            size={18}
            className={`transition-transform duration-300 ${collapsed ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      <div className="border-border-subtle/65 relative border-b p-4">
        <div className="flex items-center gap-3">
          {profile?.photoURL ? (
            <img
              src={profile.photoURL}
              alt=""
              className="border-border-strong/70 h-10 w-10 rounded-xl border object-cover"
            />
          ) : (
            <div className="from-accent-primary to-accent-secondary text-text-inverse flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br text-sm font-bold">
              {profile?.displayName?.charAt(0) || 'S'}
            </div>
          )}

          <AnimatePresence mode="wait">
            {!collapsed && (
              <motion.div
                key="profile"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="min-w-0 flex-1"
              >
                <p className="text-text-primary truncate text-sm font-semibold">
                  {profile?.displayName || 'Solo Player'}
                </p>
                <p className="text-text-dim text-xs">Level {level}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {!collapsed && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            className="mt-3"
          >
            <ProgressBar current={currentXP} max={xpNeeded} label="XP Track" variant="xp" />
            <div className="text-state-warning mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold">
              <Flame size={13} />
              {streakDays} day streak
            </div>
          </motion.div>
        )}
      </div>

      <nav className="relative flex-1 space-y-1 p-3">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 transition-all duration-200 ${
                isActive
                  ? 'border-border-strong/90 bg-bg-elevated/90 text-text-primary shadow-glow-blue'
                  : 'text-text-muted hover:border-border-subtle/80 hover:bg-bg-elevated/45 hover:text-text-secondary'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                    isActive
                      ? 'border-accent-secondary/45 bg-accent-secondary/12 text-accent-secondary'
                      : 'border-border-subtle/65 bg-bg-surface text-text-dim group-hover:text-text-secondary'
                  }`}
                >
                  <item.icon size={16} />
                </span>

                <AnimatePresence mode="wait">
                  {!collapsed && (
                    <motion.span
                      key={item.label}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="text-sm font-semibold"
                    >
                      {item.label}
                    </motion.span>
                  )}
                </AnimatePresence>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-border-subtle/65 relative border-t p-3">
        <button
          onClick={handleSignOut}
          className="text-text-muted hover:text-state-error hover:border-state-error/30 hover:bg-state-error/10 flex w-full items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 transition-all"
        >
          <LogOut size={18} className="shrink-0" />
          {!collapsed && <span className="text-sm font-semibold">Sign Out</span>}
        </button>
      </div>
    </motion.aside>
  );
};
