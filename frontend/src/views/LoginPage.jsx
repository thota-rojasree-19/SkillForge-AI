import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Mail, Key, Cpu, UserCheck } from 'lucide-react';

export const LoginPage = ({ onNavigateToRegister }) => {
  const { login, isLoading } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      await login(email, password);
    } catch (err) {
      setError(err.response?.data?.detail || 'Incorrect email or password');
    }
  };

  const handleDemoLogin = async (demoEmail, demoPassword) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
    try {
      await login(demoEmail, demoPassword);
    } catch (err) {
      setError(err.response?.data?.detail || 'Demo login failed');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl" />

      <div className="w-full max-w-md glass-card p-5 sm:p-8 relative z-10 border border-white/10 shadow-2xl">
        <div className="flex flex-col items-center mb-6 sm:mb-8">
          <div className="p-3 bg-indigo-600/20 text-indigo-400 rounded-2xl mb-3 border border-indigo-500/20">
            <Cpu className="w-7 h-7 sm:w-8 sm:h-8 animate-pulse" />
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight bg-gradient-to-r from-white to-white/70 bg-clip-text text-transparent text-center">
            Welcome to SkillForge AI
          </h1>
          <p className="text-white/40 text-xs sm:text-sm mt-1 text-center">
            Dynamic AI Skill Orchestration Platform
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-500/20 border border-red-500/30 text-red-300 text-xs rounded-lg">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-white/50 uppercase tracking-wider">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3.5 w-4 h-4 text-white/30" />
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="developer@example.com"
                className="w-full pl-11 pr-4 py-3.5 glass-input text-sm"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-white/50 uppercase tracking-wider">Password</label>
            <div className="relative">
              <Key className="absolute left-3.5 top-3.5 w-4 h-4 text-white/30" />
              <input
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-11 pr-4 py-3.5 glass-input text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-medium transition-colors shadow-lg shadow-indigo-600/20 flex items-center justify-center space-x-2 text-sm disabled:opacity-50"
          >
            {isLoading ? (
              <span>Signing In...</span>
            ) : (
              <>
                <UserCheck className="w-4 h-4" />
                <span>Enter Studio</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-4 text-center">
          <button 
            onClick={onNavigateToRegister}
            className="text-xs text-indigo-400 hover:text-indigo-300 transition-colors"
          >
            Don't have an account? Register here
          </button>
        </div>

        {/* Demo Accounts Section */}
        <div className="mt-6 pt-5 border-t border-white/5 space-y-3.5">
          <p className="text-[10px] font-semibold text-white/40 uppercase tracking-wider text-center">Demo Accounts (Quick Access)</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3 bg-white/5 border border-white/5 rounded-xl flex flex-col justify-between space-y-2">
              <div>
                <p className="text-[10px] font-bold text-white/80">Developer Demo</p>
                <p className="text-[9px] text-white/40 mt-1 font-mono break-all">developer@aggroso.com</p>
              </div>
              <button
                type="button"
                onClick={() => handleDemoLogin('developer@aggroso.com', 'developer@123')}
                disabled={isLoading}
                className="w-full py-1.5 bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 text-[10px] font-medium rounded-lg border border-indigo-500/20 transition-all"
              >
                Login as Dev
              </button>
            </div>

            <div className="p-3 bg-white/5 border border-white/5 rounded-xl flex flex-col justify-between space-y-2">
              <div>
                <p className="text-[10px] font-bold text-white/80">Administrator Demo</p>
                <p className="text-[9px] text-white/40 mt-1 font-mono break-all">administration@aggroso.com</p>
              </div>
              <button
                type="button"
                onClick={() => handleDemoLogin('administration@aggroso.com', 'admin@123')}
                disabled={isLoading}
                className="w-full py-1.5 bg-purple-600/20 hover:bg-purple-600/40 text-purple-300 text-[10px] font-medium rounded-lg border border-purple-500/20 transition-all"
              >
                Login as Admin
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
