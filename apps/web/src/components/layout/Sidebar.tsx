import React from 'react';
import { NavLink } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Swords,
  Calendar,
  BarChart3,
  Terminal,
  Trophy,
  Settings,
  LogOut,
  ChevronLeft,
  Flame,
} from 'lucide-react';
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
      transition={{ duration: 0.3, ease: 'easeInOut' }}
      className="bg-solo-surface border-solo-border/50 fixed left-0 top-0 z-40 flex h-screen flex-col border-r"
    >
      {/* Header */}
      <div className="border-solo-border/30 flex items-center justify-between border-b p-4">
        <AnimatePresence mode="wait">
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2"
            >
              <div className="from-neon-purple to-neon-blue flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br">
                <Swords size={16} className="text-white" />
              </div>
              <span className="font-display text-gradient text-sm font-bold">SOLO CONSOLE</span>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          onClick={onToggle}
          className="rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-white/5 hover:text-gray-300"
        >
          <ChevronLeft
            size={18}
            className={`transition-transform duration-300 ${collapsed ? 'rotate-180' : ''}`}
          />
        </button>
      </div>

      {/* User profile section */}
      <div className="border-solo-border/30 border-b p-4">
        <div className="flex items-center gap-3">
          <div className="relative">
            {profile?.photoURL ? (
              <img
                src={profile.photoURL}
                alt=""
                className="border-neon-purple/50 h-10 w-10 rounded-full border-2"
              />
            ) : (
              <div className="from-neon-purple to-neon-blue flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br text-sm font-bold text-white">
                {profile?.displayName?.charAt(0) || '?'}
              </div>
            )}
            <div className="bg-solo-surface border-neon-purple/50 absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border">
              <span className="text-neon-purple text-[9px] font-bold">{level}</span>
            </div>
          </div>

          <AnimatePresence mode="wait">
            {!collapsed && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="min-w-0 flex-1"
              >
                <p className="truncate text-sm font-medium text-gray-200">
                  {profile?.displayName || 'Solo Player'}
                </p>
                <p className="text-xs text-gray-500">Level {level}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* XP Bar */}
        {!collapsed && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-3"
          >
            <ProgressBar current={currentXP} max={xpNeeded} label="XP" variant="xp" />
            {streakDays > 0 && (
              <div className="mt-2 flex items-center gap-1.5">
                <Flame size={14} className="text-neon-amber" />
                <span className="text-neon-amber text-xs font-medium">{streakDays} day streak</span>
              </div>
            )}
          </motion.div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 p-3">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `group flex w-full items-center gap-3 rounded-lg px-3 py-2.5 transition-all duration-200 ${
                isActive
                  ? 'bg-neon-purple/10 text-white'
                  : 'text-gray-400 hover:bg-white/5 hover:text-white'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <item.icon
                  size={20}
                  className={`shrink-0 transition-colors ${
                    isActive ? 'text-neon-purple' : 'group-hover:text-neon-blue'
                  }`}
                />
                <AnimatePresence mode="wait">
                  {!collapsed && (
                    <motion.span
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="text-sm font-medium"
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

      {/* Bottom actions */}
      <div className="border-solo-border/30 border-t p-3">
        <button
          onClick={handleSignOut}
          className="hover:text-neon-red hover:bg-neon-red/5 flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-gray-500 transition-all"
        >
          <LogOut size={20} className="shrink-0" />
          {!collapsed && <span className="text-sm">Sign Out</span>}
        </button>
      </div>
    </motion.aside>
  );
};
