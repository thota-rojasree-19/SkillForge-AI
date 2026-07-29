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
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">Author New Skill</h1>
          <p className="text-sm sm:text-base text-white/50 mt-1">Register a new tool capability with standard handlers and input schemas.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 sm:gap-8">
        {/* Left Form Settings */}
        <form onSubmit={handleSubmit} className="lg:col-span-3 space-y-6">
          <div className="glass-card p-5 sm:p-7 space-y-5">
            <h2 className="text-sm sm:text-base font-bold uppercase tracking-wider text-white/60 border-b border-white/5 pb-2.5">1. Metadata</h2>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-2">
                <label className="text-xs sm:text-sm uppercase font-semibold text-white/50">Skill Name (Unique)</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                  placeholder="e.g. process_data"
                  className="w-full px-4 py-3.5 glass-input text-base"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs sm:text-sm uppercase font-semibold text-white/50">Category</label>
                <input
                  type="text"
                  required
                  value={category}
                  onChange={e => setCategory(e.target.value)}
                  placeholder="e.g. Math, Utilities"
                  className="w-full px-4 py-3.5 glass-input text-base"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-2 sm:col-span-2">
                <label className="text-xs sm:text-sm uppercase font-semibold text-white/50">Description</label>
                <textarea
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Describe what the tool does. The agent will read this to discover its purpose."
                  className="w-full px-4 py-3.5 glass-input text-base h-20 resize-none leading-relaxed"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-2 sm:col-span-2">
                <label className="text-xs sm:text-sm uppercase font-semibold text-white/50">Instructions</label>
                <textarea
                  value={instructions}
                  onChange={e => setInstructions(e.target.value)}
                  placeholder="Explain how the agent should use this skill (e.g. parameter constraints, expected logic, etc.)"
                  className="w-full px-4 py-3.5 glass-input text-base h-28 resize-none leading-relaxed"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              <label className="text-xs sm:text-sm uppercase font-semibold text-white/50 block">Allowed Tools (Registry)</label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 bg-white/[0.01] border border-white/5 p-4 rounded-xl">
                {registryTools.map(tool => (
                  <label key={tool.name} className="flex items-center space-x-3 text-sm text-white/90 cursor-pointer select-none py-1">
                    <input
                      type="checkbox"
                      checked={allowedTools.includes(tool.name)}
                      onChange={() => handleToolToggle(tool.name)}
                      className="rounded border-white/10 bg-black/40 text-indigo-600 focus:ring-0 focus:ring-offset-0 w-4.5 h-4.5"
                    />
                    <span className="font-medium">{tool.name}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-2">
                <label className="text-xs sm:text-sm uppercase font-semibold text-white/50">Initial Version</label>
                <input
                  type="text"
                  required
                  value={version}
                  onChange={e => setVersion(e.target.value)}
                  placeholder="1.0.0"
                  className="w-full px-4 py-3.5 glass-input text-base"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs sm:text-sm uppercase font-semibold text-white/50">Maximum Execution Steps</label>
                <input
                  type="number"
                  required
                  min="1"
                  max="100"
                  value={maxExecutionSteps}
                  onChange={e => setMaxExecutionSteps(parseInt(e.target.value) || 5)}
                  placeholder="5"
                  className="w-full px-4 py-3.5 glass-input text-base"
                />
              </div>
            </div>
          </div>

          <div className="glass-card p-5 sm:p-7 space-y-5">
            <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
              <h2 className="text-sm sm:text-base font-bold uppercase tracking-wider text-white/60">2. Examples</h2>
              <button
                type="button"
                onClick={addExample}
                className="flex items-center space-x-1.5 px-3.5 py-2 bg-indigo-600/30 hover:bg-indigo-600/50 text-indigo-300 border border-indigo-500/20 rounded-lg text-xs sm:text-sm font-semibold transition-all min-h-[40px]"
              >
                <Plus className="w-4 h-4" />
                <span>Add Example</span>
              </button>
            </div>
            
            {examples.length === 0 ? (
              <p className="text-sm text-white/40 italic">No examples defined yet. Click "Add Example" above.</p>
            ) : (
              <div className="space-y-5">
                {examples.map((ex, idx) => (
                  <div key={idx} className="border border-white/5 rounded-xl p-4 bg-white/[0.02] space-y-4 relative">
                    <button
                      type="button"
                      onClick={() => removeExample(idx)}
                      className="absolute top-4 right-4 text-white/40 hover:text-red-400 transition-colors p-1"
                    >
                      <Trash2 className="w-4.5 h-4.5" />
                    </button>
                    
                    <div className="space-y-1.5 pr-8">
                      <label className="text-xs uppercase font-semibold text-white/50">Example Name</label>
                      <input
                        type="text"
                        required
                        value={ex.name}
                        onChange={e => updateExample(idx, 'name', e.target.value)}
                        placeholder="e.g. Double the number 5"
                        className="w-full px-3.5 py-2.5 glass-input text-sm sm:text-base"
                      />
                    </div>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs uppercase font-semibold text-white/50">Sample Input (JSON)</label>
                        <textarea
                          required
                          value={ex.input}
                          onChange={e => updateExample(idx, 'input', e.target.value)}
                          placeholder='{"n": 5}'
                          className="w-full px-3 py-2 glass-input font-mono text-xs sm:text-sm h-24"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs uppercase font-semibold text-white/50">Expected Output (JSON)</label>
                        <textarea
                          required
                          value={ex.output}
                          onChange={e => updateExample(idx, 'output', e.target.value)}
                          placeholder='{"result": 10}'
                          className="w-full px-3 py-2 glass-input font-mono text-xs sm:text-sm h-24"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="glass-card p-5 sm:p-7 space-y-5">
            <h2 className="text-sm sm:text-base font-bold uppercase tracking-wider text-white/60 border-b border-white/5 pb-2.5">3. Executable Code</h2>
            <div className="space-y-2">
              <label className="text-xs sm:text-sm uppercase font-semibold text-white/50">Python Code (handler)</label>
              <textarea
                value={code}
                onChange={e => setCode(e.target.value)}
                className="w-full px-4 py-4 glass-input font-mono text-sm sm:text-base h-64 sm:h-72 focus:border-indigo-500 overflow-x-auto leading-relaxed"
                spellCheck="false"
              />
            </div>
          </div>

          <div className="glass-card p-5 sm:p-7 space-y-5">
            <h2 className="text-sm sm:text-base font-bold uppercase tracking-wider text-white/60 border-b border-white/5 pb-2.5">4. I/O Schema Definitions</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-2">
                <label className="text-xs sm:text-sm uppercase font-semibold text-white/50">Input JSON Schema</label>
                <textarea
                  value={inputSchemaStr}
                  onChange={e => setInputSchemaStr(e.target.value)}
                  className="w-full px-4 py-4 glass-input font-mono text-sm sm:text-base h-44 sm:h-48 overflow-x-auto leading-relaxed"
                  spellCheck="false"
                />
              </div>
              <div className="space-y-2">
                <label className="text-xs sm:text-sm uppercase font-semibold text-white/50">Output JSON Schema</label>
                <textarea
                  value={outputSchemaStr}
                  onChange={e => setOutputSchemaStr(e.target.value)}
                  className="w-full px-4 py-4 glass-input font-mono text-sm sm:text-base h-44 sm:h-48 overflow-x-auto leading-relaxed"
                  spellCheck="false"
                />
              </div>
            </div>
          </div>

          {submitError && (
            <div className="p-4 bg-red-500/10 text-red-400 border border-red-500/20 rounded-xl flex items-center space-x-3 text-sm">
              <AlertTriangle className="w-5 h-5 flex-shrink-0" />
              <span>{submitError}</span>
            </div>
          )}

          {submitSuccess && (
            <div className="p-4 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-xl flex items-center space-x-3 text-sm">
              <Check className="w-5 h-5 flex-shrink-0" />
              <span>Skill created and queued in Draft state successfully!</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-4 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-semibold transition-colors text-base min-h-[48px] shadow-lg shadow-indigo-600/20 disabled:opacity-50"
          >
            {isSubmitting ? "Saving skill..." : "Register Skill"}
          </button>
        </form>

        {/* Right Sandbox Tester */}
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-card p-5 sm:p-6 flex flex-col h-full space-y-5">
            <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
              <h2 className="text-sm sm:text-base font-bold uppercase tracking-wider text-white/60">Local Sandbox Tester</h2>
              <button
                type="button"
                onClick={handleDryRun}
                disabled={dryRunRunning}
                className="flex items-center space-x-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs sm:text-sm font-semibold transition-colors min-h-[44px] disabled:opacity-50"
              >
                <Play className="w-4 h-4" />
                <span>Run Sandbox</span>
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs sm:text-sm uppercase font-semibold text-white/50">Test Arguments (JSON)</label>
              <textarea
                value={dryRunInput}
                onChange={e => setDryRunInput(e.target.value)}
                className="w-full px-3.5 py-3 glass-input font-mono text-sm sm:text-base h-28 overflow-x-auto"
                spellCheck="false"
              />
            </div>

            <div className="space-y-2 flex-1 flex flex-col">
              <label className="text-xs sm:text-sm uppercase font-semibold text-white/50">Sandbox Stdout / Logs</label>
              <div className="flex-1 bg-black/40 border border-white/5 p-3.5 rounded-lg font-mono text-xs sm:text-sm text-white/80 overflow-y-auto min-h-[160px] max-h-72 whitespace-pre-wrap break-all leading-relaxed">
                {dryRunLogs || "Ready. Click Run Sandbox to execute."}
              </div>
            </div>

            {dryRunResult && (
              <div className="space-y-2">
                <label className="text-xs sm:text-sm uppercase font-semibold text-white/50">Result JSON Response</label>
                <pre className="bg-emerald-950/20 border border-emerald-500/10 p-3.5 rounded-lg font-mono text-xs sm:text-sm text-emerald-300 overflow-x-auto whitespace-pre-wrap break-all leading-relaxed">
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
