import re
import json
import ast
import operator as op_module
from sqlalchemy.orm import Session
from ...services.skill_service import get_active_skills_with_latest_version
from ...services.execution_service import create_execution_record
from ..sandbox.runner import execute_skill_code
from ...schemas import AgentChatResponse

# Keywords that signal the user is providing a mathematical expression
_EXPRESSION_ALIASES = {"expression", "expr", "formula", "equation"}

# Schema property names considered expression fields (string type expected)
_EXPR_PROP_NAMES = {"expr", "expression", "formula", "equation"}

def convert_skill_to_tool_schema(skill_name: str, description: str, input_schema: dict) -> dict:
    return {
        "type": "function",
        "function": {
            "name": skill_name,
            "description": description or f"Execute skill {skill_name}",
            "parameters": input_schema
        }
    }


def _try_extract_expression_from_text(text: str) -> str | None:
    """
    Check if the user explicitly wrote 'expression: <value>' or 'expr: <value>'.
    Captures everything after the colon/equals until end-of-string or a natural
    sentence boundary (newline). Returns the stripped expression string, or None.
    """
    # Matches: expression: <rest> OR expr: <rest> (case-insensitive)
    pattern = r"(?:expression|expr|formula|equation)\s*[:=]\s*(.+?)(?:\n|$)"
    match = re.search(pattern, text, re.IGNORECASE)
    if match:
        return match.group(1).strip()
    return None


def validate_math_expression(expr: str) -> bool:
    """
    Checks that the expression is a syntactically valid Python math expression.
    Returns True if valid, False otherwise.
    """
    if not expr or not expr.strip():
        return False
    try:
        tree = ast.parse(expr.strip(), mode="eval")
        # Walk to ensure only safe node types are present
        _SAFE_NODES = (
            ast.Expression, ast.BinOp, ast.UnaryOp, ast.Num, ast.Constant,
            ast.Add, ast.Sub, ast.Mult, ast.Div, ast.FloorDiv, ast.Mod,
            ast.Pow, ast.USub, ast.UAdd, ast.Call, ast.Name, ast.Load,
            ast.Attribute
        )
        for node in ast.walk(tree):
            if not isinstance(node, _SAFE_NODES):
                return False
        return True
    except (SyntaxError, ValueError):
        return False


def extract_parameters_from_text(text: str, schema: dict) -> dict:
    extracted = {}
    properties = schema.get("properties", {})
    if not properties:
        return extracted

    # Clean input text: strip leading verbs and courtesy words
    t = text.strip()
    t_clean = re.sub(r"^(?:please|hey|hi|can\s+you|could\s+you)\s+", "", t, flags=re.IGNORECASE)
    t_clean = re.sub(r"^(?:run|execute|use|trigger|start)\s+", "", t_clean, flags=re.IGNORECASE)

    # --- Priority: explicit expression keyword in user message ---
    user_expr = _try_extract_expression_from_text(text)
    if user_expr is not None:
        for prop_name in properties:
            if prop_name.lower() in _EXPR_PROP_NAMES:
                extracted[prop_name] = user_expr
        if not extracted:
            for prop_name, prop_meta in properties.items():
                if prop_meta.get("type", "string") == "string":
                    extracted[prop_name] = user_expr
                    break
        return extracted

    param_part = t_clean
    if " with " in param_part.lower():
        param_part = re.split(r"\s+with\s+", param_part, flags=re.IGNORECASE, maxsplit=1)[1]
    else:
        words = param_part.split(maxsplit=1)
        if len(words) > 1:
            param_part = words[1]

    parts = re.split(r"\s*,\s*|\s+and\s+(?=[a-zA-Z_])", param_part, flags=re.IGNORECASE)
    
    for part in parts:
        kv = re.match(r"^([a-zA-Z_][a-zA-Z0-9_]*)\s*[:=]\s*(.*?)\s*$", part.strip())
        if not kv:
            kv = re.match(r"^([a-zA-Z_][a-zA-Z0-9_]*)\s+(?:is|to|of)\s+(.*?)\s*$", part.strip(), re.IGNORECASE)
        
        if kv:
            key_raw = kv.group(1).strip()
            val_raw = kv.group(2).strip()
            matched_prop = next((p for p in properties if p.lower() == key_raw.lower()), None)
            if matched_prop:
                prop_meta = properties[matched_prop]
                ptype = prop_meta.get("type")
                if ptype in ["integer", "number"]:
                    try:
                        if ptype == "integer":
                            extracted[matched_prop] = int(float(val_raw))
                        else:
                            extracted[matched_prop] = float(val_raw)
                    except ValueError:
                        extracted[matched_prop] = val_raw
                elif ptype == "boolean":
                    extracted[matched_prop] = val_raw.lower() in ["true", "1", "yes"]
                else:
                    extracted[matched_prop] = val_raw
            else:
                extracted[key_raw] = val_raw

    if not extracted and len(properties) == 1:
        prop_name = list(properties.keys())[0]
        prop_meta = properties[prop_name]
        ptype = prop_meta.get("type")
        
        num_match = re.search(r"-?\d+(?:\.\d+)?", param_part)
        if ptype in ["integer", "number"] and num_match:
            try:
                extracted[prop_name] = int(num_match.group()) if ptype == "integer" else float(num_match.group())
            except ValueError:
                extracted[prop_name] = num_match.group()
        else:
            words = param_part.strip().split()
            if words:
                extracted[prop_name] = words[-1]

    for prop_name, prop_meta in properties.items():
        if prop_name not in extracted and "default" in prop_meta:
            extracted[prop_name] = prop_meta["default"]

    return extracted

