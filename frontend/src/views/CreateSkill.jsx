import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Play, Check, AlertTriangle, Plus, Trash2 } from 'lucide-react';

export const CreateSkill = () => {
  const { createSkill, executeDryRun, registryTools } = useApp();
  
  // Skill Meta
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Utility');
  const [version, setVersion] = useState('1.0.0');
  const [instructions, setInstructions] = useState('');
  const [examples, setExamples] = useState([]);
  const [allowedTools, setAllowedTools] = useState(["Calculator"]);
  const [maxExecutionSteps, setMaxExecutionSteps] = useState(5);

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

  // Code
  const [code, setCode] = useState(
`def handler(inputs):
    # Retrieve input arguments
    n = inputs.get("n", 0)
    
    # Write custom execution logic here
    result = n * 2
    
    # Return output JSON dictionary
    return {"result": result}
`
  );

  // Schema input
  const [inputSchemaStr, setInputSchemaStr] = useState(
`{
  "type": "object",
  "properties": {
    "n": { "type": "integer" }
  },
  "required": ["n"]
}`
  );

  const [outputSchemaStr, setOutputSchemaStr] = useState(
`{
  "type": "object",
  "properties": {
    "result": { "type": "integer" }
  }
}`
  );

  // Dry Run States
  const [dryRunInput, setDryRunInput] = useState('{\n  "n": 5\n}');
  const [dryRunRunning, setDryRunRunning] = useState(false);
  const [dryRunLogs, setDryRunLogs] = useState('');
  const [dryRunResult, setDryRunResult] = useState(null);

  // Creation State
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  const handleDryRun = async () => {
    setDryRunRunning(true);
    setDryRunLogs("Launching isolated sandbox container...\n");
    
    try {
      const parsedInputs = JSON.parse(dryRunInput);
      const res = await executeDryRun(code, parsedInputs, allowedTools, maxExecutionSteps);
      setDryRunLogs(prev => prev + (res.console_output || "No console output recorded.\n"));
      setDryRunResult(res.output || null);
      if (res.error) {
        setDryRunLogs(prev => prev + `\n[ERROR] ${res.error}\n`);
      }
    } catch (e) {
      setDryRunLogs(prev => prev + `\n[SCHEMA_ERROR] Invalid JSON payload in test parameters.\n`);
    } finally {
      setDryRunRunning(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError(null);
    
    try {
      const parsedIn = JSON.parse(inputSchemaStr);
      const parsedOut = JSON.parse(outputSchemaStr);
      
      const parsedExamples = examples.map((ex, idx) => {
        try {
          return {
            name: ex.name,
            input: JSON.parse(ex.input),
            output: JSON.parse(ex.output)
          };
        } catch (err) {
          throw new Error(`Example #${idx + 1} (${ex.name || 'Untitled'}) has invalid JSON in input or output.`);
        }
      });

      await createSkill({
        name,
        description,
        category,
        initial_version: {
          version,
          code,
          input_schema: parsedIn,
          output_schema: parsedOut,
          instructions,
          examples: parsedExamples,
          allowed_tools: allowedTools,
          max_execution_steps: maxExecutionSteps
        }
      });

      setSubmitSuccess(true);
      setName('');
      setDescription('');
      setInstructions('');
      setExamples([]);
      setAllowedTools(["Calculator"]);
      setMaxExecutionSteps(5);
      setTimeout(() => setSubmitSuccess(false), 3000);
    } catch (e) {
      setSubmitError(e.message || "Failed to create skill. Ensure your schemas are valid JSON strings.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-white">Author New Skill</h1>
          <p className="text-xs text-white/40">Register a new tool capability with standard handlers and input schemas.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left Form Settings */}
        <form onSubmit={handleSubmit} className="lg:col-span-3 space-y-5">
          <div className="glass-card p-3.5 sm:p-5 space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50 border-b border-white/5 pb-2">1. Metadata</h2>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-semibold text-white/40">Skill Name (Unique)</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                  placeholder="e.g. process_data"
                  className="w-full px-3 py-2.5 glass-input text-xs"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-semibold text-white/40">Category</label>
                <input
                  type="text"
                  required
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  placeholder="e.g. Math, Utilities"
                  className="w-full px-3 py-2.5 glass-input text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-[10px] uppercase font-semibold text-white/40">Description</label>
                <textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Describe what the tool does. The agent will read this to discover its purpose."
                  className="w-full px-3 py-2.5 glass-input text-xs h-16 resize-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-[10px] uppercase font-semibold text-white/40">Instructions</label>
                <textarea
                  value={instructions}
                  onChange={e => setInstructions(e.target.value)}
                  placeholder="Explain how the agent should use this skill (e.g. parameter constraints, expected logic, etc.)"
                  className="w-full px-3 py-2.5 glass-input text-xs h-24 resize-none"
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[10px] uppercase font-semibold text-white/40 block">Allowed Tools (Registry)</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-white/[0.01] border border-white/5 p-3.5 rounded-xl">
                {registryTools.map(tool => (
                  <label key={tool.name} className="flex items-center space-x-2.5 text-xs text-white/80 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={allowedTools.includes(tool.name)}
                      onChange={() => handleToolToggle(tool.name)}
                      className="rounded border-white/10 bg-black/40 text-indigo-600 focus:ring-0 focus:ring-offset-0 w-4 h-4"
                    />
                    <span>{tool.name}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-semibold text-white/40">Initial Version</label>
                <input
                  type="text"
                  required
                  value={version}
                  onChange={e => setVersion(e.target.value)}
                  placeholder="1.0.0"
                  className="w-full px-3 py-2.5 glass-input text-xs"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-semibold text-white/40">Maximum Execution Steps</label>
                <input
                  type="number"
                  required
                  min="1"
                  max="100"
                  value={maxExecutionSteps}
                  onChange={e => setMaxExecutionSteps(parseInt(e.target.value) || 5)}
                  placeholder="5"
                  className="w-full px-3 py-2.5 glass-input text-xs"
                />
              </div>
            </div>
          </div>

          <div className="glass-card p-3.5 sm:p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50">2. Examples</h2>
              <button
                type="button"
                onClick={addExample}
                className="flex items-center space-x-1 px-2.5 py-1 bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 border border-indigo-500/20 rounded-lg text-[10px] font-semibold transition-all"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Example</span>
              </button>
            </div>
            
            {examples.length === 0 ? (
              <p className="text-xs text-white/30 italic">No examples defined yet. Click "Add Example" above.</p>
            ) : (
              <div className="space-y-4">
                {examples.map((ex, idx) => (
                  <div key={idx} className="border border-white/5 rounded-xl p-3 bg-white/[0.02] space-y-3 relative">
                    <button
                      type="button"
                      onClick={() => removeExample(idx)}
                      className="absolute top-3 right-3 text-white/30 hover:text-red-400 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    
                    <div className="space-y-1 pr-6">
                      <label className="text-[9px] uppercase font-semibold text-white/40">Example Name</label>
                      <input
                        type="text"
                        required
                        value={ex.name}
                        onChange={e => updateExample(idx, 'name', e.target.value)}
                        placeholder="e.g. Double the number 5"
                        className="w-full px-2.5 py-1.5 glass-input text-xs"
                      />
                    </div>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[9px] uppercase font-semibold text-white/40">Sample Input (JSON)</label>
                        <textarea
                          required
                          value={ex.input}
                          onChange={e => updateExample(idx, 'input', e.target.value)}
                          placeholder='{"n": 5}'
                          className="w-full px-2.5 py-1.5 glass-input font-mono text-[10px] h-20"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[9px] uppercase font-semibold text-white/40">Expected Output (JSON)</label>
                        <textarea
                          required
                          value={ex.output}
                          onChange={e => updateExample(idx, 'output', e.target.value)}
                          placeholder='{"result": 10}'
                          className="w-full px-2.5 py-1.5 glass-input font-mono text-[10px] h-20"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="glass-card p-3.5 sm:p-5 space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50 border-b border-white/5 pb-2">3. Executable Code</h2>
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-semibold text-white/40">Python Code (handler)</label>
              <textarea
                value={code}
                onChange={e => setCode(e.target.value)}
                className="w-full px-3 py-3 glass-input font-mono text-xs h-56 focus:border-indigo-500 overflow-x-auto"
                spellCheck="false"
              />
            </div>
          </div>

          <div className="glass-card p-3.5 sm:p-5 space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50 border-b border-white/5 pb-2">3. I/O Schema Definitions</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-semibold text-white/40">Input JSON Schema</label>
                <textarea
                  value={inputSchemaStr}
                  onChange={e => setInputSchemaStr(e.target.value)}
                  className="w-full px-3 py-3 glass-input font-mono text-xs h-36 overflow-x-auto"
                  spellCheck="false"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-semibold text-white/40">Output JSON Schema</label>
                <textarea
                  value={outputSchemaStr}
                  onChange={e => setOutputSchemaStr(e.target.value)}
                  className="w-full px-3 py-3 glass-input font-mono text-xs h-36 overflow-x-auto"
                  spellCheck="false"
                />
              </div>
            </div>
          </div>

          {submitError && (
            <div className="p-3 bg-red-500/10 text-red-400 border border-red-500/20 rounded-xl flex items-center space-x-2 text-xs">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {submitSuccess && (
            <div className="p-3 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-xl flex items-center space-x-2 text-xs">
              <Check className="w-4 h-4 flex-shrink-0" />
              <span>Skill created and queued in Draft state successfully!</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-medium transition-colors text-xs disabled:opacity-50"
          >
            {isSubmitting ? "Saving skill..." : "Register Skill"}
          </button>
        </form>

        {/* Right Sandbox Tester */}
        <div className="lg:col-span-2 space-y-5">
          <div className="glass-card p-3.5 sm:p-5 flex flex-col h-full space-y-4">
            <div className="flex items-center justify-between border-b border-white/5 pb-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-white/50">Local Sandbox Tester</h2>
              <button
                type="button"
                onClick={handleDryRun}
                disabled={dryRunRunning}
                className="flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[10px] font-semibold transition-colors disabled:opacity-50"
              >
                <Play className="w-3 h-3" />
                <span>Run Sandbox</span>
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] uppercase font-semibold text-white/40">Test Arguments (JSON)</label>
              <textarea
                value={dryRunInput}
                onChange={e => setDryRunInput(e.target.value)}
                className="w-full px-3 py-2.5 glass-input font-mono text-xs h-24 overflow-x-auto"
                spellCheck="false"
              />
            </div>

            <div className="space-y-1.5 flex-1 flex flex-col">
              <label className="text-[10px] uppercase font-semibold text-white/40">Sandbox Stdout / Logs</label>
              <div className="flex-1 bg-black/40 border border-white/5 p-3 rounded-lg font-mono text-[10px] text-white/70 overflow-y-auto min-h-[120px] max-h-60 whitespace-pre-wrap break-all">
                {dryRunLogs || "Ready. Click Run Sandbox to execute."}
              </div>
            </div>

            {dryRunResult && (
              <div className="space-y-1.5">
                <label className="text-[10px] uppercase font-semibold text-white/40">Result JSON Response</label>
                <pre className="bg-emerald-950/20 border border-emerald-500/10 p-3 rounded-lg font-mono text-[10px] text-emerald-300 overflow-x-auto whitespace-pre-wrap break-all">
                  {JSON.stringify(dryRunResult, null, 2)}
                </pre>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
