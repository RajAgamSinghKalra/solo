import React from 'react';
import { motion } from 'framer-motion';
import { Activity, ChevronRight } from 'lucide-react';
import { DayPlanWidget } from '@/components/widgets/DayPlanWidget';
import { StatsWidget } from '@/components/widgets/StatsWidget';

export const StatsPage: React.FC = () => {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-5"
    >
      <div className="widget-shell rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="font-display text-gradient text-4xl leading-none tracking-[0.08em]">
              Performance
            </h1>
            <p className="text-text-dim mt-1 font-mono text-[11px] uppercase tracking-[0.14em]">
              Completion analytics and day plan telemetry
            </p>
          </div>
          <div className="text-accent-secondary border-accent-secondary/35 bg-accent-secondary/10 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.08em]">
            <Activity size={13} />
            Live Readout
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="space-y-2">
          <p className="text-text-muted inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em]">
            <ChevronRight size={13} />
            Metrics
          </p>
          <StatsWidget />
        </div>

        <div className="space-y-2">
          <p className="text-text-muted inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em]">
            <ChevronRight size={13} />
            Execution Plan
          </p>
          <DayPlanWidget />
        </div>
      </div>
    </motion.div>
  );
};
