import React from 'react';
import { useApp } from '../context/AppContext';
import { Library, Code, Binary, Info } from 'lucide-react';

export const ToolLibrary = () => {
  const { registryTools, user } = useApp();

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center space-x-3">
          <Library className="w-6 h-6 text-indigo-400" />
          <h1 className="text-xl font-bold text-white">Tool Library</h1>
        </div>
        <p className="text-xs text-white/40 mt-1">
          Explore the bounded system tools available inside the agent orchestrator sandbox.
        </p>
      </div>

      <div className="glass-card p-3 px-4 flex items-center space-x-3 border border-indigo-500/20 bg-indigo-950/20">
        <Info className="w-4 h-4 text-indigo-400 flex-shrink-0" />
        <p className="text-xs text-white/70">
          {user?.role === 'admin' ? (
            <>
              <strong className="text-indigo-300">Administrator Workspace:</strong> You can view, review, approve, and execute all approved skills across all users.
            </>
          ) : (
            <>
              <strong className="text-indigo-300">Workspace Notice:</strong> Only skills created and approved for the currently logged-in user are available for execution.
            </>
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {registryTools.map((tool) => (
          <div key={tool.name} className="glass-card p-4 sm:p-6 space-y-4 border border-white/5 bg-slate-900/30 rounded-2xl">
            <div className="border-b border-white/5 pb-3">
              <h2 className="text-base font-bold text-white flex items-center space-x-2">
                <span className="w-2 h-2 rounded-full bg-indigo-500 flex-shrink-0" />
                <span>{tool.name}</span>
              </h2>
              <p className="text-xs text-white/50 mt-1">{tool.description}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="flex items-center space-x-1.5 text-indigo-300">
                  <Code className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="text-[10px] uppercase font-semibold tracking-wider">JSON Input Schema</span>
                </div>
                <pre className="bg-black/40 border border-white/5 p-3 rounded-lg font-mono text-[10px] text-white/70 overflow-x-auto max-h-48 whitespace-pre-wrap break-all">
                  {JSON.stringify(tool.input_schema, null, 2)}
                </pre>
              </div>

              <div className="space-y-2">
                <div className="flex items-center space-x-1.5 text-emerald-300">
                  <Binary className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="text-[10px] uppercase font-semibold tracking-wider">JSON Output Schema</span>
                </div>
                <pre className="bg-black/40 border border-white/5 p-3 rounded-lg font-mono text-[10px] text-white/70 overflow-x-auto max-h-48 whitespace-pre-wrap break-all">
                  {JSON.stringify(tool.output_schema, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
