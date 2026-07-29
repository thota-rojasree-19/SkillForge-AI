import React from 'react';
import { LayoutDashboard, FileCode, ShieldAlert, History, User, Library, Plus } from 'lucide-react';
import { useApp } from '../context/AppContext';

export const Sidebar = ({ activeView, setActiveView, mobileMenuOpen, setMobileMenuOpen }) => {
  const { user } = useApp();

  const links = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['admin', 'developer'] },
    { id: 'skills', label: 'Skills', icon: FileCode, roles: ['developer'] },
    { id: 'create', label: 'Create Skill', icon: Plus, roles: ['developer'] },
    { id: 'approvals', label: 'Approval Queue', icon: ShieldAlert, roles: ['admin'] },
    { id: 'write-approvals', label: 'Runtime Approval Queue', icon: ShieldAlert, roles: ['admin'] },
    { id: 'tools', label: 'Tool Library', icon: Library, roles: ['admin', 'developer'] },
    { id: 'history', label: 'Audit History', icon: History, roles: ['admin', 'developer'] },
    { id: 'profile', label: 'Profile', icon: User, roles: ['admin', 'developer'] },
  ];

  const handleNavClick = (id) => {
    setActiveView(id);
    if (setMobileMenuOpen) {
      setMobileMenuOpen(false);
    }
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen && setMobileMenuOpen(false)}
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-40 lg:hidden transition-opacity duration-300"
          aria-hidden="true"
        />
      )}

      {/* Sidebar Container */}
      <aside
        className={`w-64 border-r border-white/5 bg-slate-900 lg:bg-slate-900/40 backdrop-blur-md flex flex-col justify-between p-4 fixed lg:sticky top-16 left-0 h-[calc(100vh-4rem)] z-50 transform lg:transform-none transition-transform duration-300 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="space-y-1 overflow-y-auto max-h-[calc(100vh-12rem)] pr-1">
          {links
            .filter(link => !link.roles || (user && link.roles.includes(user.role)))
            .map(link => {
              const Icon = link.icon;
              const isActive = activeView === link.id;
              return (
                <button
                  key={link.id}
                  onClick={() => handleNavClick(link.id)}
                  className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-200 text-sm font-medium ${
                    isActive
                      ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/20 shadow-lg shadow-indigo-500/5'
                      : 'text-white/60 hover:text-white hover:bg-white/5 border border-transparent'
                  }`}
                >
                  <Icon className="w-4 h-4 flex-shrink-0" />
                  <span>{link.label}</span>
                </button>
              );
            })}
        </div>

        <div className="p-3 bg-white/5 border border-white/5 rounded-xl">
          <div className="flex items-center space-x-2">
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse flex-shrink-0" />
            <span className="text-xs text-white/50 font-medium">Sandbox Active</span>
          </div>
          <p className="text-[10px] text-white/30 mt-1 font-mono">Limit: 5.0s / 128MB</p>
        </div>
      </aside>
    </>
  );
};
