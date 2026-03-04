import React from 'react';
import { motion } from 'framer-motion';
import { StatsWidget } from '@/components/widgets/StatsWidget';
import { DayPlanWidget } from '@/components/widgets/DayPlanWidget';

export const StatsPage: React.FC = () => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <div>
        <h1 className="font-display mb-1 text-xl font-bold text-white">Player Stats</h1>
        <p className="font-mono text-xs text-gray-500">PERFORMANCE ANALYTICS // HUNTER OVERVIEW</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <StatsWidget />
        <DayPlanWidget />
      </div>
    </motion.div>
  );
};
