import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Mail, Key, User, Cpu, UserPlus } from 'lucide-react';

export const RegisterPage = ({ onNavigateToLogin }) => {
  const { register, isLoading } = useApp();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [role, setRole] = useState('developer');
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmPassword) {
      setError("Passwords do not match");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }

    try {
      await register(email, password, fullName, role);
      setSuccess(true);
      setTimeout(() => {
        onNavigateToLogin();
      }, 1500);
    } catch (err) {
      setError(err.response?.data?.detail || 'Registration failed');
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-3xl" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl" />

      <div className="w-full max-w-md glass-card p-6 sm:p-8 relative z-10 border border-white/10 shadow-2xl">
        <div className="flex flex-col items-center mb-6 sm:mb-8">
          <div className="p-3.5 bg-indigo-600/20 text-indigo-400 rounded-2xl mb-3.5 border border-indigo-500/20">
            <Cpu className="w-8 h-8 sm:w-9 sm:h-9 animate-pulse" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight bg-gradient-to-r from-white to-white/70 bg-clip-text text-transparent text-center">
            Create Account
          </h1>
          <p className="text-white/50 text-sm sm:text-base mt-1 text-center">
            Register to start building dynamic tool skills
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3.5 bg-red-500/20 border border-red-500/30 text-red-300 text-xs sm:text-sm rounded-xl">
            {error}
          </div>
        )}

        {success && (
          <div className="mb-4 p-3.5 bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-xs sm:text-sm rounded-xl">
            Registration successful! Redirecting to login...
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <label className="text-xs sm:text-sm font-semibold text-white/60 uppercase tracking-wider">Full Name</label>
            <div className="relative">
              <User className="absolute left-3.5 top-4 w-4.5 h-4.5 text-white/40" />
              <input
                type="text"
                required
                value={fullName}
                onChange={e => setFullName(e.target.value)}
                placeholder="Developer Name"
                className="w-full pl-11 pr-4 py-3.5 glass-input text-base min-h-[48px]"
              />
            </div>
          </div>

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

          <div className="space-y-2">
            <label className="text-xs sm:text-sm font-semibold text-white/60 uppercase tracking-wider">Confirm Password</label>
            <div className="relative">
              <Key className="absolute left-3.5 top-4 w-4.5 h-4.5 text-white/40" />
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={e => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-11 pr-4 py-3.5 glass-input text-base min-h-[48px]"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs sm:text-sm font-semibold text-white/60 uppercase tracking-wider">Select Platform Role</label>
            <div className="grid grid-cols-2 gap-3.5">
              <button
                type="button"
                onClick={() => setRole('developer')}
                className={`py-3 px-4 rounded-xl border text-sm sm:text-base font-semibold transition-all min-h-[44px] ${
                  role === 'developer'
                    ? 'bg-indigo-600/20 border-indigo-500/40 text-indigo-300'
                    : 'bg-white/5 border-white/5 text-white/60 hover:bg-white/10'
                }`}
              >
                Developer
              </button>
              <button
                type="button"
                onClick={() => setRole('admin')}
                className={`py-3 px-4 rounded-xl border text-sm sm:text-base font-semibold transition-all min-h-[44px] ${
                  role === 'admin'
                    ? 'bg-purple-600/20 border-purple-500/40 text-purple-300'
                    : 'bg-white/5 border-white/5 text-white/60 hover:bg-white/10'
                }`}
              >
                Administrator
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading || success}
            className="w-full py-3.5 px-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-semibold transition-colors shadow-lg shadow-indigo-600/20 flex items-center justify-center space-x-2 text-base disabled:opacity-50 min-h-[48px]"
          >
            {isLoading ? (
              <span>Registering...</span>
            ) : (
              <>
                <UserPlus className="w-5 h-5" />
                <span>Create Account</span>
              </>
            )}
          </button>
        </form>

        <div className="mt-5 text-center">
          <button 
            onClick={onNavigateToLogin}
            className="text-sm sm:text-base text-indigo-400 hover:text-indigo-300 font-medium transition-colors"
          >
            Already have an account? Sign in
          </button>
        </div>
      </div>
    </div>
  );
};
