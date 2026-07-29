import React from 'react';
import { Lock, ArrowLeft } from 'lucide-react';

export const AccessDenied = ({ onBackToDashboard }) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] p-8 text-center space-y-6">
      <div className="p-4 bg-rose-500/10 border border-rose-500/20 rounded-full text-rose-500 animate-bounce">
        <Lock className="w-12 h-12" />
      </div>
      <div className="space-y-2">
        <h1 className="text-2xl font-bold text-white tracking-tight">Access Denied</h1>
        <p className="text-sm text-white/50 max-w-sm">
          You do not have permission to access this page. Administrator privileges are required.
        </p>
      </div>
      <button
        onClick={onBackToDashboard}
        className="flex items-center space-x-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs font-semibold transition-all shadow-lg shadow-indigo-600/10"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Dashboard</span>
      </button>
    </div>
  );
};
