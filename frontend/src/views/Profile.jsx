import React, { useState } from 'react';
import { useApp, API_BASE } from '../context/AppContext';
import { Key, Plus, Trash, Check, Copy, Cpu, Server, Activity, Award, Terminal } from 'lucide-react';
import { formatLocalTime } from '../utils/date';

export const Profile = () => {
  const { user, skills, history } = useApp();
  const [tokens, setTokens] = useState([
    { name: 'Default CLI Token', key: 'ag_tok_prod_cli_key_xyz_123', created: '2026-07-29', lastUsed: 'Just now' }
  ]);
  const [newToken, setNewToken] = useState(null);
  const [copiedToken, setCopiedToken] = useState(null);

  // Statistics calculations
  const skillsCreated = skills.length;
  const draftSkills = skills.filter(s => s.status === 'Draft' || s.status === 'Testing').length;
  const publishedSkills = skills.filter(s => s.status === 'Published' || s.status === 'Approved').length;
  const approvedSkills = skills.filter(s => s.status === 'Approved').length;
  const totalExecutions = history.length;

  // Recent Activity Feed
  const recentActivities = [
    ...history.slice(0, 3).map((h, idx) => ({
      id: h.id || `act-${idx}`,
      name: 'Execution Completed',
      detail: `Version: ${h.skill_version_id} | Status: ${h.status}`,
      date: formatLocalTime(h.timestamp)
    })),
    { id: 'act-draft', name: 'Created Skill Draft', detail: 'Created initial mock code handler draft', date: '10:45 AM' },
    { id: 'act-test', name: 'Sandbox Tested', detail: 'Completed AST dry-run execution checks', date: '10:46 AM' }
  ].slice(0, 5);

  const generateToken = () => {
    const name = prompt("Enter a name for this API token:", "My API Token") || "New API Token";
    const key = 'ag_tok_' + Math.random().toString(36).substr(2, 24);
    setTokens(prev => [...prev, { name, key, created: new Date().toISOString().split('T')[0], lastUsed: 'Never' }]);
    setNewToken(key);
  };

  const deleteToken = (targetKey) => {
    setTokens(prev => prev.filter(t => t.key !== targetKey));
    if (newToken === targetKey) setNewToken(null);
  };

  const copyToClipboard = (tokenText) => {
    navigator.clipboard.writeText(tokenText);
    setCopiedToken(tokenText);
    setTimeout(() => setCopiedToken(null), 2000);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Profile Settings</h1>
        <p className="text-sm sm:text-base text-white/50 mt-1">Manage your user details, roles, API credentials, and developer options.</p>
      </div>

      {/* Account Profile Card */}
      {user && (
        <div className="glass-card p-5 sm:p-7 space-y-5">
          <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white/50 border-b border-white/5 pb-2.5">Account Profile</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-sm">
            <div>
              <p className="text-white/40 font-bold uppercase tracking-wider text-xs">Email Address</p>
              <p className="text-base sm:text-lg font-semibold text-white/95 mt-1">{user.email}</p>
            </div>
            <div>
              <p className="text-white/40 font-bold uppercase tracking-wider text-xs">System Access Role</p>
              <p className="text-base sm:text-lg font-semibold text-indigo-300 mt-1 capitalize">{user.role}</p>
            </div>
          </div>
        </div>
      )}

      {/* Developer Statistics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {[
          { label: 'Skills Created', val: skillsCreated, color: 'text-indigo-400' },
          { label: 'Draft Skills', val: draftSkills, color: 'text-amber-400' },
          { label: 'Published Skills', val: publishedSkills, color: 'text-sky-400' },
          { label: 'Approved Skills', val: approvedSkills, color: 'text-emerald-400' },
          { label: 'Total Executions', val: totalExecutions, color: 'text-purple-400' }
        ].map((stat, idx) => (
          <div key={idx} className="glass-card p-4 sm:p-5 flex flex-col justify-between space-y-2">
            <span className="text-xs uppercase font-bold text-white/40 tracking-wider">{stat.label}</span>
            <span className={`text-2xl sm:text-3xl lg:text-4xl font-extrabold font-mono mt-1 ${stat.color}`}>{stat.val}</span>
          </div>
        ))}
      </div>

      {/* Main Split: Activities & System Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left: Recent Activity Feed */}
        <div className="glass-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center space-x-2.5 border-b border-white/5 pb-2.5">
            <Activity className="w-5 h-5 text-indigo-400" />
            <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white/60">Recent Activities feed</h2>
          </div>
          <div className="space-y-4">
            {recentActivities.map(act => (
              <div key={act.id} className="flex items-start justify-between text-xs sm:text-sm gap-3">
                <div className="space-y-1">
                  <p className="font-bold text-white/90">{act.name}</p>
                  <p className="text-xs text-white/40 font-mono break-all">{act.detail}</p>
                </div>
                <span className="text-xs text-white/30 font-mono self-start mt-0.5 flex-shrink-0">{act.date}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right: System Information */}
        <div className="glass-card p-5 sm:p-6 space-y-4">
          <div className="flex items-center space-x-2.5 border-b border-white/5 pb-2.5">
            <Cpu className="w-5 h-5 text-indigo-400" />
            <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white/60">System Information</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs sm:text-sm font-mono">
            <div>
              <p className="text-white/40 text-xs uppercase font-semibold">Access Role</p>
              <p className="text-white/80 mt-1 capitalize font-bold">{user?.role || 'Developer'}</p>
            </div>
            <div>
              <p className="text-white/40 text-xs uppercase font-semibold">Sandbox Status</p>
              <p className="text-emerald-400 mt-1 font-bold">Active (AST + SQLite)</p>
            </div>
            <div>
              <p className="text-white/40 text-xs uppercase font-semibold">Current Version</p>
              <p className="text-white/80 mt-1 font-bold">v1.2.0</p>
            </div>
            <div>
              <p className="text-white/40 text-xs uppercase font-semibold">Environment</p>
              <p className="text-indigo-400 mt-1 font-mono text-xs truncate max-w-full" title={API_BASE}>{API_BASE}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Access Tokens Table */}
      <div className="glass-card p-5 sm:p-7 space-y-5">
        <div className="flex items-center justify-between border-b border-white/5 pb-3">
          <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white/60">Personal Access Tokens</h2>
          <button
            onClick={generateToken}
            className="flex items-center space-x-1.5 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-xs sm:text-sm font-semibold transition-colors min-h-[44px]"
          >
            <Plus className="w-4 h-4" />
            <span>Generate Token</span>
          </button>
        </div>
        <p className="text-xs sm:text-sm text-white/50 leading-relaxed">Access tokens allow developers to integrate external services and register skills programmatically.</p>

        {newToken && (
          <div className="p-4 bg-indigo-950/30 border border-indigo-500/20 rounded-xl space-y-2 text-xs sm:text-sm">
            <div className="flex items-center space-x-2 text-indigo-300">
              <Check className="w-5 h-5 flex-shrink-0" />
              <span className="font-bold">Token Generated! Copy it now (it won't be shown again):</span>
            </div>
            <pre className="bg-black/50 p-3 rounded-lg font-mono text-xs sm:text-sm text-white overflow-x-auto select-all whitespace-pre-wrap break-all leading-relaxed">
              {newToken}
            </pre>
          </div>
        )}

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-white/5 text-xs uppercase font-bold text-white/40">
                <th className="py-3 px-3.5">Token Name</th>
                <th className="py-3 px-3.5">Token Key</th>
                <th className="py-3 px-3.5">Created Date</th>
                <th className="py-3 px-3.5">Last Used</th>
                <th className="py-3 px-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-white/90">
              {tokens.map(token => (
                <tr key={token.key} className="hover:bg-white/[0.01]">
                  <td className="py-3.5 px-3.5 font-bold text-white">{token.name}</td>
                  <td className="py-3.5 px-3.5 font-mono text-xs text-white/50">
                    {token.key.substr(0, 10)}*****************
                  </td>
                  <td className="py-3.5 px-3.5 text-white/50 font-mono text-xs">{token.created}</td>
                  <td className="py-3.5 px-3.5 text-white/50 font-mono text-xs">{token.lastUsed}</td>
                  <td className="py-3.5 px-3.5 text-right space-x-1.5">
                    <button
                      onClick={() => copyToClipboard(token.key)}
                      className="p-2 text-white/50 hover:text-indigo-400 hover:bg-white/5 rounded-xl transition-all"
                      title="Copy Full Token"
                    >
                      {copiedToken === token.key ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                    </button>
                    <button
                      onClick={() => deleteToken(token.key)}
                      className="p-2 text-white/50 hover:text-red-400 hover:bg-white/5 rounded-xl transition-all"
                      title="Revoke Token"
                    >
                      <Trash className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}

              {tokens.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center py-8 text-white/30">
                    No API tokens generated yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards List */}
        <div className="block md:hidden divide-y divide-white/5">
          {tokens.map(token => (
            <div key={token.key} className="py-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-white text-sm sm:text-base">{token.name}</span>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => copyToClipboard(token.key)}
                    className="p-2 text-white/50 hover:text-indigo-400 hover:bg-white/5 rounded-xl transition-all min-h-[44px] min-w-[44px] flex items-center justify-center"
                    title="Copy Full Token"
                  >
                    {copiedToken === token.key ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                  </button>
                  <button
                    onClick={() => deleteToken(token.key)}
                    className="p-2 text-white/50 hover:text-red-400 hover:bg-white/5 rounded-xl transition-all min-h-[44px] min-w-[44px] flex items-center justify-center"
                    title="Revoke Token"
                  >
                    <Trash className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="font-mono text-xs text-white/50 break-all">{token.key.substr(0, 14)}...</p>
              <div className="flex items-center justify-between text-xs text-white/40 font-mono">
                <span>Created: {token.created}</span>
                <span>Last Used: {token.lastUsed}</span>
              </div>
            </div>
          ))}

          {tokens.length === 0 && (
            <div className="text-center py-8 text-white/30 text-xs sm:text-sm">
              No API tokens generated yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
