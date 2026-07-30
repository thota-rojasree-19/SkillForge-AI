import re
import json
import ast
import operator as op_module
from sqlalchemy.orm import Session
from ...services.skill_service import get_active_skills_with_latest_version
from ...services.execution_service import create_execution_record
from ..sandbox.runner import execute_skill_code
from ...schemas import AgentChatResponse

# Parameter aliases dictionary mapping common synonyms to canonical schema property names
PARAM_ALIASES = {
    "expression": "expr",
    "equation": "expr",
    "formula": "expr",
    "math": "expr",
    "calculation": "expr",
    "calculate": "expr",
    "eval": "expr",
    "evaluate": "expr",
    "compute": "expr",
    "input_expr": "expr",
    "password": "password",
    "pass": "password",
    "pwd": "password",
    "age": "age",
    "years": "age",
    "user_age": "age",
}

# Tool aliases mapping
TOOL_ALIASES = {
    "calculator": ["calculator", "calc", "calculate", "eval", "evaluate", "compute", "math"],
    "age_checker": ["age_checker", "age checker", "agecheck", "check age", "age_check", "age is", "age"],
    "password_strength_checker": ["password_strength_checker", "password strength checker", "password checker", "password strength", "check password", "password_check"]
}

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
    Check if the user wrote an expression, e.g.:
    'Calculate (25+15)*2', 'Evaluate 50/5', 'Compute 9*8',
    'Run calculator with expr=(25+15)*2', 'expression (25+15)*2', etc.
    """
    # 1. Matches key=val or key: val or key val where key is a math alias
    p1 = r"\b(?:expression|equation|formula|math|calculation|expr)\b\s*[:=]?\s*([^\n,]+)"
    m1 = re.search(p1, text, re.IGNORECASE)
    if m1:
        val = m1.group(1).strip()
        val = re.sub(r"^\b(?:expression|equation|formula|math|calculation|expr)\b\s*", "", val, flags=re.IGNORECASE).strip()
        if val:
            return val

    # 2. Matches leading verbs 'Calculate ...', 'Evaluate ...', 'Compute ...'
    p2 = r"^\s*\b(?:calculate|evaluate|compute|eval|math|calc)\b\s*(.+?)(?:\n|$)"
    m2 = re.search(p2, text, re.IGNORECASE)
    if m2:
        val = m2.group(1).strip()
        # Remove leading "with ..." or "expression ..." if present
        val = re.sub(r"^(?:with\s+)?(?:expression|equation|formula|math|calculation|expr)?\s*[:=]?\s*", "", val, flags=re.IGNORECASE).strip()
        if val:
            return val

    # 3. Direct math expression regex check (e.g. (25+15)*2, 50/5, 9*8)
    math_match = re.search(r"([\d\.\s\+\-\*\/\(\)]+[\+\-\*\/\(\)][\d\.\s\+\-\*\/\(\)]+)", text)
    if math_match:
        return math_match.group(1).strip()

    return None


def validate_math_expression(expr: str) -> bool:
    """
    Checks that the expression is a syntactically valid Python math expression.
    Must contain numbers and operators. Rejects arbitrary strings like 'hello' or code statements.
    """
    if not expr or not isinstance(expr, str):
        return False
    e = expr.strip().strip('"\'')
    if not e:
        return False
    # Must contain at least one digit or math symbol
    if not re.search(r"[\d\+\-\*\/\(\)]", e):
        return False
    # Reject strings containing only letters/identifiers (e.g. 'hello', 'import os')
    if re.search(r"^[a-zA-Z_\s]+$", e):
        return False
    try:
        tree = ast.parse(e, mode="eval")
        _STRICT_SAFE_NODES = (
            ast.Expression, ast.BinOp, ast.UnaryOp, ast.Num, ast.Constant,
            ast.Add, ast.Sub, ast.Mult, ast.Div, ast.FloorDiv, ast.Mod,
            ast.Pow, ast.USub, ast.UAdd
        )
        for node in ast.walk(tree):
            if not isinstance(node, _STRICT_SAFE_NODES):
                return False
        return True
    except (SyntaxError, ValueError, Exception):
        return False


def extract_parameters_from_text(text: str, schema: dict, skill_name: str = "") -> tuple[dict, dict]:
    raw_extracted = {}
    normalized_params = {}
    properties = schema.get("properties", {})
    if not properties:
        return raw_extracted, normalized_params

    t = text.strip()
    t_clean = re.sub(r"^(?:please|hey|hi|can\s+you|could\s+you)\s+", "", t, flags=re.IGNORECASE)
    t_clean = re.sub(r"^(?:run|execute|use|trigger|start)\s+", "", t_clean, flags=re.IGNORECASE)

    # --- Case 1: Skill is calculator OR schema has expr/expression ---
    if skill_name == "calculator" or "expr" in properties or "expression" in properties:
        expr_val = _try_extract_expression_from_text(text)
        if expr_val is not None:
            raw_extracted["expression_raw"] = expr_val
            target_prop = "expr" if "expr" in properties else "expression"
            normalized_params[target_prop] = expr_val
            return raw_extracted, normalized_params

    # --- Case 2: Key=Value or Key: Value or Key is Value pairs ---
    param_part = t_clean
    if " with " in param_part.lower():
        param_part = re.split(r"\s+with\s+", param_part, flags=re.IGNORECASE, maxsplit=1)[1]
    else:
        words = param_part.split(maxsplit=1)
        if len(words) > 1 and not any(op in words[0] for op in ["=", ":"]):
            param_part = words[1]

    parts = re.split(r"\s*,\s*|\s+and\s+(?=[a-zA-Z_])", param_part, flags=re.IGNORECASE)
    
    for part in parts:
        kv = re.match(r"^([a-zA-Z_][a-zA-Z0-9_]*)\s*[:=]\s*(.*?)\s*$", part.strip())
        if not kv:
            kv = re.match(r"^([a-zA-Z_][a-zA-Z0-9_]*)\s+(?:is|to|of)\s+(.*?)\s*$", part.strip(), re.IGNORECASE)
        
        if kv:
            key_raw = kv.group(1).strip().lower()
            val_raw = kv.group(2).strip()
            raw_extracted[key_raw] = val_raw

            canon_key = PARAM_ALIASES.get(key_raw, key_raw)
            matched_prop = next((p for p in properties if p.lower() in [key_raw, canon_key]), canon_key)

            prop_meta = properties.get(matched_prop, {})
            ptype = prop_meta.get("type")
            if ptype in ["integer", "number"]:
                try:
                    normalized_params[matched_prop] = int(float(val_raw)) if ptype == "integer" else float(val_raw)
                except ValueError:
                    normalized_params[matched_prop] = val_raw
            elif ptype == "boolean":
                normalized_params[matched_prop] = val_raw.lower() in ["true", "1", "yes"]
            else:
                normalized_params[matched_prop] = val_raw

    # --- Case 3: Fallback extraction for single parameter skills ---
    if not normalized_params and len(properties) == 1:
        prop_name = list(properties.keys())[0]
        prop_meta = properties[prop_name]
        ptype = prop_meta.get("type")
        
        num_match = re.search(r"-?\d+(?:\.\d+)?", param_part)
        if ptype in ["integer", "number"] and num_match:
            raw_extracted["number_val"] = num_match.group()
            try:
                normalized_params[prop_name] = int(num_match.group()) if ptype == "integer" else float(num_match.group())
            except ValueError:
                normalized_params[prop_name] = num_match.group()
        elif ptype == "string":
            val_str = re.sub(r"^(?:of|is|to|for|with)\s+", "", param_part.strip(), flags=re.IGNORECASE)
            val_str = re.sub(r"^(?:password\s+strength\s+of|password\s+strength|password|strength\s+of|strength)\s+", "", val_str, flags=re.IGNORECASE).strip()
            if val_str:
                raw_extracted["string_val"] = val_str
                normalized_params[prop_name] = val_str

    # Fill defaults
    for prop_name, prop_meta in properties.items():
        if prop_name not in normalized_params and "default" in prop_meta:
            normalized_params[prop_name] = prop_meta["default"]

    return raw_extracted, normalized_params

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

    # 2. Intent matching & Automatic Skill Inference (Requirements 5 & 6)
    msg_lower = user_message.lower().strip()
    msg_clean = re.sub(r"^(?:please|hey|hi|can\s+you|could\s+you)\s+", "", msg_lower)
    msg_clean = re.sub(r"^(?:run|execute|use|trigger|start)\s+", "", msg_clean)

    matched_tool = None
    detected_intent = None

    # Requirement 6 Inference Rules:
    # Calculate... / Evaluate... / Compute... -> calculator
    if re.search(r"^\b(?:calculate|evaluate|compute|math|eval|calc)\b", msg_clean) or re.search(r"[\d\.\s\+\-\*\/\(\)]+[\+\-\*\/\(\)][\d\.\s\+\-\*\/\(\)]+", user_message):
        matched_tool = next((t for t in tools if t["skill"].name == "calculator"), None)
        if matched_tool:
            detected_intent = "calculator_inference"

    # Age... / Check age... -> age_checker
    if not matched_tool and re.search(r"\b(?:check\s+age|age\s+is|age_checker|age\s+checker|age)\b", msg_clean):
        matched_tool = next((t for t in tools if t["skill"].name == "age_checker"), None)
        if matched_tool:
            detected_intent = "age_checker_inference"

    # Password... / Check password... -> password_strength_checker
    if not matched_tool and re.search(r"\b(?:check\s+password|password\s+strength|password_strength_checker|password\s+checker|password)\b", msg_clean):
        matched_tool = next((t for t in tools if t["skill"].name == "password_strength_checker"), None)
        if matched_tool:
            detected_intent = "password_checker_inference"

    # Standard tool name & alias match if not matched above
    if not matched_tool:
        tools_sorted = sorted(tools, key=lambda t: len(t["skill"].name), reverse=True)
        for tool in tools_sorted:
            name_raw = tool["skill"].name
            name_lower = name_raw.lower()
            name_clean = name_lower.replace("_", " ").replace("-", " ")

            if re.search(rf"\b{re.escape(name_lower)}\b", msg_clean) or (name_clean in msg_clean.replace("_", " ").replace("-", " ")):
                matched_tool = tool
                detected_intent = f"direct_skill_match ({name_raw})"
                break

            aliases = TOOL_ALIASES.get(name_lower, [])
            for alias in aliases:
                alias_clean = alias.replace("_", " ").replace("-", " ")
                if re.search(rf"\b{re.escape(alias)}\b", msg_clean) or (alias_clean in msg_clean.replace("_", " ").replace("-", " ")):
                    matched_tool = tool
                    detected_intent = f"tool_alias_match ({alias})"
                    break
            if matched_tool:
                break

    if not matched_tool:
        req_clean = user_message.strip().lower()
        req_clean = re.sub(r"^(?:please|hey|hi|can\s+you|could\s+you)\s+", "", req_clean)
        req_clean = re.sub(r"^(?:run|execute|use|trigger|start)\s+", "", req_clean)
        req_skill = req_clean.split()[0] if req_clean.split() else "requested skill"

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

    # 3. Extract inputs and normalize parameter aliases (Requirements 2, 3, 5, 7)
    skill = matched_tool["skill"]
    version = matched_tool["version"]
    try:
        in_schema = json.loads(version.input_schema)
    except Exception:
        in_schema = {}

    extracted_raw, final_params = extract_parameters_from_text(user_message, in_schema, skill.name)

    # Requirement 7 Parser Logging (Safe against Windows console charmap encoding errors)
    try:
        print(f"\n[NLP_PARSER] User Query: {user_message.encode('ascii', 'backslashreplace').decode('ascii')}")
        print(f"[NLP_PARSER] Detected Intent: {detected_intent}")
        print(f"[NLP_PARSER] Matched Skill: {skill.name} (v{version.version})")
        print(f"[NLP_PARSER] Extracted Parameters: {extracted_raw}")
        print(f"[NLP_PARSER] Normalized Aliases: {final_params}")
        print(f"[NLP_PARSER] Final JSON sent to sandbox: {json.dumps(final_params)}\n")
    except Exception:
        pass

    # 3a. Skill Specific Robustness Validation & Error Handling
    if skill.name == "calculator" or "expr" in final_params or "expression" in final_params:
        expr_value = final_params.get("expr") or final_params.get("expression")
        if expr_value is not None:
            # Strip surrounding quotes if present
            if isinstance(expr_value, str):
                expr_value = expr_value.strip().strip('"\'')
                final_params["expr"] = expr_value
            if not validate_math_expression(str(expr_value)):
                error_msg = f"The expression '{expr_value}' is not a valid mathematical expression."
                create_execution_record(
                    db=db,
                    version_id=version.id,
                    user_id=user_id,
                    status="failure",
                    duration=0.0,
                    inputs=final_params,
                    outputs=None,
                    error_msg=error_msg,
                    console=f"[EXPR_ERROR] {error_msg}"
                )
                return AgentChatResponse(
                    response=(
                        f"**Invalid Mathematical Expression**\n\n"
                        f"The value `{expr_value}` is not a valid mathematical expression.\n"
                        f"Please enter a complete and valid expression, e.g.: `(25 + 15) * 2`"
                    ),
                    tool_called=skill.name,
                    tool_input=final_params,
                    tool_output=None,
                    status="validation_failure",
                    failed_step=2,
                    error_code="INVALID_MATHEMATICAL_EXPRESSION",
                    invalid_parameter="expr",
                    suggested_example="(25 + 15) * 2"
                )

    if skill.name == "age_checker" or "age" in final_params:
        age_val = final_params.get("age")
        if age_val is not None:
            if not isinstance(age_val, (int, float)) and not str(age_val).isdigit():
                error_msg = f"Age must be a valid integer number, received '{age_val}'."
                create_execution_record(db=db, version_id=version.id, user_id=user_id, status="failure", duration=0.0, inputs=final_params, outputs=None, error_msg=error_msg, console=f"[AGE_ERROR] {error_msg}")
                return AgentChatResponse(
                    response=f"**Validation Error**: {error_msg}\nSuggested example: `22`",
                    tool_called=skill.name, tool_input=final_params, tool_output=None, status="validation_failure", failed_step=2,
                    error_code="INVALID_AGE_FORMAT", invalid_parameter="age", suggested_example="22"
                )
            try:
                age_num = int(age_val)
                if age_num < 0:
                    error_msg = "Age cannot be negative."
                    create_execution_record(db=db, version_id=version.id, user_id=user_id, status="failure", duration=0.0, inputs=final_params, outputs=None, error_msg=error_msg, console=f"[AGE_ERROR] {error_msg}")
                    return AgentChatResponse(
                        response=f"**Validation Error**: {error_msg}\nSuggested example: `22`",
                        tool_called=skill.name, tool_input=final_params, tool_output=None, status="validation_failure", failed_step=2,
                        error_code="AGE_NEGATIVE", invalid_parameter="age", suggested_example="22"
                    )
                if age_num > 130:
                    error_msg = f"Age {age_num} exceeds maximum realistic limit (130)."
                    create_execution_record(db=db, version_id=version.id, user_id=user_id, status="failure", duration=0.0, inputs=final_params, outputs=None, error_msg=error_msg, console=f"[AGE_ERROR] {error_msg}")
                    return AgentChatResponse(
                        response=f"**Validation Error**: {error_msg}\nSuggested example: `65`",
                        tool_called=skill.name, tool_input=final_params, tool_output=None, status="validation_failure", failed_step=2,
                        error_code="AGE_EXCEEDS_MAX", invalid_parameter="age", suggested_example="65"
                    )
                final_params["age"] = age_num
            except (ValueError, TypeError):
                pass

    if skill.name == "password_strength_checker" or "password" in final_params:
        pwd_val = final_params.get("password")
        if pwd_val is None or (isinstance(pwd_val, str) and not pwd_val.strip()):
            error_msg = "Password string cannot be empty or blank."
            create_execution_record(db=db, version_id=version.id, user_id=user_id, status="failure", duration=0.0, inputs=final_params, outputs=None, error_msg=error_msg, console=f"[PASSWORD_ERROR] {error_msg}")
            return AgentChatResponse(
                response=f"**Validation Error**: {error_msg}\nSuggested example: `Skill@123`",
                tool_called=skill.name, tool_input=final_params, tool_output=None, status="validation_failure", failed_step=2,
                error_code="PASSWORD_EMPTY", invalid_parameter="password", suggested_example="Skill@123"
            )
        if isinstance(pwd_val, str):
            final_params["password"] = pwd_val.strip().strip('"\'')

    # 3b. JSON Schema Validation Pipeline (Stop execution if validation fails)
    from ..sandbox.runner import validate_json_schema
    is_valid, err_msg = validate_json_schema(final_params, in_schema)
    if not is_valid:
        create_execution_record(
            db=db,
            version_id=version.id,
            user_id=user_id,
            status="failure",
            duration=0.0,
            inputs=final_params,
            outputs=None,
            error_msg=err_msg,
            console=f"[SCHEMA_ERROR] Validation Failed: {err_msg}"
        )
        return AgentChatResponse(
            response=f"**Validation Error**:\n{err_msg}",
            tool_called=skill.name,
            tool_input=final_params,
            tool_output=None,
            status="validation_failure",
            failed_step=2,
            error_code="SCHEMA_VALIDATION_FAILED",
            invalid_parameter="schema"
        )

    # 4. Sandbox run
    try:
        allowed_tools = json.loads(version.allowed_tools) if getattr(version, "allowed_tools", None) else ["Calculator"]
    except Exception:
        allowed_tools = ["Calculator"]
    max_execution_steps = version.max_execution_steps if getattr(version, "max_execution_steps", None) is not None else 5
    sandbox_result = execute_skill_code(
        version.code, 
        final_params, 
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
        inputs=final_params,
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
        tool_input=final_params,
        tool_output=sandbox_result.output if sandbox_result.success else None,
        status=status,
        failed_step=failed_step
    )
