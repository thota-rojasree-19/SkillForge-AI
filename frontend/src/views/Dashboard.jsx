import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useApp } from '../context/AppContext';
import {
  Sparkles, Send, Terminal, Check, AlertCircle,
  Copy, CheckCheck, Cpu, Activity, Zap, BookOpen,
  ChevronDown, ChevronRight, Clock, Tag, Code2, Info, Plus
} from 'lucide-react';
import { formatLocalTime } from '../utils/date';

/* ─────────────────────────── helpers ─────────────────────────── */

/**
 * Classify a backend validation error into one of:
 *   missing  – parameter was never provided
 *   empty    – parameter key exists but value is blank
 *   type     – parameter has wrong data type
 *   malformed– input could not be parsed at all
 *   expr     – expression is syntactically invalid
 *   unknown  – parameter name not recognized by schema
 *   generic  – fallback
 *
 * @param {string}  text      – error text from the agent response
 * @param {object}  toolInput – the inputs dict that was passed to the tool
 */
function parseValidationError(text, toolInput) {
  if (!text) return { kind: 'generic', message: '' };

  // ── Invalid mathematical expression (check before 'missing' so '45 **' is caught) ──
  const expr = text.match(/Invalid mathematical expression[:\s]+['`]?([^'`\n]+)['`]?/i);
  if (expr) return { kind: 'expr', value: expr[1].trim() };

  // ── Missing required field (backend message) ──
  const missing = text.match(/Missing required field[s]?[:\s]+([^\n.,]+)/i);
  if (missing) {
    const field = missing[1].trim();

    if (toolInput && Object.prototype.hasOwnProperty.call(toolInput, field)) {
      const raw = toolInput[field];

      // Empty string / null / undefined
      if (raw === '' || raw === null || raw === undefined) {
        return { kind: 'empty', field };
      }

      // Value present but wrong type (e.g. 'hello' for a number field)
      if (typeof raw === 'string' && raw.trim() !== '' && isNaN(Number(raw))) {
        return { kind: 'type', field, received: raw, expected: 'number' };
      }
    }

    return { kind: 'missing', field };
  }

  // ── Explicit type/value mismatch from backend ──
  const invalid = text.match(/Invalid value for ['"]?([^'".\s]+)['"]?[.\s]+Expected\s+([^\n.]+)/i);
  if (invalid) return { kind: 'type', field: invalid[1].trim(), expected: invalid[2].trim(), received: toolInput?.[invalid[1].trim()] };

  // ── Malformed / parse error ──
  if (/malformed|parse error|syntax error|could not parse|unparseable/i.test(text)) {
    return { kind: 'malformed', message: text };
  }

  // ── Unknown parameter ──
  const unknown = text.match(/Could not identify parameter ['"]?([^'".\n]+)['"]?/i);
  if (unknown) return { kind: 'unknown', field: unknown[1].trim() };

  return { kind: 'generic', message: text };
}

const CODE = (s) => (
  <code style={{background:'rgba(239,68,68,0.12)',padding:'1px 6px',borderRadius:'4px',fontFamily:'monospace',fontSize:'10px'}}>{s}</code>
);
const HINT = (s) => (
  <p style={{fontSize:'10px',color:'rgba(255,255,255,0.32)',margin:'4px 0 0',lineHeight:'1.5'}}>
    💡 <span style={{fontFamily:'monospace',color:'#a5b4fc'}}>{s}</span>
  </p>
);

