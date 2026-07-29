import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { LogOut, User, Cpu, ChevronDown, RefreshCw, Menu, X } from 'lucide-react';

export const Header = ({ mobileMenuOpen, setMobileMenuOpen }) => {
  const { user, login, switchRole, logout } = useApp();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const handleRoleSwitch = async (targetRole) => {
    try {
      if (switchRole) {
        await switchRole(targetRole);
      } else if (targetRole === 'developer') {
        await login('developer@aggroso.com', 'developer@123');
      } else {
        await login('administration@aggroso.com', 'admin@123');
      }
      setDropdownOpen(false);
    } catch (e) {
      console.error("Role switch failed", e);
    }
  };

  return (
    <header className="h-16 border-b border-white/5 bg-slate-900/60 backdrop-blur-md px-3 sm:px-6 flex items-center justify-between sticky top-0 z-50">
      <div className="flex items-center space-x-2 sm:space-x-3">
        {user && setMobileMenuOpen && (
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-white/70 hover:text-white hover:bg-white/5 rounded-xl lg:hidden transition-colors focus:outline-none"
            aria-label="Toggle Navigation Menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        )}
        <div className="p-1.5 sm:p-2 bg-indigo-600/20 text-indigo-400 rounded-lg">
          <Cpu className="w-5 h-5 sm:w-6 sm:h-6 animate-pulse" />
        </div>
        <span className="font-bold text-lg sm:text-xl tracking-tight bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
          SkillForge AI
        </span>
        <span className="text-[10px] uppercase font-semibold text-white/40 px-2 py-0.5 border border-white/10 rounded-full hidden sm:inline-block">
          v1.0.0
        </span>
        {user && (
          <span className="text-[9px] bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 px-2 py-0.5 rounded-full font-mono font-semibold uppercase tracking-wider hidden sm:inline-block">
            Demo Mode
          </span>
        )}
      </div>

      {user && (
        <div className="flex items-center space-x-4 relative">
          <div 
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center space-x-2.5 cursor-pointer hover:bg-white/5 p-2 rounded-xl transition-all border border-transparent hover:border-white/5 select-none min-h-[44px]"
          >
            <div className="w-9 h-9 rounded-full bg-slate-800 border border-white/10 flex items-center justify-center text-white/80">
              <User className="w-4.5 h-4.5" />
            </div>
            <div className="text-right hidden sm:block">
              <p className="text-sm font-semibold text-white/90 capitalize">{user.full_name || user.email.split('@')[0]}</p>
              <p className="text-xs text-white/50 font-mono capitalize">{user.role}</p>
            </div>
            <ChevronDown className="w-4 h-4 text-white/40" />
          </div>

          {dropdownOpen && (
            <div className="absolute right-0 top-14 w-60 bg-slate-900 border border-white/10 rounded-xl shadow-2xl p-2 space-y-1 z-50">
              <div className="px-3.5 py-2.5 text-xs font-semibold text-white/50 uppercase tracking-wider">
                Logged in as {user.role}
              </div>
              <hr className="border-white/5 my-1" />
              
              {user.role === 'admin' ? (
                <button
                  onClick={() => handleRoleSwitch('developer')}
                  className="w-full text-left px-3.5 py-2.5 text-sm sm:text-base text-white/80 hover:bg-white/5 hover:text-white rounded-lg flex items-center space-x-2.5 transition-colors min-h-[44px]"
                >
                  <RefreshCw className="w-4 h-4 text-indigo-400 flex-shrink-0" />
                  <span>Switch to Developer</span>
                </button>
              ) : (
                <button
                  onClick={() => handleRoleSwitch('admin')}
                  className="w-full text-left px-3.5 py-2.5 text-sm sm:text-base text-white/80 hover:bg-white/5 hover:text-white rounded-lg flex items-center space-x-2.5 transition-colors min-h-[44px]"
                >
                  <RefreshCw className="w-4 h-4 text-purple-400 flex-shrink-0" />
                  <span>Switch to Administrator</span>
                </button>
              )}

              <hr className="border-white/5 my-1" />
              <button
                onClick={logout}
                className="w-full text-left px-3.5 py-2.5 text-sm sm:text-base text-red-400 hover:bg-red-500/10 rounded-lg flex items-center space-x-2.5 transition-colors min-h-[44px]"
              >
                <LogOut className="w-4 h-4 flex-shrink-0" />
                <span>Log Out</span>
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
