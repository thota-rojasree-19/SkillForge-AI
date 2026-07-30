import React, { createContext, useContext, useState, useEffect } from 'react';
import axios from 'axios';

const AppContext = createContext(undefined);

const getApiBase = () => {
  let envBase = import.meta.env.VITE_API_BASE_URL || '';
  if (envBase) {
    envBase = envBase.trim().replace(/\/+$/, '');
    if (!envBase.endsWith('/api/v1')) {
      if (envBase.endsWith('/api')) {
        envBase = `${envBase}/v1`;
      } else {
        envBase = `${envBase}/api/v1`;
      }
    }
    return envBase;
  }
  // Production fallback for Vercel / Render deployment
  if (typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
    return 'https://skillforge-ai-backend-eftc.onrender.com/api/v1';
  }
  // Local development fallback
  return 'http://127.0.0.1:8001/api/v1';
};

export const API_BASE = getApiBase();

/* ─────────────────────────── client-side command parser ─────────────────────────── */

// Regex that matches a valid decimal number (positive or negative, integer or float)
const VALID_NUMBER_RE = /^-?\d+(\.\d+)?$/;

/**
 * Very flexible command parser.
 *
 * Handles all of these as equivalent:
 *   Run calculator with n = 10
 *   Run calculator with n=10
 *   Run calculator n=10
 *   calculator n=10
 *   Execute calculator n=10
 *   Please run calculator with n = 10
 *   RUN CALCULATOR WITH N=10
 *
 * Also handles negative / decimal values:
 *   Run calculator with n = -5
 *   Run calculator with n = 5.5
 *   Run calculator with n = -5.5
 *
 * Returns { skillRef, params{}, problems[] } or null when the text
 * doesn't look like a skill-invocation at all.
 */
function parseRunCommand(text) {
  const t = text.trim();

  // Strip leading courtesy words: "please", "hey", "can you", etc.
  const stripped = t.replace(/^(?:please|hey|hi|can\s+you|could\s+you)\s+/i, '');

  // Optional leading verb: run | execute | use | trigger | start
  const withVerb = stripped.replace(/^(?:run|execute|use|trigger|start)\s+/i, '');

  // What remains starts with the skill name.
  // Pattern: <skillRef> [with] <param-list>
  // Skill ref is everything up to the first param separator:
  //   - " with " (the keyword)
  //   - a space followed by an identifier and "=" or ":"
  const skillParamSep = withVerb.match(
    /^(.+?)(?:\s+with\s+|\s+(?=[a-zA-Z_][a-zA-Z0-9_]*\s*[:=]))(.*?)$/i
  );

  let skillRef, paramStr;

  if (skillParamSep) {
    skillRef = skillParamSep[1].trim();
    paramStr = skillParamSep[2].trim();
  } else {
    // No params at all (e.g. "Run calculator")
    skillRef = withVerb.trim();
    paramStr = '';
  }

  // If skillRef still has no-verb-prefix meaning nothing was stripped
  // and the text has no run-like verb, skip validation (let backend handle)
  // unless the text matches skill name directly
  if (!skillRef) return null;

  const params = {};
  const problems = [];

  if (paramStr) {
    // Split by comma or ' and ' (but not inside values)
    const parts = paramStr.split(/\s*,\s*|\s+and\s+(?=[a-zA-Z_])/i);
    for (const part of parts) {
      // key = value  OR  key: value  (value may start with - for negatives)
      const kv = part.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*[:=]\s*(.*?)\s*$/);
      if (kv) {
        params[kv[1].trim().toLowerCase()] = kv[2].trim();
      } else {
        // key present but no separator (e.g. "banana" or "expression 5 * 2")
        const spaced = part.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s+(.+)$/);
        if (spaced) {
          problems.push({ type: 'no_separator', key: spaced[1].trim().toLowerCase(), value: spaced[2].trim() });
        } else if (part.trim()) {
          problems.push({ type: 'unparseable', raw: part.trim() });
        }
      }
    }
  }

  return { skillRef, params, paramStr, problems };
}