function ValidationErrorCard({ text, skillName, toolInput, preFlightError }) {
  // Prefer the structured pre-flight error object over text-parsing
  const info = preFlightError || parseValidationError(text, toolInput);
  const sn = skillName || info.skillName || 'skill';

  // Helper: derive a single expected param name string
  const firstExpected = (info.expectedParams || [])[0];

  return (
    <div style={{marginTop:'8px',padding:'10px 14px',borderRadius:'8px',border:'1px solid rgba(239,68,68,0.2)',background:'rgba(239,68,68,0.05)'}}>
      {/* header */}
      <div style={{display:'flex',alignItems:'center',gap:'6px',color:'#f87171',fontSize:'10px',fontWeight:700,textTransform:'uppercase',letterSpacing:'0.05em',marginBottom:'10px'}}>
        <AlertCircle size={12} />
        <span>Validation Error</span>
      </div>

      {/* ── 1. Missing parameter ── */}
      {(info.kind === 'missing' || info.errorType === 'missing') && (
        <>
          <p style={{fontSize:'11px',color:'#fca5a5',margin:'0 0 2px',lineHeight:'1.6'}}>
            Missing required parameter {CODE(info.field)}.
          </p>
          {HINT(`Run ${sn} with ${info.field} = 25`)}
        </>
      )}

      {/* ── 2. Empty value ── */}
      {(info.kind === 'empty' || info.errorType === 'empty') && (
        <>
          <p style={{fontSize:'11px',color:'#fca5a5',margin:'0 0 2px',lineHeight:'1.6'}}>
            Parameter {CODE(info.field)} cannot be empty.
          </p>
          {HINT(`Run ${sn} with ${info.field} = 25`)}
        </>
      )}

      {/* ── 3 & 4 & 5 & 6. Invalid type (non-numeric, array, object, etc.) ── */}
      {(info.kind === 'type' || info.errorType === 'invalid_type') && (() => {
        const field = info.field;
        const expected = info.expectedType || info.expected || 'number';
        const received = info.received;
        return (
          <>
            <div style={{display:'flex',flexDirection:'column',gap:'6px'}}>
              <p style={{fontSize:'11px',color:'#fca5a5',margin:0,lineHeight:'1.6'}}>
                Invalid value for parameter {CODE(field)}.
              </p>
              <div style={{display:'grid',gridTemplateColumns:'auto 1fr',gap:'4px 10px',fontSize:'11px'}}>
                <span style={{color:'rgba(255,255,255,0.3)'}}>Expected type:</span>
                <span style={{color:'#fcd34d',fontFamily:'monospace'}}>{expected}</span>
                {received != null && (
                  <>
                    <span style={{color:'rgba(255,255,255,0.3)'}}>Received:</span>
                    <span style={{color:'#f87171',fontFamily:'monospace'}}>{CODE(String(received))}</span>
                  </>
                )}
              </div>
            </div>
            {HINT(`Run ${sn} with ${field} = 25`)}
          </>
        );
      })()}

      {/* ── 7. Unknown parameter name ── */}
      {(info.kind === 'unknown' || info.errorType === 'unknown_param') && (() => {
        const expected = info.expectedParams || [];
        return (
          <>
            <p style={{fontSize:'11px',color:'#fca5a5',margin:'0 0 2px',lineHeight:'1.6'}}>
              Unknown parameter {CODE(info.field)}.
            </p>
            {expected.length > 0 && (
              <p style={{fontSize:'10px',color:'rgba(255,255,255,0.35)',margin:'2px 0',lineHeight:'1.5'}}>
                Expected parameter:{' '}
                {expected.map((p,i) => (
                  <span key={p}>
                    <span style={{fontFamily:'monospace',color:'#a5b4fc'}}>{p}</span>
                    {i < expected.length - 1 ? ', ' : ''}
                  </span>
                ))}
              </p>
            )}
            {firstExpected && HINT(`Run ${sn} with ${firstExpected} = 5`)}
          </>
        );
      })()}

      {/* ── 9. Multiple values ── */}
      {(info.errorType === 'multiple_values') && (
        <>
          <p style={{fontSize:'11px',color:'#fca5a5',margin:'0 0 2px',lineHeight:'1.6'}}>
            Parameter {CODE(info.field)} contains multiple values.
          </p>
          {info.received != null && (
            <p style={{fontSize:'10px',color:'rgba(255,255,255,0.3)',margin:'2px 0'}}>
              Received: {CODE(String(info.received))}
            </p>
          )}
          {HINT(`Run ${sn} with ${info.field} = 25`)}
        </>
      )}

      {/* ── Malformed syntax ── */}
      {(info.kind === 'malformed' || info.errorType === 'malformed') && (
        <>
          <p style={{fontSize:'11px',color:'#fca5a5',margin:'0 0 2px',lineHeight:'1.6'}}>
            Could not parse your input. Check the syntax and try again.
          </p>
          {firstExpected && HINT(`Run ${sn} with ${firstExpected} = <value>`)}
        </>
      )}

      {/* ── Invalid math expression ── */}
      {(info.kind === 'expr') && (
        <>
          <p style={{fontSize:'11px',color:'#fca5a5',margin:'0 0 2px',lineHeight:'1.6'}}>
            {CODE(info.value)} is not a valid mathematical expression.
          </p>
          <p style={{fontSize:'10px',color:'rgba(255,255,255,0.32)',margin:'4px 0 0'}}>
            💡 Examples:{' '}
            <span style={{fontFamily:'monospace',color:'#a5b4fc'}}>45 * 2 &nbsp;·&nbsp; (5+7)/3 &nbsp;·&nbsp; 12*(5+8)</span>
          </p>
        </>
      )}

      {/* ── Invalid number format (++5, .5, 5e3 etc.) ── */}
      {(info.errorType === 'invalid_number_format') && (
        <>
          <p style={{fontSize:'11px',color:'#fca5a5',margin:'0 0 2px',lineHeight:'1.6'}}>
            {CODE(info.received)} is not a valid numeric value.
          </p>
          <p style={{fontSize:'10px',color:'rgba(255,255,255,0.32)',margin:'2px 0 4px'}}>
            💡 Examples: <span style={{fontFamily:'monospace',color:'#a5b4fc'}}>25 &nbsp;·&nbsp; -5 &nbsp;·&nbsp; 5.5 &nbsp;·&nbsp; -5.5</span>
          </p>
          {HINT(`Run ${sn} with ${info.field} = 25`)}
        </>
      )}

      {/* ── Could not detect param (bare word with no separator) ── */}
      {(info.errorType === 'cannot_detect') && (() => {
        const ep = (info.expectedParams || [])[0];
        return (
          <>
            <p style={{fontSize:'11px',color:'#fca5a5',margin:'0 0 2px',lineHeight:'1.6'}}>
              Could not detect parameter {ep ? CODE(ep) : ''}. Use the format below.
            </p>
            {ep && (
              <p style={{fontSize:'10px',color:'rgba(255,255,255,0.32)',margin:'2px 0 4px',lineHeight:'1.5'}}>
                Expected format: <span style={{fontFamily:'monospace',color:'#a5b4fc'}}>Run {sn} with {ep} = &lt;value&gt;</span>
              </p>
            )}
          </>
        );
      })()}

      {/* ── Generic fallback ── */}
      {info.kind === 'generic' && (
        <p style={{fontSize:'11px',color:'#fca5a5',margin:0,lineHeight:'1.6'}}>{info.message}</p>
      )}
    </div>
  );
}

