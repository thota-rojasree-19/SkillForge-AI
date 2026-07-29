import React from 'react';
import { useApp } from '../context/AppContext';
import { Library, Code, Binary, Info } from 'lucide-react';

export const ToolLibrary = () => {
  const { registryTools, user } = useApp();

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center space-x-3">
          <Library className="w-7 h-7 text-indigo-400" />
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Tool Library</h1>
        </div>
        <p className="text-sm sm:text-base text-white/50 mt-1">
          Explore the bounded system tools available inside the agent orchestrator sandbox.
        </p>
      </div>

      <div className="glass-card p-4 sm:p-4.5 flex items-center space-x-3.5 border border-indigo-500/20 bg-indigo-950/20">
        <Info className="w-5 h-5 text-indigo-400 flex-shrink-0" />
        <p className="text-sm sm:text-base text-white/80 leading-relaxed">
          {user?.role === 'admin' ? (
            <>
              <strong className="text-indigo-300 font-semibold">Administrator Workspace:</strong> You can view, review, approve, and execute all approved skills across all users.
            </>
          ) : (
            <>
              <strong className="text-indigo-300 font-semibold">Workspace Notice:</strong> Only skills created and approved for the currently logged-in user are available for execution.
            </>
          )}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {registryTools.map((tool) => (
          <div key={tool.name} className="glass-card p-5 sm:p-7 space-y-5 border border-white/5 bg-slate-900/30 rounded-2xl">
            <div className="border-b border-white/5 pb-3">
              <h2 className="text-lg sm:text-xl font-bold text-white flex items-center space-x-2.5">
                <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 flex-shrink-0" />
                <span>{tool.name}</span>
              </h2>
              <p className="text-xs sm:text-sm text-white/50 mt-1 leading-relaxed">{tool.description}</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-2">
                <div className="flex items-center space-x-2 text-indigo-300">
                  <Code className="w-4 h-4 flex-shrink-0" />
                  <span className="text-xs sm:text-sm uppercase font-bold tracking-wider">JSON Input Schema</span>
                </div>
                <pre className="bg-black/40 border border-white/5 p-3.5 rounded-xl font-mono text-xs sm:text-sm text-white/80 overflow-x-auto max-h-56 whitespace-pre-wrap break-all leading-relaxed">
                  {JSON.stringify(tool.input_schema, null, 2)}
                </pre>
              </div>

              <div className="space-y-2">
                <div className="flex items-center space-x-2 text-emerald-300">
                  <Binary className="w-4 h-4 flex-shrink-0" />
                  <span className="text-xs sm:text-sm uppercase font-bold tracking-wider">JSON Output Schema</span>
                </div>
                <pre className="bg-black/40 border border-white/5 p-3.5 rounded-xl font-mono text-xs sm:text-sm text-white/80 overflow-x-auto max-h-56 whitespace-pre-wrap break-all leading-relaxed">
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