def run_agent_orchestrator(db: Session, user_message: str, user_id: str, user_role: str = None) -> AgentChatResponse:
    # 1. Fetch active approved skills
    active_skills = get_active_skills_with_latest_version(db, user_id=user_id, user_role=user_role)
    
    tools = []
    for skill, version in active_skills:
        try:
            in_schema = json.loads(version.input_schema)
        except Exception:
            in_schema = {}
        tools.append({
            "skill": skill,
            "version": version,
            "schema": convert_skill_to_tool_schema(skill.name, skill.description, in_schema)
        })

    # 2. Match intent (sort tools by skill name length descending to avoid greedy substring mismatches)
    tools_sorted = sorted(tools, key=lambda t: len(t["skill"].name), reverse=True)
    matched_tool = None
    
    for tool in tools_sorted:
        name_raw = tool["skill"].name
        name_clean = name_raw.lower().replace("_", " ").replace("-", " ")
        msg_lower = user_message.lower()
        
        # Word boundary match or exact name match
        pattern = rf"\b{re.escape(name_raw.lower())}\b"
        if re.search(pattern, msg_lower) or (name_clean in msg_lower.replace("_", " ").replace("-", " ")):
            matched_tool = tool
            break

    if not matched_tool:
        # Extract requested skill name guess from user message
        req_clean = user_message.strip().lower()
        req_clean = re.sub(r"^(?:please|hey|hi|can\s+you|could\s+you)\s+", "", req_clean)
        req_clean = re.sub(r"^(?:run|execute|use|trigger|start)\s+", "", req_clean)
        req_skill = req_clean.split()[0] if req_clean.split() else "requested skill"

        # Compute suggestions among active approved tools available in user's workspace
        suggestions = []
        for t in tools:
            name = t["skill"].name
            n_clean = name.lower().replace("_", "").replace("-", "")
            r_clean = req_skill.lower().replace("_", "").replace("-", "")
            if n_clean in r_clean or r_clean in n_clean:
                suggestions.append(name)

        sugg_block = ""
        if suggestions:
            sugg_str = "\n".join([f"• {s}" for s in suggestions])
            sugg_block = f"Did you mean:\n{sugg_str}\n\n"

        avail_list = "\n".join([f"• {t['skill'].name}" for t in tools]) if tools else "• (No approved skills available)"

        reply = (
            f'Skill "{req_skill}" is not available in your workspace.\n\n'
            f'{sugg_block}'
            f'Reason:\n'
            f'This skill has not been created or approved for your account.\n\n'
            f'Available approved skills:\n'
            f'{avail_list}\n\n'
            f'Create the skill, request access (if supported), or switch to an account that owns the skill.'
        )
        return AgentChatResponse(
            response=reply,
            tool_called=None,
            tool_input=None,
            tool_output=None,
            status="conversational"
        )

    # 3. Extract inputs
    skill = matched_tool["skill"]
    version = matched_tool["version"]
    try:
        in_schema = json.loads(version.input_schema)
    except Exception:
        in_schema = {}

    extracted_params = extract_parameters_from_text(user_message, in_schema)

    # 3a. Validate math expression if an expression field was extracted
    expr_value = None
    for pname in extracted_params:
        if pname.lower() in _EXPR_PROP_NAMES:
            expr_value = extracted_params[pname]
            break
    if expr_value is not None and not validate_math_expression(expr_value):
        error_msg = f"Invalid mathematical expression: '{expr_value}'"
        create_execution_record(
            db=db,
            version_id=version.id,
            user_id=user_id,
            status="failure",
            duration=0.0,
            inputs=extracted_params,
            outputs=None,
            error_msg=error_msg,
            console=f"[EXPR_ERROR] {error_msg}"
        )
        return AgentChatResponse(
            response=(
                f"**Invalid mathematical expression**\n\n"
                f"The expression `{expr_value}` is not a valid mathematical expression.\n"
                f"Please enter a complete and valid expression, e.g.:\n"
                f"- `45 * 2`\n- `(5 + 7) / 3`\n- `12 * (5 + 8)`"
            ),
            tool_called=skill.name,
            tool_input=extracted_params,
            tool_output=None,
            status="validation_failure",
            failed_step=2
        )

    # 3b. JSON Schema Validation Pipeline (Stop execution if validation fails)
    from ..sandbox.runner import validate_json_schema
    is_valid, err_msg = validate_json_schema(extracted_params, in_schema)
    if not is_valid:
        create_execution_record(
            db=db,
            version_id=version.id,
            user_id=user_id,
            status="failure",
            duration=0.0,
            inputs=extracted_params,
            outputs=None,
            error_msg=err_msg,
            console=f"[SCHEMA_ERROR] Validation Failed: {err_msg}"
        )
        return AgentChatResponse(
            response=f"**Validation Error**:\n{err_msg}",
            tool_called=skill.name,
            tool_input=extracted_params,
            tool_output=None,
            status="validation_failure",
            failed_step=2
        )

    # 4. Sandbox run
    try:
        allowed_tools = json.loads(version.allowed_tools) if getattr(version, "allowed_tools", None) else ["Calculator"]
    except Exception:
        allowed_tools = ["Calculator"]
    max_execution_steps = version.max_execution_steps if getattr(version, "max_execution_steps", None) is not None else 5
    sandbox_result = execute_skill_code(
        version.code, 
        extracted_params, 
        allowed_tools=allowed_tools, 
        max_execution_steps=max_execution_steps, 
        input_schema=in_schema,
        skill_name=skill.name,
        skill_version=version.version
    )

    # Extract invoked tool(s) from console output
    invoked_match = re.search(r"Tool\(s\) Invoked:\s*(.+)", sandbox_result.console)
    invoked_tools_str = invoked_match.group(1).strip() if invoked_match else "None (No external tools required)"

    # 5. Log details in Database
    create_execution_record(
        db=db,
        version_id=version.id,
        user_id=user_id,
        status="success" if sandbox_result.success else "failure",
        duration=sandbox_result.duration_ms,
        inputs=extracted_params,
        outputs=sandbox_result.output,
        error_msg=sandbox_result.error,
        console=sandbox_result.console
    )

    if sandbox_result.success:
        response_text = (
            f"I have successfully executed the skill **{skill.name}** (version {version.version}) "
            f"in an isolated sandbox.\n\n"
            f"**Execution duration**: {sandbox_result.duration_ms:.2f}ms\n\n"
            f"**Result Output**:\n```json\n{json.dumps(sandbox_result.output, indent=2)}\n```"
        )
        status = "tool_success"
        failed_step = None
    else:
        err = sandbox_result.error or ""
        # Determine which step actually failed
        if "Validation Failed" in err or "[SCHEMA_ERROR]" in (sandbox_result.console or ""):
            failed_step = 3  # Schema Validation
        elif "not permitted" in err.lower() or "Unauthorized Tool" in err:
            failed_step = 4  # Allowed Tool Verification
        elif "Approval Required" in err:
            failed_step = 7  # Handler Execution (pending approval)
        else:
            failed_step = 7  # Handler Execution
        response_text = (
            f"I attempted to run the skill **{skill.name}** but encountered an error inside the execution sandbox.\n\n"
            f"**Error**: {err or 'Runtime Error'}\n\n"
            f"**Console Logs**:\n```\n{sandbox_result.console}\n```"
        )
        status = "tool_failure"

    return AgentChatResponse(
        response=response_text,
        tool_called=skill.name,
        tool_input=extracted_params,
        tool_output=sandbox_result.output if sandbox_result.success else None,
        status=status,
        failed_step=failed_step
    )