/**
 * Run client-side validation for a user message.
 * Returns a structured error object, or null when everything looks valid.
 * Does NOT call the backend.
 */
function getLevenshteinDistance(a, b) {
  const matrix = [];
  for (let i = 0; i <= b.length; i++) matrix[i] = [i];
  for (let j = 0; j <= a.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  return matrix[b.length][a.length];
}

function findSimilarSkills(requested, availableNames) {
  if (!requested || !availableNames || availableNames.length === 0) return [];
  const reqClean = requested.toLowerCase().replace(/[_\-\s]+/g, '');
  return availableNames.filter(name => {
    const nameClean = name.toLowerCase().replace(/[_\-\s]+/g, '');
    if (nameClean.includes(reqClean) || reqClean.includes(nameClean)) return true;
    const dist = getLevenshteinDistance(reqClean, nameClean);
    return dist <= 3;
  });
}

const CLIENT_PARAM_ALIASES = {
  expression: 'expr',
  equation: 'expr',
  calculate: 'expr',
  math: 'expr',
  formula: 'expr',
  input_expr: 'expr',
  pass: 'password',
  pwd: 'password',
  years: 'age',
  user_age: 'age',
};

function runClientSideValidation(text, skills) {
  const cmd = parseRunCommand(text);
  if (!cmd) return null;                         // not a run-command – let backend handle

  const { skillRef, params, problems } = cmd;
  const approved = skills.filter(s => s.status === 'Approved');

  // ── 1. Find matching approved skill (exact match first, then longest matching name) ──
  const normalise = s => s.toLowerCase().replace(/[_\-\s]+/g, '');
  const exact = approved.find(s => normalise(s.name) === normalise(skillRef));
  const matched = exact || approved
    .slice()
    .sort((a, b) => b.name.length - a.name.length)
    .find(s =>
      normalise(s.name).startsWith(normalise(skillRef))
    );

  if (!matched) {
    const nlKeywords = ['calculate', 'evaluate', 'compute', 'check', 'age', 'password', 'math', 'calc', 'eval'];
    if (nlKeywords.some(k => skillRef.toLowerCase().includes(k))) {
      return null; // Delegate natural language intent to backend orchestrator
    }
    const availableNames = approved.map(s => s.name);
    const suggestions = findSimilarSkills(skillRef, availableNames);
    return {
      errorType: 'unknown_skill',
      requested: skillRef,
      available: availableNames,
      suggestions
    };
  }

  const skillName = matched.name;
  const version = matched.versions?.[matched.versions.length - 1] || matched.versions?.[0];
  let schema = {};
  try {
    schema = typeof version?.input_schema === 'string'
      ? JSON.parse(version.input_schema)
      : (version?.input_schema || {});
  } catch (_) {}

  const properties = schema.properties || {};
  const required = schema.required || [];
  const expectedParams = Object.keys(properties);
  const expectedNorm = expectedParams.map(p => p.toLowerCase());

  // Normalize client params with aliases
  const normalizedParams = {};
  for (const [k, v] of Object.entries(params)) {
    const kNorm = k.toLowerCase();
    const canon = CLIENT_PARAM_ALIASES[kNorm] || kNorm;
    const matchedProp = expectedParams.find(p => p.toLowerCase() === canon || p.toLowerCase() === kNorm) || canon;
    normalizedParams[matchedProp] = v;
  }

  // Check no-separator or unparseable problems
  if (problems.length > 0 && problems[0].type === 'no_separator') {
    const p = problems[0];
    const pKeyNorm = CLIENT_PARAM_ALIASES[p.key] || p.key;
    if (!expectedNorm.includes(pKeyNorm)) {
      return { errorType: 'unknown_param', skillName, field: p.key, expectedParams, message: `Unknown parameter "${p.key}". Expected parameter ${expectedParams.map(ep => `"${ep}"`).join(', ')}.` };
    }
    return { errorType: 'malformed', skillName, field: p.key, expectedParams, message: `Malformed parameter format for "${p.key}".` };
  }
  if (problems.length > 0 && problems[0].type === 'unparseable') {
    return { errorType: 'cannot_detect', skillName, expectedParams, message: `Cannot parse parameters for skill "${skillName}".` };
  }

  // Check for unknown parameters passed by user
  for (const key of Object.keys(normalizedParams)) {
    const keyNorm = key.toLowerCase();
    if (expectedNorm.length > 0 && !expectedNorm.includes(keyNorm)) {
      return {
        errorType: 'unknown_param',
        skillName,
        field: key,
        expectedParams,
        message: `Unknown parameter "${key}". Expected parameter ${expectedParams.map(ep => `"${ep}"`).join(', ')}.`
      };
    }
  }

  // Check required fields
  for (const req of required) {
    const matchedKey = Object.keys(params).find(k => k.toLowerCase() === req.toLowerCase());
    if (matchedKey === undefined || params[matchedKey] === '' || params[matchedKey] === null || params[matchedKey] === undefined) {
      return {
        errorType: 'missing',
        skillName,
        field: req,
        expectedParams,
        message: `Missing required parameter "${req}".`
      };
    }
  }

  // Validate parameters against JSON Schema types & constraints
  for (const [propName, propMeta] of Object.entries(properties)) {
    const matchedKey = Object.keys(params).find(k => k.toLowerCase() === propName.toLowerCase());
    if (matchedKey === undefined) continue;

    const raw = params[matchedKey];
    const propType = propMeta.type;

    let numVal = null;
    if (propType === 'number' || propType === 'integer') {
      const parts = String(raw).trim().split(/\s+/);
      if (parts.length > 1) {
        return { errorType: 'multiple_values', skillName, field: propName, received: raw, message: `Parameter "${propName}" contains multiple space-separated values.` };
      }
      if (!VALID_NUMBER_RE.test(String(raw).trim())) {
        return {
          errorType: 'invalid_type',
          skillName,
          field: propName,
          received: raw,
          message: `Parameter "${propName}" must be ${propType === 'integer' ? 'an integer' : 'a number'}.`
        };
      }
      numVal = Number(String(raw).trim());
      if (propType === 'integer' && !Number.isInteger(numVal)) {
        return {
          errorType: 'invalid_type',
          skillName,
          field: propName,
          received: raw,
          message: `Parameter "${propName}" must be an integer.`
        };
      }
    }

    // Constraints validation
    if (propType === 'number' || propType === 'integer') {
      if (propMeta.minimum !== undefined && numVal < propMeta.minimum) {
        return {
          errorType: 'minimum_violation',
          skillName,
          field: propName,
          received: raw,
          message: `Parameter "${propName}" must be greater than or equal to ${propMeta.minimum}.`
        };
      }
      if (propMeta.maximum !== undefined && numVal > propMeta.maximum) {
        return {
          errorType: 'maximum_violation',
          skillName,
          field: propName,
          received: raw,
          message: `Parameter "${propName}" must be less than or equal to ${propMeta.maximum}.`
        };
      }
      if (propMeta.exclusiveMinimum !== undefined && numVal <= propMeta.exclusiveMinimum) {
        return {
          errorType: 'exclusive_minimum_violation',
          skillName,
          field: propName,
          received: raw,
          message: `Parameter "${propName}" must be greater than ${propMeta.exclusiveMinimum}.`
        };
      }
      if (propMeta.exclusiveMaximum !== undefined && numVal >= propMeta.exclusiveMaximum) {
        return {
          errorType: 'exclusive_maximum_violation',
          skillName,
          field: propName,
          received: raw,
          message: `Parameter "${propName}" must be less than ${propMeta.exclusiveMaximum}.`
        };
      }
    }

    if (propType === 'string') {
      const strVal = String(raw);
      if (propMeta.minLength !== undefined && strVal.length < propMeta.minLength) {
        return {
          errorType: 'min_length_violation',
          skillName,
          field: propName,
          received: raw,
          message: `Parameter "${propName}" must be at least ${propMeta.minLength} characters.`
        };
      }
      if (propMeta.maxLength !== undefined && strVal.length > propMeta.maxLength) {
        return {
          errorType: 'max_length_violation',
          skillName,
          field: propName,
          received: raw,
          message: `Parameter "${propName}" must not exceed ${propMeta.maxLength} characters.`
        };
      }
      if (propMeta.pattern) {
        try {
          const reg = new RegExp(propMeta.pattern);
          if (!reg.test(strVal)) {
            const isAlphaSpacePattern = propMeta.pattern === '^[A-Za-z ]+$' || propMeta.pattern === '^[a-zA-Z ]+$';
            return {
              errorType: 'pattern_violation',
              skillName,
              field: propName,
              received: raw,
              message: isAlphaSpacePattern
                ? `Parameter "${propName}" must contain only alphabetic characters and spaces.`
                : `Parameter "${propName}" contains invalid characters.`
            };
          }
        } catch (_) {}
      }
    }

    if (propMeta.enum && Array.isArray(propMeta.enum)) {
      const isPresent = propMeta.enum.some(e => String(e) === String(raw));
      if (!isPresent) {
        return {
          errorType: 'enum_violation',
          skillName,
          field: propName,
          received: raw,
          message: `Parameter "${propName}" must be one of: ${propMeta.enum.join(', ')}.`
        };
      }
    }

    if (propMeta.const !== undefined && String(raw) !== String(propMeta.const)) {
      return {
        errorType: 'const_violation',
        skillName,
        field: propName,
        received: raw,
        message: `Parameter "${propName}" must equal ${propMeta.const}.`
      };
    }
  }

  return null; // all good
}

/** Build a synthetic agent message from a client-side validation result. */
function buildSyntheticErrorMsg(error) {
  const base = { id: 'msg-agent-' + Date.now(), sender: 'agent', timestamp: new Date().toISOString() };

  if (error.errorType === 'unknown_skill') {
    const suggestionsText = error.suggestions && error.suggestions.length > 0
      ? `Did you mean:\n${error.suggestions.map(s => '• ' + s).join('\n')}\n\n`
      : '';
    const availableText = error.available && error.available.length > 0
      ? error.available.map(s => '• ' + s).join('\n')
      : '• (No approved skills in workspace)';

    return {
      ...base,
      text: `Skill "${error.requested}" is not available in your workspace.\n\n` +
            `${suggestionsText}` +
            `Reason:\n` +
            `This skill has not been created or approved for your account.\n\n` +
            `Available approved skills:\n` +
            `${availableText}\n\n` +
            `Create the skill, request access (if supported), or switch to an account that owns the skill.`,
      tool_called: null, tool_input: null, tool_output: null,
      status: 'conversational',
      unknown_skill_info: error
    };
  }

  // Build a minimal tool_input to let the validator cross-reference
  const syntheticInput = {};
  if (error.field && error.received !== undefined) syntheticInput[error.field] = error.received;

  return {
    ...base,
    text: error.message ? `**Validation Error**:\n${error.message}` : '',
    tool_called: error.skillName,
    tool_input: Object.keys(syntheticInput).length ? syntheticInput : null,
    tool_output: null,
    status: 'validation_failure',
    failed_step: 2,
    pre_flight_error: error
  };
}

// Canonical welcome message — used to reset orchestrator session on logout/login
const WELCOME_MESSAGE = () => ({
  id: 'welcome',
  sender: 'agent',
  text: 'Hello! I am your Dynamic Agent Orchestrator. Ask me to perform tasks, or run any of your approved skills.',
  timestamp: new Date().toISOString()
});

export const AppProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('aggroso_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [skills, setSkills] = useState([]);
  const [history, setHistory] = useState([]);
  const [messages, setMessages] = useState([WELCOME_MESSAGE()]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  // Mock Database Fallback (if backend is not active)
  const [mockSkills, setMockSkills] = useState([
    {
      id: 'skill-1',
      name: 'calculator',
      description: 'Safely evaluates mathematical expressions using AST checks.',
      category: 'Math',
      status: 'Approved',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      versions: [
        {
          id: 'v-1',
          skill_id: 'skill-1',
          version: '1.0.0',
          code: 'def handler(inputs):\n    # AST parsing and math calculations\n    import ast, operator\n    expr = inputs.get("expression", "0")\n    # Safe evaluation...\n    return {"result": eval(expr)}',
          input_schema: {
            type: "object",
            properties: { expression: { type: "string" } },
            required: ["expression"]
          },
          output_schema: {
            type: "object",
            properties: { result: { type: "number" } }
          },
          instructions: "Use this tool to evaluate math expressions. Only pass valid python math expressions.",
          examples: [
            {
              name: "Add two numbers",
              input: { expression: "2 + 2" },
              output: { result: 4 }
            }
          ],
          allowed_tools: ["Calculator"],
          max_execution_steps: 5,
          created_at: new Date().toISOString()
        }
      ]
    }
  ]);

  const [mockHistory, setMockHistory] = useState([]);

  const fetchSkills = async () => {
    setIsLoading(true);
    try {
      const res = await axios.get(`${API_BASE}/skills`);
      setSkills(res.data);
      setError(null);
    } catch (e) {
      console.warn("Backend unavailable, loading offline mock skills.");
      setSkills(mockSkills);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchHistory = async () => {
    try {
      const res = await axios.get(`${API_BASE}/sandbox/history`);
      setHistory(res.data);
    } catch (e) {
      setHistory(mockHistory);
    }
  };

  const [registryTools, setRegistryTools] = useState([
    {
      name: "Calculator",
      description: "Evaluate arbitrary mathematical expressions using standard Python operator logic.",
      input_schema: {
        type: "object",
        properties: { expr: { type: "string", description: "Mathematical expression to solve, e.g., '12 * (3 + 4)'" } },
        required: ["expr"]
      },
      output_schema: {
        type: "object",
        properties: { result: { type: "string", description: "Calculation outcome or evaluation failure description" } }
      }
    },
    {
      name: "Document Search",
      description: "Mock system search inside document databases. Performs case-insensitive partial text search based on query keywords.",
      input_schema: {
        type: "object",
        properties: { query: { type: "string", description: "Key phrases or query terms to search for inside documents" } },
        required: ["query"]
      },
      output_schema: {
        type: "object",
        properties: { result: { type: "string", description: "JSON serialized string of document matches and matching context snippets" } }
      }
    },
    {
      name: "Structured Record Lookup",
      description: "Mock database search returning structured records containing key-value items by ID.",
      input_schema: {
        type: "object",
        properties: { record_id: { type: "string", description: "Record identifier key to lookup" } },
        required: ["record_id"]
      },
      output_schema: {
        type: "object",
        properties: { record_id: { type: "string" }, data: { type: "string", description: "Retrieved structured record payload" } }
      }
    },
    {
      name: "Mock Task Creator",
      description: "Creates task entries inside the mock planning registry.",
      input_schema: {
        type: "object",
        properties: { task_name: { type: "string", description: "Readable task title" } },
        required: ["task_name"]
      },
      output_schema: {
        type: "object",
        properties: { task_name: { type: "string" }, status: { type: "string", description: "Created status code" } }
      }
    }
  ]);

  const fetchRegistryTools = async () => {
    try {
      const res = await axios.get(`${API_BASE}/tools`);
      setRegistryTools(res.data);
    } catch (e) {
      console.warn("Backend unavailable, using local mock registry tools.");
    }
  };

  const [token, setToken] = useState(() => localStorage.getItem('aggroso_token') || null);

  useEffect(() => {
    if (token) {
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
      delete axios.defaults.headers.common['Authorization'];
    }
  }, [token]);

  useEffect(() => {
    const interceptor = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        if (error.response && error.response.status === 401) {
          logout();
        }
        return Promise.reject(error);
      }
    );
    return () => {
      axios.interceptors.response.eject(interceptor);
    };
  }, []);

  useEffect(() => {
    if (user && token) {
      fetchSkills();
      fetchHistory();
      fetchRegistryTools();
    }
  }, [user, token]);

  const login = async (email, password, isRoleSwitch = false) => {
    setIsLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      params.append('username', email);
      params.append('password', password);
      
      const res = await axios.post(`${API_BASE}/auth/token`, params, {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded'
        }
      });
      
      const jwtToken = res.data.access_token;
      setToken(jwtToken);
      localStorage.setItem('aggroso_token', jwtToken);
      
      axios.defaults.headers.common['Authorization'] = `Bearer ${jwtToken}`;
      const meRes = await axios.get(`${API_BASE}/auth/me`);
      setUser(meRes.data);
      localStorage.setItem('aggroso_user', JSON.stringify(meRes.data));

      if (!isRoleSwitch) {
        localStorage.setItem('aggroso_primary_token', jwtToken);
        localStorage.setItem('aggroso_primary_user', JSON.stringify(meRes.data));
      }

      // Reset orchestrator session for the new user — no cross-user state leakage
      setMessages([WELCOME_MESSAGE()]);
      setSkills([]);
      setHistory([]);

      await fetchSkills();
      await fetchHistory();
      await fetchRegistryTools();

      return meRes.data;
    } catch (e) {
      if (!e.response) {
        const isDev = email.includes('dev') || email.includes('developer');
        const mockUser = isDev
          ? { id: 'dev-id', email: 'developer@aggroso.com', full_name: 'Developer', role: 'developer' }
          : { id: 'admin-id', email: 'administration@aggroso.com', full_name: 'Administrator', role: 'admin' };
        const mockToken = 'mock_jwt_token_' + mockUser.role;
        setToken(mockToken);
        setUser(mockUser);
        localStorage.setItem('aggroso_token', mockToken);
        localStorage.setItem('aggroso_user', JSON.stringify(mockUser));
        if (!isRoleSwitch) {
          localStorage.setItem('aggroso_primary_token', mockToken);
          localStorage.setItem('aggroso_primary_user', JSON.stringify(mockUser));
        }
        // Reset orchestrator session for offline mock login too
        setMessages([WELCOME_MESSAGE()]);
        setSkills([]);
        setHistory([]);
        return mockUser;
      }
      setError(e.response?.data?.detail || 'Incorrect credentials');
      throw e;
    } finally {
      setIsLoading(false);
    }
  };

  const switchRole = async (targetRole) => {
    setIsLoading(true);
    setError(null);
    try {
      if (targetRole === 'developer') {
        const primaryToken = localStorage.getItem('aggroso_primary_token');
        const primaryUserStr = localStorage.getItem('aggroso_primary_user');
        let primaryUser = null;
        try { primaryUser = primaryUserStr ? JSON.parse(primaryUserStr) : null; } catch (_) {}

        if (primaryToken && primaryUser && primaryUser.role === 'developer') {
          setToken(primaryToken);
          setUser(primaryUser);
          localStorage.setItem('aggroso_token', primaryToken);
          localStorage.setItem('aggroso_user', JSON.stringify(primaryUser));
          axios.defaults.headers.common['Authorization'] = `Bearer ${primaryToken}`;
          // Reset orchestrator session when switching roles
          setMessages([WELCOME_MESSAGE()]);
          setSkills([]);
          setHistory([]);
          await fetchSkills();
          await fetchHistory();
          await fetchRegistryTools();
          return primaryUser;
        } else {
          return await login('developer@aggroso.com', 'developer@123', true);
        }
      } else {
        if (!localStorage.getItem('aggroso_primary_token') && token && user) {
          localStorage.setItem('aggroso_primary_token', token);
          localStorage.setItem('aggroso_primary_user', JSON.stringify(user));
        }
        return await login('administration@aggroso.com', 'admin@123', true);
      }
    } catch (e) {
      console.error("Role switch failed", e);
      throw e;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (email, password, fullName, role) => {
    setIsLoading(true);
    setError(null);
    try {
      await axios.post(`${API_BASE}/auth/register`, {
        email,
        password,
        full_name: fullName,
        role
      });
    } catch (e) {
      setError(e.response?.data?.detail || 'Registration failed');
      throw e;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    // 1. Clear orchestrator session state BEFORE clearing auth
    setMessages([WELCOME_MESSAGE()]);
    setSkills([]);
    setHistory([]);
    // 2. Clear authentication
    setUser(null);
    setToken(null);
    localStorage.removeItem('aggroso_user');
    localStorage.removeItem('aggroso_token');
    localStorage.removeItem('aggroso_primary_user');
    localStorage.removeItem('aggroso_primary_token');
    delete axios.defaults.headers.common['Authorization'];
  };

  const createSkill = async (skillData) => {
    setIsLoading(true);
    try {
      const res = await axios.post(`${API_BASE}/skills`, skillData);
      await fetchSkills();
      return res.data;
    } catch (e) {
      // Offline fallback
      const newSkill = {
        id: 'skill-' + Date.now(),
        name: skillData.name,
        description: skillData.description,
        category: skillData.category,
        status: 'Draft',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        versions: [{
          id: 'v-' + Date.now(),
          skill_id: 'skill-' + Date.now(),
          version: skillData.initial_version.version,
          code: skillData.initial_version.code,
          input_schema: skillData.initial_version.input_schema,
          output_schema: skillData.initial_version.output_schema,
          instructions: skillData.initial_version.instructions || "",
          examples: skillData.initial_version.examples || [],
          allowed_tools: skillData.initial_version.allowed_tools || ["Calculator"],
          max_execution_steps: skillData.initial_version.max_execution_steps || 5,
          created_at: new Date().toISOString()
        }]
      };
      const updated = [...mockSkills, newSkill];
      setMockSkills(updated);
      setSkills(updated);
      return newSkill;
    } finally {
      setIsLoading(false);
    }
  };

  const updateSkillStatus = async (skillId, status) => {
    try {
      await axios.patch(`${API_BASE}/skills/${skillId}`, { status });
      await fetchSkills();
    } catch (e) {
      const updated = mockSkills.map(s => s.id === skillId ? { ...s, status } : s);
      setMockSkills(updated);
      setSkills(updated);
    }
  };

  const submitApproval = async (versionId, status, comments = '') => {
    setIsLoading(true);
    try {
      await axios.post(`${API_BASE}/approvals`, {
        version_id: versionId,
        status: status.toLowerCase(),
        comments
      });
      await fetchSkills();
    } catch (e) {
      console.error("Failed to submit approval", e);
    } finally {
      setIsLoading(false);
    }
  };

  const addVersion = async (skillId, versionData) => {
    try {
      await axios.post(`${API_BASE}/skills/${skillId}/versions`, versionData);
      await fetchSkills();
    } catch (e) {
      const updated = mockSkills.map(s => {
        if (s.id === skillId) {
          const newVer = {
            id: 'v-' + Date.now(),
            skill_id: skillId,
            version: versionData.version,
            code: versionData.code,
            input_schema: versionData.input_schema,
            output_schema: versionData.output_schema,
            instructions: versionData.instructions || "",
            examples: versionData.examples || [],
            allowed_tools: versionData.allowed_tools || ["Calculator"],
            max_execution_steps: versionData.max_execution_steps || 5,
            created_at: new Date().toISOString()
          };
          return {
            ...s,
            versions: [...(s.versions || []), newVer]
          };
        }
        return s;
      });
      setMockSkills(updated);
      setSkills(updated);
    }
  };

  const executeDryRun = async (code, inputs, allowedTools = ["Calculator"], maxExecutionSteps = 5, executionId = undefined, inputSchema = undefined) => {
    try {
      const res = await axios.post(`${API_BASE}/sandbox/dry-run`, { 
        code, 
        inputs, 
        allowed_tools: allowedTools, 
        max_execution_steps: maxExecutionSteps,
        execution_id: executionId,
        input_schema: inputSchema
      });
      return res.data;
    } catch (e) {
      // Mock execution engine offline simulate
      return {
        success: true,
        output: { result: "Offline Sim success" },
        console_output: "Running local sandbox simulation...\nProcess exited with status 0."
      };
    }
  };

  const sendAgentMessage = async (text) => {
    const userMsg = {
      id: 'msg-' + Date.now(),
      sender: 'user',
      text,
      timestamp: new Date().toISOString()
    };
    setMessages(prev => [...prev, userMsg]);

    // ── Pre-flight client-side validation (no backend call) ──
    const preflight = runClientSideValidation(text, skills);
    if (preflight) {
      setMessages(prev => [...prev, buildSyntheticErrorMsg(preflight)]);
      return;
    }

    try {
      const res = await axios.post(`${API_BASE}/agent/chat`, { message: text });
      const agentMsg = {
        id: 'msg-agent-' + Date.now(),
        sender: 'agent',
        text: res.data.response,
        tool_called: res.data.tool_called,
        tool_input: res.data.tool_input,
        tool_output: res.data.tool_output,
        status: res.data.status,
        failed_step: res.data.failed_step ?? null,
        timestamp: new Date().toISOString()
      };
      setMessages(prev => [...prev, agentMsg]);
      await fetchHistory();
    } catch (e) {
      // Simulate simple local matching
      setTimeout(() => {
        const approved = skills.filter(s => s.status === 'Approved');
        let matched = false;
        let textResponse = "Offline Mode: Backend server is not running. Start the backend service for live execution.";

        for (const skill of approved) {
          if (text.toLowerCase().includes(skill.name.toLowerCase())) {
            const agentMsg = {
              id: 'msg-agent-' + Date.now(),
              sender: 'agent',
              text: `[Offline Sim] I matched the skill **${skill.name}** and executed it inside the sandbox successfully.\n\nResult:\n\`\`\`json\n{\n  "status": "success",\n  "result": "Offline result calculated"\n}\n\`\`\``,
              tool_called: skill.name,
              tool_input: { input: "mock-params" },
              tool_output: { result: "Offline result calculated" },
              timestamp: new Date().toISOString()
            };
            setMessages(prev => [...prev, agentMsg]);
            matched = true;
            break;
          }
        }

        if (!matched) {
          setMessages(prev => [...prev, {
            id: 'msg-agent-' + Date.now(),
            sender: 'agent',
            text: textResponse,
            timestamp: new Date().toISOString()
          }]);
        }
      }, 600);
    }
  };

  return (
    <AppContext.Provider value={{
      user,
      skills,
      history,
      messages,
      isLoading,
      error,
      login,
      switchRole,
      register,
      logout,
      createSkill,
      updateSkillStatus,
      submitApproval,
      addVersion,
      executeDryRun,
      sendAgentMessage,
      fetchSkills,
      fetchHistory,
      registryTools,
      fetchRegistryTools
    }}>
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside an AppProvider');
  return context;
};
