import React, { useState } from 'react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';

interface AppShellProps {
  children: React.ReactNode;
  onCreateTask: () => void;
}

export const AppShell: React.FC<AppShellProps> = ({ children, onCreateTask }) => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  return (
    <div className="bg-solo-bg bg-grid-pattern min-h-screen">
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
      />
      <Topbar sidebarCollapsed={sidebarCollapsed} onCreateTask={onCreateTask} />

      {/* Main content area */}
      <main
        className="min-h-screen pt-14 transition-all duration-300"
        style={{ marginLeft: sidebarCollapsed ? 72 : 260 }}
      >
        <div className="p-6">{children}</div>
      </main>
    </div>
  );
};
