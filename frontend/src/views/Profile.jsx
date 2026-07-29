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
        <h1 className="text-xl font-bold text-white">Profile Settings</h1>
        <p className="text-xs text-white/40">Manage your user details, roles, API credentials, and developer options.</p>
      </div>

      {/* Account Profile Card */}
      {user && (
        <div className="glass-card p-6 space-y-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50 border-b border-white/5 pb-2">Account Profile</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <p className="text-white/40 font-semibold uppercase tracking-wider text-[10px]">Email Address</p>
              <p className="text-sm font-medium text-white/95 mt-1">{user.email}</p>
            </div>
            <div>
              <p className="text-white/40 font-semibold uppercase tracking-wider text-[10px]">System Access Role</p>
              <p className="text-sm font-medium text-indigo-300 mt-1 capitalize">{user.role}</p>
            </div>
          </div>
        </div>
      )}

      {/* Developer Statistics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {[
          { label: 'Skills Created', val: skillsCreated, color: 'text-indigo-400' },
          { label: 'Draft Skills', val: draftSkills, color: 'text-amber-400' },
          { label: 'Published Skills', val: publishedSkills, color: 'text-sky-400' },
          { label: 'Approved Skills', val: approvedSkills, color: 'text-emerald-400' },
          { label: 'Total Executions', val: totalExecutions, color: 'text-purple-400' }
        ].map((stat, idx) => (
          <div key={idx} className="glass-card p-3.5 sm:p-4 flex flex-col justify-between">
            <span className="text-[9px] uppercase font-bold text-white/30 tracking-wider">{stat.label}</span>
            <span className={`text-xl sm:text-2xl font-bold font-mono mt-2 ${stat.color}`}>{stat.val}</span>
          </div>
        ))}
      </div>

      {/* Main Split: Activities & System Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Left: Recent Activity Feed */}
        <div className="glass-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center space-x-2 border-b border-white/5 pb-2">
            <Activity className="w-4 h-4 text-indigo-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50">Recent Activities feed</h2>
          </div>
          <div className="space-y-3.5">
            {recentActivities.map(act => (
              <div key={act.id} className="flex items-start justify-between text-xs gap-3">
                <div className="space-y-0.5">
                  <p className="font-semibold text-white/90">{act.name}</p>
                  <p className="text-[10px] text-white/40 font-mono break-all">{act.detail}</p>
                </div>
                <span className="text-[9px] text-white/20 font-mono self-start mt-0.5 flex-shrink-0">{act.date}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Right: System Information */}
        <div className="glass-card p-4 sm:p-5 space-y-4">
          <div className="flex items-center space-x-2 border-b border-white/5 pb-2">
            <Cpu className="w-4 h-4 text-indigo-400" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50">System Information</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
            <div>
              <p className="text-white/30 text-[9px] uppercase">Access Role</p>
              <p className="text-white/80 mt-0.5 capitalize">{user?.role || 'Developer'}</p>
            </div>
            <div>
              <p className="text-white/30 text-[9px] uppercase">Sandbox Status</p>
              <p className="text-emerald-400 mt-0.5">Active (AST + SQLite)</p>
            </div>
            <div>
              <p className="text-white/30 text-[9px] uppercase">Current Version</p>
              <p className="text-white/80 mt-0.5">v1.2.0</p>
            </div>
            <div>
              <p className="text-white/30 text-[9px] uppercase">Environment</p>
              <p className="text-indigo-400 mt-0.5 font-mono text-[10px] truncate max-w-full" title={API_BASE}>{API_BASE}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Access Tokens Table */}
      <div className="glass-card p-4 sm:p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-white/5 pb-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50">Personal Access Tokens</h2>
          <button
            onClick={generateToken}
            className="flex items-center space-x-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-[10px] font-semibold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Generate Token</span>
          </button>
        </div>
        <p className="text-xs text-white/40">Access tokens allow developers to integrate external services and register skills programmatically.</p>

        {newToken && (
          <div className="p-3 bg-indigo-950/20 border border-indigo-500/20 rounded-xl space-y-2 text-xs">
            <div className="flex items-center space-x-2 text-indigo-300">
              <Check className="w-4 h-4 flex-shrink-0" />
              <span className="font-semibold">Token Generated! Copy it now (it won't be shown again):</span>
            </div>
            <pre className="bg-black/40 p-2 rounded font-mono text-[10px] text-white overflow-x-auto select-all whitespace-pre-wrap break-all">
              {newToken}
            </pre>
          </div>
        )}

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/5 text-[9px] uppercase text-white/30">
                <th className="py-2.5 px-3">Token Name</th>
                <th className="py-2.5 px-3">Token Key</th>
                <th className="py-2.5 px-3">Created Date</th>
                <th className="py-2.5 px-3">Last Used</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-white/80">
              {tokens.map(token => (
                <tr key={token.key} className="hover:bg-white/[0.01]">
                  <td className="py-3 px-3 font-semibold text-white/90">{token.name}</td>
                  <td className="py-3 px-3 font-mono text-[10px] text-white/40">
                    {token.key.substr(0, 10)}*****************
                  </td>
                  <td className="py-3 px-3 text-white/40 font-mono text-[10px]">{token.created}</td>
                  <td className="py-3 px-3 text-white/40 font-mono text-[10px]">{token.lastUsed}</td>
                  <td className="py-3 px-3 text-right space-x-1">
                    <button
                      onClick={() => copyToClipboard(token.key)}
                      className="p-1.5 text-white/40 hover:text-indigo-400 hover:bg-white/5 rounded-lg transition-all"
                      title="Copy Full Token"
                    >
                      {copiedToken === token.key ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={() => deleteToken(token.key)}
                      className="p-1.5 text-white/40 hover:text-red-400 hover:bg-white/5 rounded-lg transition-all"
                      title="Revoke Token"
                    >
                      <Trash className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}

              {tokens.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center py-6 text-white/20">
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
            <div key={token.key} className="py-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white text-xs">{token.name}</span>
                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => copyToClipboard(token.key)}
                    className="p-1.5 text-white/40 hover:text-indigo-400 hover:bg-white/5 rounded-lg transition-all"
                    title="Copy Full Token"
                  >
                    {copiedToken === token.key ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    onClick={() => deleteToken(token.key)}
                    className="p-1.5 text-white/40 hover:text-red-400 hover:bg-white/5 rounded-lg transition-all"
                    title="Revoke Token"
                  >
                    <Trash className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <p className="font-mono text-[10px] text-white/40 break-all">{token.key.substr(0, 14)}...</p>
              <div className="flex items-center justify-between text-[10px] text-white/30 font-mono">
                <span>Created: {token.created}</span>
                <span>Last Used: {token.lastUsed}</span>
              </div>
            </div>
          ))}

          {tokens.length === 0 && (
            <div className="text-center py-6 text-white/20 text-xs">
              No API tokens generated yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
