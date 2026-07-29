import React from 'react';
import { useApp } from '../context/AppContext';
import { History, CheckCircle, XCircle } from 'lucide-react';
import { formatLocalDateTime } from '../utils/date';

export const ExecutionHistory = () => {
  const { history } = useApp();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-white">Execution Audit Logs</h1>
        <p className="text-xs text-white/40">Real-time tracking of sandbox performance, duration timings, output payloads, and exit statuses.</p>
      </div>

      <div className="glass-card overflow-hidden">
        {/* Desktop/Tablet Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/5 bg-slate-900/30 text-[10px] uppercase font-semibold text-white/40 tracking-wider">
                <th className="p-4">Timestamp</th>
                <th className="p-4">Skill Version</th>
                <th className="p-4">Duration</th>
                <th className="p-4">Status</th>
                <th className="p-4">Input Parameters</th>
                <th className="p-4">Result Output</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs text-white/80">
              {history.map(log => (
                <tr key={log.id} className="hover:bg-white/5 transition-colors">
                  <td className="p-4 font-mono text-[10px] text-white/40">
                    {formatLocalDateTime(log.timestamp)}
                  </td>
                  <td className="p-4 font-semibold">
                    {log.skill_version_id}
                  </td>
                  <td className="p-4 font-mono text-[11px] text-indigo-300">
                    {log.execution_time_ms.toFixed(2)}ms
                  </td>
                  <td className="p-4">
                    <span className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                      log.status === 'success'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-red-500/10 text-red-400 border-red-500/20'
                    }`}>
                      {log.status === 'success' ? (
                        <CheckCircle className="w-3 h-3" />
                      ) : (
                        <XCircle className="w-3 h-3" />
                      )}
                      <span>{log.status}</span>
                    </span>
                    {log.steps && log.steps.length > 0 && (
                      <div className="mt-1.5 space-y-0.5 text-[8px] text-white/40 font-mono">
                        {log.steps.map(step => (
                          <div key={step.id} className="flex items-center space-x-1">
                            <span className={step.status === 'success' ? 'text-emerald-400' : 'text-rose-400'}>
                              {step.status === 'success' ? '✓' : '✗'}
                            </span>
                            <span>{step.step_name}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="p-4 max-w-xs truncate font-mono text-[10px] text-white/50">
                    {JSON.stringify(log.inputs)}
                  </td>
                  <td className="p-4 max-w-xs truncate font-mono text-[10px] text-emerald-300">
                    {JSON.stringify(log.outputs || log.error_message)}
                  </td>
                </tr>
              ))}

              {history.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-white/30">
                    <div className="flex flex-col items-center justify-center">
                      <History className="w-8 h-8 text-white/10 mb-2" />
                      <p className="text-xs font-semibold">No executions recorded</p>
                      <p className="text-[10px] text-white/20 mt-0.5">Run dry runs or talk with the agent to populate logs.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Mobile Cards List */}
        <div className="block md:hidden divide-y divide-white/5">
          {history.map(log => (
            <div key={log.id} className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] text-white/40">
                  {formatLocalDateTime(log.timestamp)}
                </span>
                <span className={`inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                  log.status === 'success'
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                    : 'bg-red-500/10 text-red-400 border-red-500/20'
                }`}>
                  {log.status === 'success' ? (
                    <CheckCircle className="w-3 h-3" />
                  ) : (
                    <XCircle className="w-3 h-3" />
                  )}
                  <span>{log.status}</span>
                </span>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">{log.skill_version_id}</span>
                <span className="font-mono text-[11px] text-indigo-300">{log.execution_time_ms.toFixed(2)}ms</span>
              </div>

              {log.steps && log.steps.length > 0 && (
                <div className="space-y-0.5 text-[9px] text-white/50 font-mono bg-white/[0.02] p-2 rounded-lg border border-white/5">
                  {log.steps.map(step => (
                    <div key={step.id} className="flex items-center space-x-1">
                      <span className={step.status === 'success' ? 'text-emerald-400' : 'text-rose-400'}>
                        {step.status === 'success' ? '✓' : '✗'}
                      </span>
                      <span>{step.step_name}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-1">
                <span className="text-[9px] uppercase font-semibold text-white/30 block">Inputs</span>
                <pre className="p-2 bg-black/40 border border-white/5 rounded-lg font-mono text-[10px] text-white/60 whitespace-pre-wrap break-all">
                  {JSON.stringify(log.inputs, null, 2)}
                </pre>
              </div>

              <div className="space-y-1">
                <span className="text-[9px] uppercase font-semibold text-white/30 block">Outputs</span>
                <pre className="p-2 bg-emerald-950/20 border border-emerald-500/10 rounded-lg font-mono text-[10px] text-emerald-300 whitespace-pre-wrap break-all">
                  {JSON.stringify(log.outputs || log.error_message, null, 2)}
                </pre>
              </div>
            </div>
          ))}

          {history.length === 0 && (
            <div className="p-8 text-center text-white/30 flex flex-col items-center justify-center">
              <History className="w-8 h-8 text-white/10 mb-2" />
              <p className="text-xs font-semibold">No executions recorded</p>
              <p className="text-[10px] text-white/20 mt-0.5">Run dry runs or talk with the agent to populate logs.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
