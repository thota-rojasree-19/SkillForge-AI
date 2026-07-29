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

      <div className="w-full max-w-md glass-card p-6 sm:p-8 relative z-10 border border-white/10 shadow-2xl">
        <div className="flex flex-col items-center mb-6 sm:mb-8">
          <div className="p-3.5 bg-indigo-600/20 text-indigo-400 rounded-2xl mb-3.5 border border-indigo-500/20">
            <Cpu className="w-8 h-8 sm:w-9 sm:h-9 animate-pulse" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight bg-gradient-to-r from-white to-white/70 bg-clip-text text-transparent text-center">
            Welcome to SkillForge AI
          </h1>
          <p className="text-white/50 text-sm sm:text-base mt-1 text-center">
            Dynamic AI Skill Orchestration Platform
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3.5 bg-red-500/20 border border-red-500/30 text-red-300 text-xs sm:text-sm rounded-xl">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <label className="text-xs sm:text-sm font-semibold text-white/60 uppercase tracking-wider">Email Address</label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-4 w-4.5 h-4.5 text-white/40" />
              <input
                type="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="developer@example.com"
                className="w-full pl-11 pr-4 py-3.5 glass-input text-base min-h-[48px]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs sm:text-sm font-semibold text-white/60 uppercase tracking-wider">Password</label>
            <div className="relative">
              <Key className="absolute left-3.5 top-4 w-4.5 h-4.5 text-white/40" />
              <input
                type="password"
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-11 pr-4 py-3.5 glass-input text-base min-h-[48px]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-semibold transition-colors shadow-lg shadow-indigo-600/20 flex items-center justify-center space-x-2 text-base disabled:opacity-50 min-h-[48px]"
          >
            {isLoading ? (
              <span>Signing In...</span>
            ) : (
              <>
                <UserCheck className="w-5 h-5" />
                <span>Enter Studio</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-5 text-center">
          <button 
            onClick={onNavigateToRegister}
            className="text-sm sm:text-base text-indigo-400 hover:text-indigo-300 font-medium transition-colors"
          >
            Don't have an account? Register here
          </button>
        </div>

        {/* Demo Accounts Section */}
        <div className="mt-6 pt-5 border-t border-white/5 space-y-4">
          <p className="text-xs font-bold text-white/50 uppercase tracking-wider text-center">Demo Accounts (Quick Access)</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="p-3.5 bg-white/5 border border-white/5 rounded-xl flex flex-col justify-between space-y-2.5">
              <div>
                <p className="text-xs font-bold text-white">Developer Demo</p>
                <p className="text-xs text-white/40 mt-1 font-mono break-all">developer@aggroso.com</p>
              </div>
              <button
                type="button"
                onClick={() => handleDemoLogin('developer@aggroso.com', 'developer@123')}
                disabled={isLoading}
                className="w-full py-2.5 bg-indigo-600/20 hover:bg-indigo-600/40 text-indigo-300 text-xs sm:text-sm font-semibold rounded-lg border border-indigo-500/20 transition-all min-h-[44px]"
              >
                Login as Dev
              </button>
            </div>

            <div className="p-3.5 bg-white/5 border border-white/5 rounded-xl flex flex-col justify-between space-y-2.5">
              <div>
                <p className="text-xs font-bold text-white">Administrator Demo</p>
                <p className="text-xs text-white/40 mt-1 font-mono break-all">administration@aggroso.com</p>
              </div>
              <button
                type="button"
                onClick={() => handleDemoLogin('administration@aggroso.com', 'admin@123')}
                disabled={isLoading}
                className="w-full py-2.5 bg-purple-600/20 hover:bg-purple-600/40 text-purple-300 text-xs sm:text-sm font-semibold rounded-lg border border-purple-500/20 transition-all min-h-[44px]"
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
