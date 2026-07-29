import React from 'react';
import { useApp } from '../context/AppContext';
import { ShieldCheck, Eye, ThumbsUp, ThumbsDown } from 'lucide-react';

export const ApprovalQueue = ({ onSelectSkill }) => {
  const { skills, submitApproval } = useApp();

  const pendingSkills = skills.filter(s => ['Pending', 'Testing'].includes(s.status));

  const handleAction = async (skill, action) => {
    const latestVersion = skill.versions?.[skill.versions.length - 1];
    if (!latestVersion) return;
    const status = action === 'approve' ? 'approved' : 'rejected';
    await submitApproval(latestVersion.id, status, `Admin ${action} decision`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Administrator Review Board</h1>
        <p className="text-sm sm:text-base text-white/50 mt-1">Review, execute in dry-runs, and approve pending skill codes before public agent publication.</p>
      </div>

      <div className="glass-card overflow-hidden">
        <div className="h-14 border-b border-white/5 px-5 flex items-center justify-between bg-slate-900/30">
          <div className="flex items-center space-x-2.5">
            <ShieldCheck className="w-5 h-5 text-purple-400" />
            <span className="text-sm font-bold uppercase tracking-wider text-white/70">Pending Review Queue</span>
          </div>
          <span className="text-xs text-white/40 font-mono">{pendingSkills.length} requests pending</span>
        </div>

        <div className="divide-y divide-white/5">
          {pendingSkills.map(skill => (
            <div key={skill.id} className="p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="space-y-1.5">
                <div className="flex items-center space-x-2.5">
                  <span className="font-bold text-base sm:text-lg text-white">{skill.name}</span>
                  <span className="text-xs bg-purple-500/20 text-purple-400 border border-purple-500/20 px-2.5 py-0.5 rounded-full font-mono font-bold">
                    PENDING
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-white/50 leading-relaxed">{skill.description}</p>
                <div className="flex flex-wrap items-center gap-3.5 pt-1 text-xs text-white/40 font-mono">
                  <span>Author: developer@aggroso.com</span>
                  <span>Version: {skill.versions?.[skill.versions.length - 1]?.version || '1.0.0'}</span>
                  <span>Allowed Tools: {(() => {
                    const ver = skill.versions?.[skill.versions.length - 1];
                    if (!ver) return "None";
                    try {
                      const tools = ver.allowed_tools
                        ? (typeof ver.allowed_tools === 'string' ? JSON.parse(ver.allowed_tools) : ver.allowed_tools)
                        : ["Calculator"];
                      return tools.join(", ");
                    } catch (e) {
                      return "Calculator";
                    }
                  })()}</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
                <button
                  onClick={() => onSelectSkill(skill)}
                  className="px-4 py-2.5 bg-white/5 hover:bg-white/10 text-white/80 rounded-xl text-sm font-semibold transition-colors flex items-center space-x-2 flex-1 sm:flex-initial justify-center min-h-[44px]"
                  title="Inspect Code"
                >
                  <Eye className="w-4 h-4" />
                  <span>Inspect</span>
                </button>
                <button
                  onClick={() => handleAction(skill, 'approve')}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-semibold transition-colors flex items-center space-x-2 flex-1 sm:flex-initial justify-center min-h-[44px]"
                  title="Approve & Publish"
                >
                  <ThumbsUp className="w-4 h-4" />
                  <span>Approve</span>
                </button>
                <button
                  onClick={() => handleAction(skill, 'reject')}
                  className="px-4 py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-xl text-sm font-semibold transition-colors flex items-center space-x-2 flex-1 sm:flex-initial justify-center min-h-[44px]"
                  title="Reject to Draft"
                >
                  <ThumbsDown className="w-4 h-4" />
                  <span>Reject</span>
                </button>
              </div>
            </div>
          ))}

          {pendingSkills.length === 0 && (
            <div className="p-10 text-center text-white/40 flex flex-col items-center justify-center space-y-2">
              <ShieldCheck className="w-10 h-10 text-white/10" />
              <p className="text-sm font-bold">No pending requests</p>
              <p className="text-xs text-white/30">All skill updates have been evaluated.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