/** Card shown when the user asks for an unknown / unapproved skill. */
function UnknownSkillCard({ info, onNavigateToCreate }) {
  const { requested, available = [], suggestions = [] } = info;
  return (
    <div style={{display:'flex',flexDirection:'column',gap:'12px'}}>
      <p style={{fontSize:'12px',color:'rgba(255,255,255,0.9)',margin:0,lineHeight:'1.6',fontWeight:600}}>
        Skill <span style={{fontFamily:'monospace',color:'#fca5a5'}}>"{requested}"</span> is not available in your workspace.
      </p>

      {suggestions.length > 0 && (
        <div style={{borderRadius:'8px',border:'1px solid rgba(129,140,248,0.25)',background:'rgba(30,27,75,0.4)',padding:'10px 14px'}}>
          <p style={{fontSize:'10px',color:'#a5b4fc',fontWeight:700,letterSpacing:'0.04em',margin:'0 0 6px'}}>
            Did you mean:
          </p>
          <ul style={{margin:0,padding:0,listStyle:'none',display:'flex',flexDirection:'column',gap:'4px'}}>
            {suggestions.map(name => (
              <li key={name} style={{fontSize:'11px',fontFamily:'monospace',color:'#818cf8',display:'flex',alignItems:'center',gap:'6px'}}>
                <span style={{color:'#a5b4fc'}}>•</span> {name}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div style={{borderRadius:'8px',border:'1px solid rgba(255,255,255,0.06)',background:'rgba(0,0,0,0.25)',padding:'10px 14px',display:'flex',flexDirection:'column',gap:'8px'}}>
        <div>
          <p style={{fontSize:'9px',color:'rgba(255,255,255,0.4)',textTransform:'uppercase',fontWeight:700,letterSpacing:'0.05em',margin:'0 0 4px'}}>Reason</p>
          <p style={{fontSize:'11px',color:'rgba(255,255,255,0.7)',margin:0,lineHeight:'1.5'}}>
            This skill has not been created or approved for your account.
          </p>
        </div>

        {available.length > 0 ? (
          <div>
            <p style={{fontSize:'9px',color:'rgba(255,255,255,0.4)',textTransform:'uppercase',fontWeight:700,letterSpacing:'0.05em',margin:'8px 0 6px'}}>Available approved skills</p>
            <ul style={{margin:0,padding:0,listStyle:'none',display:'flex',flexDirection:'column',gap:'4px'}}>
              {available.map(name => (
                <li key={name} style={{fontSize:'11px',fontFamily:'monospace',color:'#a5b4fc',display:'flex',alignItems:'center',gap:'6px'}}>
                  <span style={{color:'rgba(16,185,129,0.7)'}}>•</span> {name}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <div style={{marginTop:'4px'}}>
            <p style={{fontSize:'11px',color:'rgba(255,255,255,0.5)',margin:'0 0 8px'}}>
              No approved skills available in your workspace.
            </p>
            {onNavigateToCreate && (
              <button
                onClick={onNavigateToCreate}
                style={{
                  padding:'6px 12px',
                  background:'#4f46e5',
                  color:'white',
                  border:'none',
                  borderRadius:'6px',
                  fontSize:'11px',
                  fontWeight:600,
                  cursor:'pointer',
                  display:'inline-flex',
                  alignItems:'center',
                  gap:'6px'
                }}
              >
                <Plus size={12} />
                Create Skill
              </button>
            )}
          </div>
        )}
      </div>

      <p style={{fontSize:'10px',color:'rgba(255,255,255,0.35)',margin:0,fontStyle:'italic'}}>
        Create the skill, request access (if supported), or switch to an account that owns the skill.
      </p>
    </div>
  );
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false);
  const copy = useCallback(() => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }, [text]);
  return (
    <button
      onClick={copy}
      style={{display:'flex',alignItems:'center',gap:'4px',fontSize:'9px',fontFamily:'monospace',color:copied?'#34d399':'rgba(255,255,255,0.3)',background:'none',border:'none',cursor:'pointer',padding:'2px 6px',borderRadius:'4px',transition:'color 0.2s'}}
    >
      {copied ? <CheckCheck size={10} /> : <Copy size={10} />}
      <span>{copied ? 'Copied!' : 'Copy JSON'}</span>
    </button>
  );
}

function JsonBlock({ data, label }) {
  const text = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
  const highlighted = text.replace(
    /("(\\u[a-zA-Z0-9]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g,
    (match) => {
      let color = '#fcd34d';
      if (/^"/.test(match)) {
        color = /:$/.test(match) ? '#a5b4fc' : '#6ee7b7';
      } else if (/true|false/.test(match)) { color = '#7dd3fc'; }
      else if (/null/.test(match)) { color = '#fca5a5'; }
      return `<span style="color:${color}">${match}</span>`;
    }
  );
  return (
    <div style={{borderRadius:'8px',border:'1px solid rgba(255,255,255,0.06)',background:'rgba(0,0,0,0.4)',overflow:'hidden',marginTop:'8px'}}>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'5px 10px',borderBottom:'1px solid rgba(255,255,255,0.05)',background:'rgba(255,255,255,0.02)'}}>
        <span style={{fontSize:'9px',color:'rgba(255,255,255,0.3)',textTransform:'uppercase',fontWeight:700,letterSpacing:'0.05em'}}>{label}</span>
        <CopyButton text={text} />
      </div>
      <pre style={{margin:0,padding:'10px 12px',fontSize:'11px',lineHeight:'1.6',fontFamily:'monospace',color:'rgba(255,255,255,0.65)',overflowX:'auto'}}
        dangerouslySetInnerHTML={{ __html: highlighted }}
      />
    </div>
  );
}

function StatusBadge({ status }) {
  const map = {
    tool_success: { label: 'Success', bg: 'rgba(16,185,129,0.12)', color: '#34d399', border: 'rgba(16,185,129,0.2)', dot: '🟢' },
    validation_failure: { label: 'Validation Failed', bg: 'rgba(239,68,68,0.12)', color: '#f87171', border: 'rgba(239,68,68,0.2)', dot: '🔴' },
    tool_failure: { label: 'Execution Failed', bg: 'rgba(239,68,68,0.12)', color: '#f87171', border: 'rgba(239,68,68,0.2)', dot: '🔴' },
    approval_pending: { label: 'Approval Required', bg: 'rgba(245,158,11,0.12)', color: '#fbbf24', border: 'rgba(245,158,11,0.2)', dot: '🟡' },
  };
  const cfg = map[status] || { label: status || 'Unknown', bg: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.4)', border: 'rgba(255,255,255,0.1)', dot: '⚪' };
  return (
    <span style={{display:'inline-flex',alignItems:'center',gap:'4px',fontSize:'9px',fontWeight:700,textTransform:'uppercase',padding:'2px 8px',borderRadius:'999px',background:cfg.bg,color:cfg.color,border:`1px solid ${cfg.border}`,letterSpacing:'0.04em'}}>
      <span>{cfg.dot}</span><span>{cfg.label}</span>
    </span>
  );
}

function SuccessResultCard({ msg }) {
  const timeMatch = (msg.text || '').match(/Execution duration\*\*:\s*([\d.]+)ms/);
  const execTime = timeMatch ? `${parseFloat(timeMatch[1]).toFixed(1)}ms` : null;
  return (
    <div style={{marginTop:'12px',paddingTop:'12px',borderTop:'1px solid rgba(255,255,255,0.08)',display:'flex',flexDirection:'column',gap:'10px'}}>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <div style={{display:'flex',alignItems:'center',gap:'8px'}}>
          <div style={{width:'20px',height:'20px',borderRadius:'50%',background:'rgba(16,185,129,0.2)',display:'flex',alignItems:'center',justifyContent:'center'}}>
            <Check size={11} color="#34d399" />
          </div>
          <span style={{fontSize:'12px',fontWeight:600,color:'#34d399'}}>Execution Successful</span>
        </div>
        <StatusBadge status="tool_success" />
      </div>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'6px'}}>
        {[
          ['Skill', msg.tool_called],
          ['Exec Time', execTime || '—'],
          ['Sandbox', 'Isolated ✓'],
          ['Status', 'Completed'],
        ].map(([k, v]) => (
          <div key={k} style={{borderRadius:'8px',background:'rgba(255,255,255,0.025)',border:'1px solid rgba(255,255,255,0.05)',padding:'8px 10px'}}>
            <p style={{fontSize:'9px',color:'rgba(255,255,255,0.3)',textTransform:'uppercase',margin:'0 0 2px',letterSpacing:'0.04em'}}>{k}</p>
            <p style={{fontSize:'11px',color:k==='Sandbox'||k==='Status'?'#34d399':'rgba(255,255,255,0.8)',fontWeight:600,margin:0}}>{v}</p>
          </div>
        ))}
      </div>
      {msg.tool_input && <JsonBlock data={msg.tool_input} label="Input" />}
      {msg.tool_output && <JsonBlock data={msg.tool_output} label="Output" />}
    </div>
  );
}

function ExecutionPlan({ msg }) {
  const failedAt = msg.failed_step ?? (msg.status === 'tool_success' ? null : 7);
  const toolName = msg.tool_called;
  const STEPS = [
    { n: 1, label: 'Skill Selected' },
    { n: 2, label: 'Input Parsed' },
    { n: 3, label: 'Schema Validation' },
    { n: 4, label: 'Allowed Tool Verification' },
    { n: 5, label: `Tool Invocation (${toolName || 'None'})` },
    { n: 6, label: 'Tool Result' },
    { n: 7, label: 'Handler Execution' },
    { n: 8, label: 'Output Validation' },
    { n: 9, label: 'Final Output' },
  ];
  const errDetail = (() => {
    const t = msg.text || '';
    const m = t.match(/\*\*Error\*\*:\s*(.+?)(?:\n|$)/);
    return m ? m[1].trim() : null;
  })();
  const isValidationErr = !!msg.pre_flight_error
    || msg.status === 'validation_failure'
    || (msg.text || '').includes('Validation Failed')
    || (msg.text || '').includes('Invalid mathematical expression')
    || (msg.text || '').includes('Missing required');
  const visibleSteps = failedAt == null ? STEPS : STEPS.filter(s => s.n <= failedAt);

  return (
    <div style={{marginTop:'12px',paddingTop:'12px',borderTop:'1px solid rgba(255,255,255,0.08)',display:'flex',flexDirection:'column',gap:'10px'}}>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <span style={{fontSize:'10px',color:'rgba(255,255,255,0.35)',textTransform:'uppercase',fontWeight:700,letterSpacing:'0.05em'}}>Execution Plan</span>
        <StatusBadge status={msg.status} />
      </div>
      <div style={{display:'flex',flexDirection:'column',gap:'4px',fontFamily:'monospace',fontSize:'11px'}}>
        {visibleSteps.map(step => {
          const isFailed = failedAt !== null && step.n === failedAt;
          return (
            <div key={step.n}>
              <div style={{display:'flex',alignItems:'center',gap:'8px',color:isFailed?'#f87171':'#34d399'}}>
                <span style={{width:'14px',textAlign:'center'}}>{isFailed ? '✗' : '✓'}</span>
                <span>{step.n}. {step.label}</span>
              </div>
              {isFailed && isValidationErr && (
                <ValidationErrorCard
                  text={msg.text}
                  skillName={toolName}
                  toolInput={msg.tool_input}
                  preFlightError={msg.pre_flight_error || null}
                />
              )}
              {isFailed && !isValidationErr && errDetail && (
                <div style={{marginLeft:'22px',fontSize:'10px',color:'rgba(252,165,165,0.7)',marginTop:'2px'}}>{errDetail}</div>
              )}
              {isFailed && (
                <div style={{marginLeft:'22px',fontSize:'10px',color:'rgba(255,255,255,0.2)',fontStyle:'italic',marginTop:'2px'}}>Execution stopped.</div>
              )}
            </div>
          );
        })}
      </div>
      {failedAt !== null && msg.tool_input && <JsonBlock data={msg.tool_input} label="Input Passed" />}
    </div>
  );
}

function AgentBubble({ msg, onNavigateToCreate }) {
  const isSuccess = msg.status === 'tool_success';
  const isToolMsg = !!msg.tool_called;
  const isUnknownSkill = !!msg.unknown_skill_info;
  const isPreFlight = !!msg.pre_flight_error;

  const cleanText = (msg.text || '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/```[a-z]*\n([\s\S]*?)```/g, '')
    .replace(/`([^`]+)`/g, '$1')
    .trim();

  // For pre-flight validation errors, don't show raw text – the card handles everything
  // For unknown skill, show the UnknownSkillCard inside the bubble (no execution plan)
  // For backend errors / success, use the existing flow
  const showRawText = !isPreFlight && !isUnknownSkill && (!isSuccess || !isToolMsg);

  return (
    <div style={{background:'rgba(255,255,255,0.04)',border:'1px solid rgba(255,255,255,0.07)',borderRadius:'16px',borderBottomLeftRadius:'4px',padding:'14px 16px',maxWidth:'90%'}}>
      {showRawText && (
        <p style={{fontSize:'12px',lineHeight:'1.6',color:'rgba(255,255,255,0.8)',margin:0,whiteSpace:'pre-wrap'}}>{cleanText || msg.text}</p>
      )}
      {isUnknownSkill && <UnknownSkillCard info={msg.unknown_skill_info} onNavigateToCreate={onNavigateToCreate} />}
      {isToolMsg && isSuccess && <SuccessResultCard msg={msg} />}
      {isToolMsg && !isSuccess && <ExecutionPlan msg={msg} />}
    </div>
  );
}

function WelcomeScreen({ approvedSkills, onNavigateToCreate }) {
  /**
   * Build 2-3 realistic example commands per approved skill based on
   * its input_schema. Falls back to generic examples when no schema available.
   */
  function buildExamples(skills) {
    if (skills.length === 0) {
      return [];
    }
    const examples = [];
    for (const skill of skills) {
      const ver = skill.versions?.[skill.versions.length - 1] || skill.versions?.[0];
      let schema = {};
      try {
        schema = typeof ver?.input_schema === 'string' ? JSON.parse(ver.input_schema) : (ver?.input_schema || {});
      } catch (_) {}
      const props = schema.properties || {};
      const entries = Object.entries(props);
      if (entries.length === 0) {
        examples.push(`Run ${skill.name}`);
        continue;
      }
      // Generate sample values per property type
      const sampleValues = { integer: ['25', '-5', '10'], number: ['25', '-5.0', '5.5'], string: ['"hello"', '"world"'] };
      const paramExamples = entries.slice(0, 2).map(([key, def], i) => {
        const t = def.type || 'string';
        const samples = sampleValues[t] || ['value'];
        return `${key} = ${samples[i % samples.length]}`;
      });
      examples.push(`Run ${skill.name} with ${paramExamples[0]}`);
      if (paramExamples.length > 1) {
        examples.push(`Run ${skill.name} with ${paramExamples.join(', ')}`);
      }
      // Add a negative/decimal variant if the skill has a numeric param
      const numericEntry = entries.find(([, d]) => d.type === 'number' || d.type === 'integer');
      if (numericEntry) {
        examples.push(`Run ${skill.name} with ${numericEntry[0]} = -5`);
      }
    }
    return examples;
  }

  const examples = buildExamples(approvedSkills);

  if (approvedSkills.length === 0) {
    return (
      <div style={{height:'100%',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',textAlign:'center',padding:'24px',gap:'16px'}}>
        <div style={{width:'48px',height:'48px',borderRadius:'16px',background:'rgba(99,102,241,0.15)',border:'1px solid rgba(99,102,241,0.25)',display:'flex',alignItems:'center',justifyContent:'center'}}>
          <Zap size={22} color="#818cf8" />
        </div>
        <div style={{display:'flex',flexDirection:'column',gap:'6px',maxWidth:'280px'}}>
          <h3 style={{fontSize:'14px',fontWeight:700,color:'white',margin:0}}>No approved skills available.</h3>
          <p style={{fontSize:'11px',color:'rgba(255,255,255,0.4)',lineHeight:'1.5',margin:0}}>
            Create a new skill and submit it for approval to begin using the Orchestrator.
          </p>
        </div>
        {onNavigateToCreate && (
          <button
            onClick={onNavigateToCreate}
            style={{
              padding:'8px 16px',
              background:'#4f46e5',
              color:'white',
              border:'none',
              borderRadius:'8px',
              fontSize:'12px',
              fontWeight:600,
              cursor:'pointer',
              display:'inline-flex',
              alignItems:'center',
              gap:'6px',
              boxShadow:'0 4px 12px rgba(79,70,229,0.3)'
            }}
          >
            <Plus size={14} />
            Create Skill
          </button>
        )}
      </div>
    );
  }

  return (
    <div style={{height:'100%',display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',textAlign:'center',padding:'24px',gap:'20px'}}>
      <div style={{width:'48px',height:'48px',borderRadius:'16px',background:'rgba(99,102,241,0.15)',border:'1px solid rgba(99,102,241,0.25)',display:'flex',alignItems:'center',justifyContent:'center'}}>
        <Zap size={22} color="#818cf8" />
      </div>
      <div style={{display:'flex',flexDirection:'column',gap:'6px'}}>
        <h3 style={{fontSize:'14px',fontWeight:700,color:'rgba(255,255,255,0.9)',margin:0}}>Orchestrator Terminal</h3>
        <p style={{fontSize:'11px',color:'rgba(255,255,255,0.35)',maxWidth:'260px',lineHeight:'1.6',margin:0}}>
          Type a natural language command to run any approved skill in the secure sandbox.
        </p>
      </div>
      <div style={{width:'100%',maxWidth:'320px',display:'flex',flexDirection:'column',gap:'8px'}}>
        <p style={{fontSize:'9px',color:'rgba(255,255,255,0.25)',textTransform:'uppercase',fontWeight:700,letterSpacing:'0.05em',margin:'0 0 2px'}}>Example commands</p>
        {examples.slice(0, 4).map((ex, i) => (
          <div key={i} style={{textAlign:'left',padding:'8px 12px',borderRadius:'8px',background:'rgba(255,255,255,0.025)',border:'1px solid rgba(255,255,255,0.06)',fontSize:'11px',fontFamily:'monospace',color:'rgba(165,180,252,0.75)'}}>
            {ex}
          </div>
        ))}
      </div>
    </div>
  );
}

function SkillCard({ skill, onClick }) {
  const latestVer = skill.versions?.[skill.versions.length - 1] || skill.versions?.[0];
  const version = latestVer?.version || '1.0.0';
  const category = skill.category || 'General';
  const isApproved = skill.status === 'Approved';
  const statusMap = {
    Approved: { bg: 'rgba(16,185,129,0.1)', color: '#34d399', border: 'rgba(16,185,129,0.2)', dot: '🟢' },
    Testing: { bg: 'rgba(245,158,11,0.1)', color: '#fbbf24', border: 'rgba(245,158,11,0.2)', dot: '🟡' },
    Pending: { bg: 'rgba(139,92,246,0.1)', color: '#a78bfa', border: 'rgba(139,92,246,0.2)', dot: '🔵' },
  };
  const s = statusMap[skill.status] || { bg: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.4)', border: 'rgba(255,255,255,0.1)', dot: '⚪' };

  return (
    <div
      onClick={onClick}
      style={{padding:'12px 14px',background:'rgba(255,255,255,0.025)',border:'1px solid rgba(255,255,255,0.06)',borderRadius:'12px',cursor:'pointer',transition:'all 0.2s'}}
      onMouseEnter={e => { e.currentTarget.style.borderColor='rgba(99,102,241,0.3)'; e.currentTarget.style.background='rgba(99,102,241,0.04)'; }}
      onMouseLeave={e => { e.currentTarget.style.borderColor='rgba(255,255,255,0.06)'; e.currentTarget.style.background='rgba(255,255,255,0.025)'; }}
    >
      <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',gap:'8px',marginBottom:'6px'}}>
        <span style={{fontSize:'13px',fontWeight:600,color:'rgba(255,255,255,0.9)',lineHeight:'1.3'}}>{skill.name}</span>
        <span style={{display:'inline-flex',alignItems:'center',gap:'3px',fontSize:'8px',fontWeight:700,textTransform:'uppercase',padding:'2px 6px',borderRadius:'999px',background:s.bg,color:s.color,border:`1px solid ${s.border}`,whiteSpace:'nowrap'}}>
          {s.dot} {skill.status}
        </span>
      </div>
      <p style={{fontSize:'11px',color:'rgba(255,255,255,0.38)',lineHeight:'1.55',margin:'0 0 10px',display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical',overflow:'hidden'}}>{skill.description}</p>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <div style={{display:'flex',alignItems:'center',gap:'4px',fontSize:'9px',color:'rgba(255,255,255,0.22)'}}>
          <Tag size={9} /><span>{category}</span>
        </div>
        <div style={{display:'flex',alignItems:'center',gap:'4px',fontSize:'9px',color:'rgba(255,255,255,0.22)',fontFamily:'monospace'}}>
          <Code2 size={9} /><span>v{version}</span>
        </div>
      </div>
      {isApproved && (
        <div style={{marginTop:'8px',paddingTop:'8px',borderTop:'1px solid rgba(255,255,255,0.05)',fontSize:'9px',color:'rgba(165,180,252,0.45)',fontFamily:'monospace',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
          Run {skill.name.toLowerCase()} with expression: ...
        </div>
      )}
    </div>
  );
}

function MetricCard({ icon: Icon, label, value, unit, colorClass, sub }) {
  return (
    <div className="glass-card p-5" style={{display:'flex',flexDirection:'column',gap:'12px'}}>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <p style={{fontSize:'10px',fontWeight:600,color:'rgba(255,255,255,0.35)',textTransform:'uppercase',letterSpacing:'0.06em',margin:0}}>{label}</p>
        <div style={{width:'28px',height:'28px',borderRadius:'8px',background:'rgba(255,255,255,0.04)',border:'1px solid rgba(255,255,255,0.08)',display:'flex',alignItems:'center',justifyContent:'center'}}>
          <Icon size={13} style={{opacity:0.6}} />
        </div>
      </div>
      <div style={{display:'flex',alignItems:'baseline',gap:'6px'}}>
        <span className={colorClass} style={{fontSize:'30px',fontWeight:800,lineHeight:1}}>{value}</span>
        {unit && <span style={{fontSize:'11px',color:'rgba(255,255,255,0.22)'}}>{unit}</span>}
      </div>
      {sub && <p style={{fontSize:'10px',color:'rgba(255,255,255,0.22)',margin:0}}>{sub}</p>}
    </div>
  );
}

export const Dashboard = ({ onSelectSkill, onNavigateToCreate }) => {
  const { skills, messages, sendAgentMessage, history, user } = useApp();
  const [chatInput, setChatInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [demoCollapsed, setDemoCollapsed] = useState(true);
  const chatEndRef = useRef(null);

  const activeSkillsCount = skills.filter(s => s.status === 'Approved').length;
  const totalRuns = history.length;
  const successRate = totalRuns
    ? Math.round((history.filter(h => h.status === 'success').length / totalRuns) * 100)
    : 100;
  const approvedSkills = skills.filter(s => s.status === 'Approved');
  const hasRealMessages = messages.some(m => m.sender !== 'agent' || m.tool_called);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const handleSendChat = async (e) => {
    e.preventDefault();
    if (!chatInput.trim() || isSending) return;
    setIsSending(true);
    await sendAgentMessage(chatInput);
    setChatInput('');
    setIsSending(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendChat(e);
    }
  };

  return (
    <div className="space-y-5">
      {/* Workspace Notice Banner */}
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

      {/* Demo card */}
      <div className="glass-card overflow-hidden">
        <button
          onClick={() => setDemoCollapsed(!demoCollapsed)}
          className="w-full px-5 py-3.5 flex items-center justify-between hover:bg-white/5 transition-colors"
        >
          <div className="flex items-center space-x-2">
            <Sparkles className="w-3.5 h-3.5 text-indigo-400 animate-pulse" />
            <span style={{fontSize:'11px',fontWeight:600,textTransform:'uppercase',letterSpacing:'0.06em',color:'rgba(255,255,255,0.65)'}}>Quick Demo Walkthrough</span>
          </div>
          <div style={{display:'flex',alignItems:'center',gap:'6px',fontSize:'10px',color:'rgba(255,255,255,0.28)'}}>
            <span>2 min</span>
            {demoCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
          </div>
        </button>
        {!demoCollapsed && (
          <div style={{padding:'12px 20px 20px',borderTop:'1px solid rgba(255,255,255,0.05)',background:'rgba(0,0,0,0.08)'}}>
            <p style={{fontSize:'9px',color:'rgba(255,255,255,0.25)',textTransform:'uppercase',fontWeight:700,letterSpacing:'0.05em',marginBottom:'12px'}}>Full authoring pipeline</p>
            <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'8px'}}>
              {[
                ['Step 1','Sign in as Developer using the Demo buttons.'],
                ['Step 2','Click Create Skill in the sidebar.'],
                ['Step 3','Enter code and run a Sandbox Test dry run.'],
                ['Step 4','Click Submit for Testing.'],
                ['Step 5','Click Request Admin Approval — status becomes Pending.'],
                ['Step 6','Switch to Administrator via the Profile dropdown.'],
                ['Step 7','Navigate to the Approval Queue (admin only).'],
                ['Step 8','Click Approve — skill is published.'],
                ['Step 9','Switch back to Developer role.'],
                ['Step 10','Type in the terminal and execute!'],
              ].map(([label, desc]) => (
                <div key={label} style={{display:'flex',gap:'8px',fontSize:'11px',color:'rgba(255,255,255,0.55)',lineHeight:'1.5'}}>
                  <span style={{fontSize:'9px',color:'#818cf8',fontWeight:700,marginTop:'2px',flexShrink:0}}>{label}</span>
                  <span>{desc}</span>
                </div>
              ))}
            </div>
            <div style={{marginTop:'12px',background:'rgba(0,0,0,0.2)',border:'1px solid rgba(255,255,255,0.05)',borderRadius:'8px',padding:'8px 12px'}}>
              <p style={{fontSize:'9px',color:'rgba(255,255,255,0.25)',textTransform:'uppercase',margin:'0 0 3px',letterSpacing:'0.04em'}}>Sample command</p>
              <code style={{fontSize:'11px',color:'#a5b4fc',fontFamily:'monospace'}}>Run calculator with expression: 5 * 12</code>
            </div>
          </div>
        )}
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <MetricCard icon={Cpu} label="Active Approved Skills" value={activeSkillsCount} unit="tools" colorClass="text-white" sub={activeSkillsCount === 0 ? 'No skills approved yet' : 'Ready to execute'} />
        <MetricCard icon={Activity} label="Total System Executions" value={totalRuns} unit="calls" colorClass="text-indigo-400" sub={totalRuns === 0 ? 'No runs yet' : 'Across all sessions'} />
        <MetricCard icon={Zap} label="Sandbox Success Rate" value={`${successRate}%`} colorClass="text-emerald-400" sub={totalRuns > 0 ? `${history.filter(h=>h.status==='success').length} of ${totalRuns} succeeded` : 'No data yet'} />
      </div>

      {/* Main workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
        {/* Terminal */}
        <div className="lg:col-span-3 glass-card flex flex-col" style={{height:'540px'}}>
          {/* Header */}
          <div style={{height:'44px',borderBottom:'1px solid rgba(255,255,255,0.06)',padding:'0 16px',display:'flex',alignItems:'center',justifyContent:'space-between',flexShrink:0}}>
            <div style={{display:'flex',alignItems:'center',gap:'10px'}}>
              <div style={{display:'flex',gap:'5px'}}>
                <span style={{width:'10px',height:'10px',borderRadius:'50%',background:'rgba(239,68,68,0.5)',display:'block'}} />
                <span style={{width:'10px',height:'10px',borderRadius:'50%',background:'rgba(245,158,11,0.5)',display:'block'}} />
                <span style={{width:'10px',height:'10px',borderRadius:'50%',background:'rgba(16,185,129,0.5)',display:'block'}} />
              </div>
              <Terminal size={13} color="#818cf8" />
              <span style={{fontSize:'11px',fontWeight:600,textTransform:'uppercase',letterSpacing:'0.06em',color:'rgba(255,255,255,0.55)'}}>Orchestrator Terminal</span>
            </div>
            <span style={{fontSize:'9px',background:'rgba(16,185,129,0.12)',color:'#34d399',border:'1px solid rgba(16,185,129,0.2)',padding:'2px 8px',borderRadius:'999px',fontFamily:'monospace',display:'flex',alignItems:'center',gap:'5px'}}>
              <span style={{width:'6px',height:'6px',borderRadius:'50%',background:'#34d399',display:'block',animation:'pulse 2s infinite'}} />
              AGENT ONLINE
            </span>
          </div>

          {/* Messages */}
          <div style={{flex:1,overflowY:'auto',padding:'16px',display:'flex',flexDirection:'column',gap:'16px',minHeight:0}}>
            {!hasRealMessages && !isSending && <WelcomeScreen approvedSkills={approvedSkills} onNavigateToCreate={onNavigateToCreate} />}

            {messages.map(msg => (
              <div key={msg.id} style={{display:'flex',flexDirection:'column',alignItems:msg.sender==='user'?'flex-end':'flex-start'}}>
                {msg.sender === 'user' ? (
                  <div style={{background:'#4f46e5',color:'white',borderRadius:'16px',borderBottomRightRadius:'4px',padding:'10px 14px',maxWidth:'82%'}}>
                    <p style={{fontSize:'12px',lineHeight:'1.55',margin:0}}>{msg.text}</p>
                  </div>
                ) : (
                  <AgentBubble msg={msg} onNavigateToCreate={onNavigateToCreate} />
                )}
                <span style={{fontSize:'9px',color:'rgba(255,255,255,0.18)',marginTop:'4px',padding:'0 4px',fontFamily:'monospace',display:'flex',alignItems:'center',gap:'4px'}}>
                  <Clock size={9} />
                  {formatLocalTime(msg.timestamp)}
                </span>
              </div>
            ))}

            {isSending && (
              <div style={{display:'flex',flexDirection:'column',alignItems:'flex-start'}}>
                <div style={{background:'rgba(30,27,75,0.8)',border:'1px solid rgba(99,102,241,0.2)',borderRadius:'16px',borderBottomLeftRadius:'4px',padding:'14px 16px',maxWidth:'82%',display:'flex',flexDirection:'column',gap:'12px'}}>
                  <div style={{display:'flex',alignItems:'center',gap:'8px',color:'#818cf8',fontSize:'11px',fontWeight:600,textTransform:'uppercase',letterSpacing:'0.06em'}}>
                    <Sparkles size={13} className="animate-pulse" />
                    <span>Generating Execution Plan…</span>
                  </div>
                  <div style={{display:'flex',flexDirection:'column',gap:'8px',fontSize:'11px',fontFamily:'monospace'}}>
                    {['Select Skill','Validate Input','Verify Allowed Tools','Execute Skill','Format Output'].map((s,i) => (
                      <div key={i} style={{display:'flex',alignItems:'center',gap:'8px',color:i===0?'rgba(255,255,255,0.85)':'rgba(255,255,255,0.28)'}}>
                        <span style={{width:'6px',height:'6px',borderRadius:'50%',background:i===0?'#818cf8':'rgba(255,255,255,0.15)',display:'block',flexShrink:0}} />
                        {i+1}. {s}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Input */}
          <form onSubmit={handleSendChat} style={{padding:'10px 12px',borderTop:'1px solid rgba(255,255,255,0.06)',display:'flex',alignItems:'flex-end',gap:'8px',background:'rgba(0,0,0,0.12)',flexShrink:0}}>
            <textarea
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="e.g.  Run calculator with expression: 45 * 2"
              rows={2}
              className="glass-input"
              style={{flex:1,padding:'10px 14px',fontSize:'12px',resize:'none',lineHeight:'1.55'}}
            />
            <button
              type="submit"
              id="terminal-send-btn"
              disabled={!chatInput.trim() || isSending}
              style={{padding:'10px',background:'#4f46e5',border:'none',borderRadius:'10px',color:'white',cursor:'pointer',display:'flex',alignItems:'center',justifyContent:'center',alignSelf:'flex-end',opacity:(!chatInput.trim()||isSending)?0.4:1,transition:'all 0.2s'}}
            >
              <Send size={14} />
            </button>
          </form>
        </div>

        {/* Skills panel */}
        <div className="lg:col-span-2 glass-card" style={{height:'540px',padding:'16px',display:'flex',flexDirection:'column'}}>
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:'12px',flexShrink:0}}>
            <div style={{display:'flex',alignItems:'center',gap:'6px'}}>
              <BookOpen size={13} style={{color:'rgba(255,255,255,0.35)'}} />
              <h2 style={{fontSize:'11px',fontWeight:600,textTransform:'uppercase',letterSpacing:'0.06em',color:'rgba(255,255,255,0.4)',margin:0}}>Skills Library</h2>
            </div>
            <span style={{fontSize:'9px',color:'rgba(255,255,255,0.22)',fontFamily:'monospace'}}>{skills.length} loaded</span>
          </div>

          {approvedSkills.length > 0 && (
            <div style={{display:'flex',flexWrap:'wrap',gap:'6px',marginBottom:'10px',flexShrink:0}}>
              {[...new Set(approvedSkills.map(s=>s.category||'General'))].map(cat => (
                <span key={cat} style={{fontSize:'9px',padding:'2px 8px',borderRadius:'999px',background:'rgba(99,102,241,0.1)',color:'rgba(165,180,252,0.7)',border:'1px solid rgba(99,102,241,0.15)',fontWeight:500}}>{cat}</span>
              ))}
            </div>
          )}

          <div style={{flex:1,overflowY:'auto',display:'flex',flexDirection:'column',gap:'8px',paddingRight:'2px'}}>
            {skills.map(skill => (
              <SkillCard key={skill.id} skill={skill} onClick={() => onSelectSkill(skill)} />
            ))}
            {skills.length === 0 && (
              <div style={{flex:1,display:'flex',flexDirection:'column',alignItems:'center',justifyContent:'center',textAlign:'center',padding:'24px',border:'1px dashed rgba(255,255,255,0.1)',borderRadius:'12px',gap:'10px',background:'rgba(255,255,255,0.02)'}}>
                <Sparkles size={24} style={{color:'#818cf8'}} />
                <div>
                  <p style={{fontSize:'12px',color:'white',fontWeight:700,margin:'0 0 4px'}}>No approved skills available.</p>
                  <p style={{fontSize:'10px',color:'rgba(255,255,255,0.4)',margin:'0 0 12px',lineHeight:'1.5',maxWidth:'240px'}}>
                    Create a new skill and submit it for approval to begin using the Orchestrator.
                  </p>
                  {onNavigateToCreate && (
                    <button
                      onClick={onNavigateToCreate}
                      style={{
                        padding:'6px 14px',
                        background:'#4f46e5',
                        color:'white',
                        border:'none',
                        borderRadius:'6px',
                        fontSize:'11px',
                        fontWeight:600,
                        cursor:'pointer',
                        display:'inline-flex',
                        alignItems:'center',
                        gap:'6px'
                      }}
                    >
                      <Plus size={13} />
                      Create Skill
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
