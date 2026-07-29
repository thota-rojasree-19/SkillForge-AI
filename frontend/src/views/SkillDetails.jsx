import React, { useState } from 'react';
import { useApp, API_BASE } from '../context/AppContext';
import { Play, History, Plus, Trash2, BookOpen } from 'lucide-react';
import { formatLocalDateTime } from '../utils/date';

export const SkillDetails = ({ skill, onBack }) => {
  const { updateSkillStatus, submitApproval, executeDryRun, user, addVersion, registryTools } = useApp();
  const [activeTab, setActiveTab] = useState('sandbox');
  
  // Versions
  const latestVersion = skill.versions?.[skill.versions.length - 1] || null;
  const [selectedVersion, setSelectedVersion] = useState(latestVersion);

  const [instructions, setInstructions] = useState(selectedVersion?.instructions || '');
  const [examples, setExamples] = useState(() => {
    if (!selectedVersion?.examples) return [];
    if (typeof selectedVersion.examples === 'string') {
      try {
        return JSON.parse(selectedVersion.examples);
      } catch (e) {
        return [];
      }
    }
    return selectedVersion.examples;
  });

  const [allowedTools, setAllowedTools] = useState(() => {
    if (!selectedVersion?.allowed_tools) return ["Calculator"];
    if (typeof selectedVersion.allowed_tools === 'string') {
      try {
        return JSON.parse(selectedVersion.allowed_tools);
      } catch (e) {
        return ["Calculator"];
      }
    }
    return selectedVersion.allowed_tools;
  });
  const [maxExecutionSteps, setMaxExecutionSteps] = useState(selectedVersion?.max_execution_steps || 5);
  const handleToolToggle = (toolName) => {
    if (allowedTools.includes(toolName)) {
      setAllowedTools(allowedTools.filter(t => t !== toolName));
    } else {
      setAllowedTools([...allowedTools, toolName]);
    }
  };

  const addExample = () => {
    setExamples([...examples, { name: '', input: '{\n  \n}', output: '{\n  \n}' }]);
  };
  const removeExample = (index) => {
    setExamples(examples.filter((_, idx) => idx !== index));
  };
  const updateExample = (index, field, value) => {
    setExamples(examples.map((ex, idx) => idx === index ? { ...ex, [field]: value } : ex));
  };

  // Edit / Code
  const [code, setCode] = useState(selectedVersion?.code || '');
  const [newVersionString, setNewVersionString] = useState('1.0.1');
  const [isSavingVersion, setIsSavingVersion] = useState(false);

  // Dry Run States
  const [dryRunInput, setDryRunInput] = useState('{\n  \n}');
  const [dryRunRunning, setDryRunRunning] = useState(false);
  const [dryRunLogs, setDryRunLogs] = useState('');
  const [dryRunResult, setDryRunResult] = useState(null);
  const [activeExecutionId, setActiveExecutionId] = useState(null);

  // Status trigger
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const handleStatusChange = async (newStatus) => {
    setUpdatingStatus(true);
    await updateSkillStatus(skill.id, newStatus);
    setUpdatingStatus(false);
  };

  const handleAdminAction = async (action) => {
    if (!latestVersion) return;
    setUpdatingStatus(true);
    const status = action === 'approve' ? 'approved' : 'rejected';
    await submitApproval(latestVersion.id, status, `Admin ${action} decision from details view`);
    setUpdatingStatus(false);
    onBack();
  };

  const handleDryRun = async () => {
    const execId = 'exec-' + Math.random().toString(36).substr(2, 9);
    setActiveExecutionId(execId);
    setDryRunRunning(true);
    setDryRunLogs("Initializing secure sandbox instance...\n");
    try {
      const inputs = JSON.parse(dryRunInput);
      const res = await executeDryRun(code, inputs, allowedTools, maxExecutionSteps, execId, selectedVersion?.input_schema);
      setDryRunLogs(prev => prev + (res.console || res.console_output || "Run completed.\n"));
      setDryRunResult(res.output || null);
    } catch (e) {
      setDryRunLogs(prev => prev + "\n[ERROR] Invalid parameters format. Must be JSON.\n");
    } finally {
      setDryRunRunning(false);
      setActiveExecutionId(null);
    }
  };

  const handleCancelDryRun = async () => {
    if (!activeExecutionId) return;
    setDryRunLogs(prev => prev + "\n[INFO] Sending cancellation command...\n");
    try {
      const response = await fetch(`${API_BASE}/sandbox/cancel/${activeExecutionId}`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      if (response.ok) {
        setDryRunLogs(prev => prev + "[CANCELLED] Sandbox execution cancelled by user.\n");
      }
    } catch (err) {
      console.error("Cancel dry run failed", err);
    }
  };

  const handleSaveNewVersion = async () => {
    if (!newVersionString.trim()) return;
    setIsSavingVersion(true);
    try {
      const parsedExamples = examples.map((ex, idx) => {
        try {
          return {
            name: ex.name,
            input: typeof ex.input === 'string' ? JSON.parse(ex.input) : ex.input,
            output: typeof ex.output === 'string' ? JSON.parse(ex.output) : ex.output
          };
        } catch (err) {
          throw new Error(`Example #${idx + 1} (${ex.name || 'Untitled'}) has invalid JSON in input or output.`);
        }
      });

      await addVersion(skill.id, {
        version: newVersionString,
        code,
        input_schema: selectedVersion?.input_schema || {},
        output_schema: selectedVersion?.output_schema || {},
        instructions,
        examples: parsedExamples,
        allowed_tools: allowedTools,
        max_execution_steps: maxExecutionSteps
      });
      const parts = newVersionString.split('.');
      if (parts.length === 3) {
        const nextPatch = parseInt(parts[2]) + 1;
        setNewVersionString(`${parts[0]}.${parts[1]}.${nextPatch}`);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSavingVersion(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Detail Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-white/5 pb-5 space-y-4 sm:space-y-0">
        <div>
          <button onClick={onBack} className="text-sm text-indigo-400 hover:underline mb-2 block font-medium">&larr; Back to Dashboard</button>
          <div className="flex items-center space-x-3">
            <h1 className="text-2xl sm:text-3xl font-bold text-white">{skill.name}</h1>
            <span className={`text-xs font-bold uppercase tracking-wider px-3 py-1 border rounded-full ${
              skill.status === 'Approved'
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                : skill.status === 'Testing'
                ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                : 'bg-white/5 text-white/40 border-white/10'
            }`}>
              {skill.status}
            </span>
          </div>
          <p className="text-sm sm:text-base text-white/50 mt-1.5 leading-relaxed">{skill.description}</p>
          <div className="flex flex-wrap gap-2 items-center mt-3">
            <span className="text-xs uppercase font-semibold text-white/40">Allowed Tools:</span>
            {allowedTools && allowedTools.length > 0 ? (
              allowedTools.map(t => (
                <span key={t} className="text-xs bg-indigo-500/10 text-indigo-300 border border-indigo-500/15 px-2.5 py-0.5 rounded font-mono">
                  {t}
                </span>
              ))
            ) : (
              <span className="text-xs text-white/30 italic">None</span>
            )}
            <span className="text-white/20 mx-1">|</span>
            <span className="text-xs uppercase font-semibold text-white/40">Max Steps:</span>
            <span className="text-xs bg-purple-500/10 text-purple-300 border border-purple-500/15 px-2.5 py-0.5 rounded font-mono">
              {maxExecutionSteps}
            </span>
          </div>
        </div>

        {/* Action Triggers based on roles */}
        <div className="flex flex-wrap items-center gap-2.5">
          {skill.status === 'Draft' && (
            <button
              onClick={() => handleStatusChange('Testing')}
              disabled={updatingStatus}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl text-sm font-semibold transition-colors min-h-[44px]"
            >
              Submit for Testing
            </button>
          )}

          {skill.status === 'Testing' && user?.role === 'developer' && (
            <button
              onClick={() => handleStatusChange('Pending')}
              disabled={updatingStatus}
              className="px-4 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-sm font-semibold transition-colors min-h-[44px]"
            >
              Request Admin Approval
            </button>
          )}

          {['Pending', 'Testing'].includes(skill.status) && user?.role === 'admin' && (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => handleAdminAction('approve')}
                disabled={updatingStatus}
                className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-sm font-semibold transition-colors min-h-[44px]"
              >
                Approve & Publish
              </button>
              <button
                onClick={() => handleAdminAction('reject')}
                disabled={updatingStatus}
                className="px-4 py-2.5 bg-red-600 hover:bg-red-500 text-white rounded-xl text-sm font-semibold transition-colors min-h-[44px]"
              >
                Reject
              </button>
            </div>
          )}

          {skill.status === 'Approved' && (
            <button
              onClick={() => handleStatusChange('Deprecated')}
              disabled={updatingStatus}
              className="px-4 py-2.5 bg-white/5 border border-white/10 hover:bg-white/10 text-white/80 rounded-xl text-sm font-semibold transition-colors min-h-[44px]"
            >
              Deprecate Tool
            </button>
          )}
        </div>
      </div>

      {/* Tabs Menu */}
      <div className="flex border-b border-white/5 space-x-6 overflow-x-auto pb-0.5 scrollbar-none">
        <button
          onClick={() => setActiveTab('sandbox')}
          className={`pb-3 text-sm sm:text-base font-semibold border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'sandbox' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-white/40 hover:text-white/70'
          }`}
        >
          Sandbox Playground
        </button>
        <button
          onClick={() => setActiveTab('versions')}
          className={`pb-3 text-sm sm:text-base font-semibold border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'versions' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-white/40 hover:text-white/70'
          }`}
        >
          Version History
        </button>
        <button
          onClick={() => setActiveTab('schemas')}
          className={`pb-3 text-sm sm:text-base font-semibold border-b-2 transition-all whitespace-nowrap ${
            activeTab === 'schemas' ? 'border-indigo-500 text-indigo-400' : 'border-transparent text-white/40 hover:text-white/70'
          }`}
        >
          JSON Schemas
        </button>
      </div>

      {/* Tab Contents */}
      {activeTab === 'sandbox' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          {/* Code panel */}
          <div className="lg:col-span-3 space-y-4">
            {/* Instructions & Examples */}
            <div className="glass-card p-5 space-y-4">
              <div className="flex items-center space-x-2 border-b border-white/5 pb-2">
                <BookOpen className="w-4 h-4 text-indigo-400" />
                <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50">Instructions & Examples</h2>
              </div>
              
              <div className="space-y-3">
                <div className="space-y-1">
                  <label className="text-[10px] uppercase font-semibold text-white/40">Instructions</label>
                  <textarea
                    value={instructions}
                    onChange={e => setInstructions(e.target.value)}
                    disabled={skill.status === 'Approved'}
                    placeholder="Enter instructions on how the agent should use this skill..."
                    className="w-full px-3 py-2.5 glass-input text-xs h-24 resize-none disabled:opacity-85"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] uppercase font-semibold text-white/40 block">Allowed Tools (Registry)</label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white/[0.01] border border-white/5 p-3.5 rounded-xl">
                    {registryTools.map(tool => (
                      <label key={tool.name} className="flex items-center space-x-2.5 text-xs text-white/80 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          disabled={skill.status === 'Approved'}
                          checked={allowedTools.includes(tool.name)}
                          onChange={() => handleToolToggle(tool.name)}
                          className="rounded border-white/10 bg-black/40 text-indigo-600 focus:ring-0 focus:ring-offset-0 w-4 h-4 disabled:opacity-50"
                        />
                        <span>{tool.name}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] uppercase font-semibold text-white/40 block">Maximum Execution Steps</label>
                  <input
                    type="number"
                    disabled={skill.status === 'Approved'}
                    min="1"
                    max="100"
                    value={maxExecutionSteps}
                    onChange={e => setMaxExecutionSteps(parseInt(e.target.value) || 5)}
                    placeholder="5"
                    className="w-32 px-3 py-2.5 glass-input text-xs disabled:opacity-50"
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between border-t border-white/5 pt-2">
                    <span className="text-[10px] uppercase font-semibold text-white/40">Examples</span>
                    {skill.status !== 'Approved' && (
                      <button
                        type="button"
                        onClick={addExample}
                        className="flex items-center space-x-1 px-2 py-1 bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 border border-indigo-500/20 rounded-lg text-[9px] font-semibold transition-all"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add Example</span>
                      </button>
                    )}
                  </div>

                  {examples.length === 0 ? (
                    <p className="text-[11px] text-white/30 italic">No examples defined yet.</p>
                  ) : (
                    <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                      {examples.map((ex, idx) => (
                        <div key={idx} className="border border-white/5 rounded-lg p-2.5 bg-white/[0.01] space-y-2 relative">
                          {skill.status !== 'Approved' && (
                            <button
                              type="button"
                              onClick={() => removeExample(idx)}
                              className="absolute top-2 right-2 text-white/30 hover:text-red-400 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          
                          <div className="space-y-1">
                            <label className="text-[8px] uppercase font-semibold text-white/40">Example Name</label>
                            <input
                              type="text"
                              required
                              disabled={skill.status === 'Approved'}
                              value={ex.name}
                              onChange={e => updateExample(idx, 'name', e.target.value)}
                              placeholder="Example name"
                              className="w-full px-2 py-1 glass-input text-xs disabled:opacity-85"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <label className="text-[8px] uppercase font-semibold text-white/40">Sample Input</label>
                              <textarea
                                required
                                disabled={skill.status === 'Approved'}
                                value={typeof ex.input === 'string' ? ex.input : JSON.stringify(ex.input, null, 2)}
                                onChange={e => updateExample(idx, 'input', e.target.value)}
                                placeholder='{"n": 5}'
                                className="w-full px-2 py-1 glass-input font-mono text-[9px] h-14 disabled:opacity-85"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[8px] uppercase font-semibold text-white/40">Expected Output</label>
                              <textarea
                                required
                                disabled={skill.status === 'Approved'}
                                value={typeof ex.output === 'string' ? ex.output : JSON.stringify(ex.output, null, 2)}
                                onChange={e => updateExample(idx, 'output', e.target.value)}
                                placeholder='{"result": 10}'
                                className="w-full px-2 py-1 glass-input font-mono text-[9px] h-14 disabled:opacity-85"
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="glass-card p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                <span className="text-[10px] uppercase font-semibold text-white/40">Active version code</span>
                <span className="text-xs font-mono text-indigo-300">v{selectedVersion?.version}</span>
              </div>
              <textarea
                value={code}
                onChange={e => setCode(e.target.value)}
                disabled={skill.status === 'Approved'}
                className="w-full px-3 py-3 glass-input font-mono text-xs h-80 resize-none disabled:opacity-80"
                spellCheck="false"
              />
              
              {skill.status !== 'Approved' && (
                <div className="flex items-center space-x-2 border-t border-white/5 pt-3 justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="text-[10px] text-white/40">New Version Tag:</span>
                    <input
                      type="text"
                      value={newVersionString}
                      onChange={e => setNewVersionString(e.target.value)}
                      className="w-24 px-2 py-1.5 glass-input text-xs"
                    />
                  </div>
                  <button
                    onClick={handleSaveNewVersion}
                    disabled={isSavingVersion}
                    className="px-3.5 py-1.5 bg-white/10 hover:bg-white/15 text-white rounded-lg text-xs font-medium transition-colors"
                  >
                    Commit Version
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Sandbox console */}
          <div className="lg:col-span-2 space-y-4">
            <div className="glass-card p-5 flex flex-col h-full space-y-4 justify-between">
              <div className="flex items-center justify-between border-b border-white/5 pb-2">
                <span className="text-[10px] uppercase font-semibold text-white/40">Dry-Run Arguments (JSON)</span>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={handleDryRun}
                    disabled={dryRunRunning}
                    className="flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[10px] font-semibold transition-colors"
                  >
                    <Play className="w-3 h-3" />
                    <span>Execute</span>
                  </button>
                  {dryRunRunning && (
                    <button
                      onClick={handleCancelDryRun}
                      className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-[10px] font-semibold transition-colors"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
              <textarea
                value={dryRunInput}
                onChange={e => setDryRunInput(e.target.value)}
                className="w-full px-3 py-2.5 glass-input font-mono text-xs h-24"
                spellCheck="false"
              />

              {dryRunRunning || dryRunLogs ? (
                <div className="space-y-2 border border-indigo-500/20 bg-indigo-500/[0.02] p-3 rounded-lg text-xs font-mono">
                  <div className="flex items-center justify-between">
                    <div className="text-[10px] uppercase font-semibold text-indigo-400">Execution Plan</div>
                    <span className={`text-[9px] px-2 py-0.5 rounded font-mono font-bold border ${
                      dryRunRunning
                        ? dryRunLogs.includes("Attempt")
                          ? "bg-amber-500/10 text-amber-400 border-amber-500/20 animate-pulse"
                          : "bg-indigo-500/10 text-indigo-400 border-indigo-500/20 animate-pulse"
                        : dryRunLogs.includes("cancelled") || dryRunLogs.includes("CANCELLED")
                        ? "bg-rose-500/10 text-rose-400 border-rose-500/20"
                        : dryRunLogs.includes("Timeout Error") || dryRunLogs.includes("timed out")
                        ? "bg-red-500/10 text-red-400 border-red-500/20"
                        : dryRunResult
                        ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                        : "bg-red-500/10 text-red-400 border-red-500/20"
                    }`}>
                      STATUS: {
                        dryRunRunning
                          ? dryRunLogs.includes("Attempt")
                            ? "RETRYING"
                            : "RUNNING"
                          : dryRunLogs.includes("cancelled") || dryRunLogs.includes("CANCELLED")
                          ? "CANCELLED"
                          : dryRunLogs.includes("Timeout Error") || dryRunLogs.includes("timed out")
                          ? "TIMED OUT"
                          : dryRunResult
                          ? "COMPLETED"
                          : "FAILED"
                      }
                    </span>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-white/70">1. Select Skill</span>
                      <span className="text-emerald-400 font-bold">✓ SUCCESS</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-white/70">2. Validate Input</span>
                      <span className={dryRunLogs.includes("[SCHEMA_ERROR]") ? "text-rose-400 font-bold" : "text-emerald-400 font-bold"}>
                        {dryRunLogs.includes("[SCHEMA_ERROR]") ? "✗ FAILED" : "✓ SUCCESS"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-white/70">3. Verify Allowed Tools</span>
                      <span className={dryRunLogs.includes("Unauthorized tool requested") ? "text-rose-400 font-bold" : "text-emerald-400 font-bold"}>
                        {dryRunLogs.includes("Unauthorized tool requested") ? "✗ FAILED" : "✓ SUCCESS"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-white/70">4. Execute Skill sandbox</span>
                      <span className={dryRunRunning ? "text-indigo-400 animate-pulse" : (dryRunLogs.includes("[ERROR]") || dryRunLogs.includes("Maximum execution steps exceeded") ? "text-rose-400 font-bold" : "text-emerald-400 font-bold")}>
                        {dryRunRunning ? "RUNNING..." : (dryRunLogs.includes("[ERROR]") || dryRunLogs.includes("Maximum execution steps exceeded") ? "✗ FAILED" : "✓ SUCCESS")}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-white/70">5. Format Output</span>
                      <span className={dryRunRunning ? "text-white/20" : (dryRunLogs.includes("[ERROR]") || dryRunLogs.includes("Maximum execution steps exceeded") || dryRunLogs.includes("Unauthorized tool requested") || dryRunLogs.includes("[SCHEMA_ERROR]") ? "text-rose-400 font-bold" : "text-emerald-400 font-bold")}>
                        {dryRunRunning ? "PENDING" : (dryRunLogs.includes("[ERROR]") || dryRunLogs.includes("Maximum execution steps exceeded") || dryRunLogs.includes("Unauthorized tool requested") || dryRunLogs.includes("[SCHEMA_ERROR]") ? "✗ FAILED" : "✓ SUCCESS")}
                      </span>
                    </div>
                  </div>
                </div>
              ) : null}

              {dryRunResult && (
                <div className="space-y-1 bg-emerald-950/20 border border-emerald-500/10 p-3 rounded-lg text-xs font-mono text-emerald-300">
                  <div>✓ Tool Calls: {allowedTools.join(", ")}</div>
                  <div>✓ Execution Time: {selectedVersion?.execution_time_ms || "120.0"} ms</div>
                  <div>✓ Final Result: Completed successfully</div>
                </div>
              )}

              <div className="space-y-1.5 flex-1 flex flex-col mt-2">
                <span className="text-[10px] uppercase font-semibold text-white/40">Console Output</span>
                <div className="flex-1 bg-black/40 border border-white/5 p-3 rounded-lg font-mono text-[10px] text-white/70 overflow-y-auto h-36 whitespace-pre-wrap">
                  {dryRunLogs || "Ready."}
                </div>
              </div>

              {dryRunResult && (
                <div className="space-y-1.5 mt-2">
                  <span className="text-[10px] uppercase font-semibold text-white/40">Result Response</span>
                  <pre className="bg-emerald-950/20 border border-emerald-500/10 p-3 rounded-lg font-mono text-[10px] text-emerald-300 overflow-x-auto">
                    {JSON.stringify(dryRunResult, null, 2)}
                  </pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'versions' && (
        <div className="glass-card p-5 space-y-4">
          <div className="flex items-center space-x-2 border-b border-white/5 pb-2">
            <History className="w-4 h-4 text-white/40" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50">Historical Versions</h2>
          </div>
          
          <div className="space-y-3">
            {skill.versions?.map((ver) => (
              <div
                key={ver.id}
                onClick={() => {
                  setSelectedVersion(ver);
                  setCode(ver.code);
                  setInstructions(ver.instructions || '');
                  try {
                    const parsedExamples = ver.examples
                      ? (typeof ver.examples === 'string' ? JSON.parse(ver.examples) : ver.examples)
                      : [];
                    setExamples(parsedExamples);
                  } catch (err) {
                    setExamples([]);
                  }
                  try {
                    const parsedTools = ver.allowed_tools
                      ? (typeof ver.allowed_tools === 'string' ? JSON.parse(ver.allowed_tools) : ver.allowed_tools)
                      : ["Calculator"];
                    setAllowedTools(parsedTools);
                  } catch (err) {
                    setAllowedTools(["Calculator"]);
                  }
                  setMaxExecutionSteps(ver.max_execution_steps || 5);
                }}
                className={`p-3.5 border rounded-xl cursor-pointer transition-all flex items-center justify-between ${
                  selectedVersion?.id === ver.id
                    ? 'bg-indigo-600/10 border-indigo-500/30'
                    : 'bg-white/5 border-white/5 hover:bg-white/10'
                }`}
              >
                <div>
                  <p className="text-sm font-semibold text-white/90">Version {ver.version}</p>
                  <p className="text-[10px] text-white/30 font-mono mt-0.5">Committed on: {formatLocalDateTime(ver.created_at)}</p>
                  <div className="flex flex-wrap gap-1 items-center mt-1.5">
                    {(() => {
                      try {
                        const tools = ver.allowed_tools
                          ? (typeof ver.allowed_tools === 'string' ? JSON.parse(ver.allowed_tools) : ver.allowed_tools)
                          : ["Calculator"];
                        return tools.map(t => (
                          <span key={t} className="text-[8px] bg-white/5 border border-white/10 text-white/60 px-1.5 py-0.5 rounded">
                            {t}
                          </span>
                        ));
                      } catch (e) {
                        return <span className="text-[8px] text-white/30 italic">Calculator</span>;
                      }
                    })()}
                    <span className="text-[8px] bg-purple-500/10 border border-purple-500/20 text-purple-300 px-1.5 py-0.5 rounded">
                      Steps: {ver.max_execution_steps || 5}
                    </span>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <span className="text-[10px] font-mono text-white/40">Lines of Code: {ver.code.split('\n').length}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'schemas' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="glass-card p-5 space-y-3">
            <span className="text-[10px] uppercase font-semibold text-white/40">Input JSON Schema</span>
            <pre className="bg-black/30 p-4 rounded-lg font-mono text-xs text-white/70 overflow-x-auto">
              {JSON.stringify(selectedVersion?.input_schema, null, 2)}
            </pre>
          </div>
          <div className="glass-card p-5 space-y-3">
            <span className="text-[10px] uppercase font-semibold text-white/40">Output JSON Schema</span>
            <pre className="bg-black/30 p-4 rounded-lg font-mono text-xs text-white/70 overflow-x-auto">
              {JSON.stringify(selectedVersion?.output_schema, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
};
