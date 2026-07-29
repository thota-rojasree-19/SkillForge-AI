import React from 'react';
import { useApp } from '../context/AppContext';
import { History, CheckCircle, XCircle } from 'lucide-react';
import { formatLocalDateTime } from '../utils/date';

export const ExecutionHistory = () => {
  const { history } = useApp();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-white">Execution Audit Logs</h1>
        <p className="text-sm sm:text-base text-white/50 mt-1">Real-time tracking of sandbox performance, duration timings, output payloads, and exit statuses.</p>
      </div>

      <div className="glass-card overflow-hidden">
        {/* Desktop/Tablet Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/5 bg-slate-900/30 text-xs uppercase font-bold text-white/50 tracking-wider">
                <th className="p-4.5">Timestamp</th>
                <th className="p-4.5">Skill Version</th>
                <th className="p-4.5">Duration</th>
                <th className="p-4.5">Status</th>
                <th className="p-4.5">Input Parameters</th>
                <th className="p-4.5">Result Output</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-sm text-white/80">
              {history.map(log => (
                <tr key={log.id} className="hover:bg-white/5 transition-colors">
                  <td className="p-4.5 font-mono text-xs text-white/40">
                    {formatLocalDateTime(log.timestamp)}
                  </td>
                  <td className="p-4.5 font-bold text-white">
                    {log.skill_version_id}
                  </td>
                  <td className="p-4.5 font-mono text-xs sm:text-sm text-indigo-300 font-semibold">
                    {log.execution_time_ms.toFixed(2)}ms
                  </td>
                  <td className="p-4.5">
                    <span className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                      log.status === 'success'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-red-500/10 text-red-400 border-red-500/20'
                    }`}>
                      {log.status === 'success' ? (
                        <CheckCircle className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      <span>{log.status}</span>
                    </span>
                    {log.steps && log.steps.length > 0 && (
                      <div className="mt-2 space-y-1 text-xs text-white/50 font-mono">
                        {log.steps.map(step => (
                          <div key={step.id} className="flex items-center space-x-1.5">
                            <span className={step.status === 'success' ? 'text-emerald-400' : 'text-rose-400'}>
                              {step.status === 'success' ? '✓' : '✗'}
                            </span>
                            <span>{step.step_name}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="p-4.5 max-w-xs truncate font-mono text-xs text-white/60">
                    {JSON.stringify(log.inputs)}
                  </td>
                  <td className="p-4.5 max-w-xs truncate font-mono text-xs text-emerald-300">
                    {JSON.stringify(log.outputs || log.error_message)}
                  </td>
                </tr>
              ))}

              {history.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-white/40">
                    <div className="flex flex-col items-center justify-center space-y-2">
                      <History className="w-10 h-10 text-white/10" />
                      <p className="text-sm font-bold">No executions recorded</p>
                      <p className="text-xs text-white/30">Run dry runs or talk with the agent to populate logs.</p>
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
            <div key={log.id} className="p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs text-white/40">
                  {formatLocalDateTime(log.timestamp)}
                </span>
                <span className={`inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                  log.status === 'success'
                    ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                    : 'bg-red-500/10 text-red-400 border-red-500/20'
                }`}>
                  {log.status === 'success' ? (
                    <CheckCircle className="w-3.5 h-3.5" />
                  ) : (
                    <XCircle className="w-3.5 h-3.5" />
                  )}
                  <span>{log.status}</span>
                </span>
              </div>

              <div className="flex items-center justify-between text-sm sm:text-base">
                <span className="font-bold text-white">{log.skill_version_id}</span>
                <span className="font-mono text-xs sm:text-sm text-indigo-300 font-semibold">{log.execution_time_ms.toFixed(2)}ms</span>
              </div>

              {log.steps && log.steps.length > 0 && (
                <div className="space-y-1 text-xs text-white/60 font-mono bg-white/[0.02] p-3 rounded-xl border border-white/5">
                  {log.steps.map(step => (
                    <div key={step.id} className="flex items-center space-x-1.5">
                      <span className={step.status === 'success' ? 'text-emerald-400' : 'text-rose-400'}>
                        {step.status === 'success' ? '✓' : '✗'}
                      </span>
                      <span>{step.step_name}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-1.5">
                <span className="text-xs uppercase font-semibold text-white/40 block">Inputs</span>
                <pre className="p-3 bg-black/40 border border-white/5 rounded-xl font-mono text-xs text-white/70 whitespace-pre-wrap break-all leading-relaxed">
                  {JSON.stringify(log.inputs, null, 2)}
                </pre>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs uppercase font-semibold text-white/40 block">Outputs</span>
                <pre className="p-3 bg-emerald-950/20 border border-emerald-500/10 rounded-xl font-mono text-xs text-emerald-300 whitespace-pre-wrap break-all leading-relaxed">
                  {JSON.stringify(log.outputs || log.error_message, null, 2)}
                </pre>
              </div>
            </div>
          ))}

          {history.length === 0 && (
            <div className="p-10 text-center text-white/40 flex flex-col items-center justify-center space-y-2">
              <History className="w-10 h-10 text-white/10" />
              <p className="text-sm font-bold">No executions recorded</p>
              <p className="text-xs text-white/30">Run dry runs or talk with the agent to populate logs.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
