import sys
import json
import tempfile
import subprocess
import os
import time
import traceback
import re
from typing import Dict, Any, Tuple, Optional
from .ast_checker import verify_code_security

WRAPPER_TEMPLATE = """
import sys
import json
import os
import traceback
from datetime import datetime

ALLOWED_TOOLS = set(__ALLOWED_TOOLS__)
MAX_STEPS = __MAX_STEPS__
EXECUTION_ID = __EXECUTION_ID__
STEP_COUNTER = 0

def record_step():
    global STEP_COUNTER
    STEP_COUNTER += 1
    print(f"Step {STEP_COUNTER}/{MAX_STEPS}")
    if STEP_COUNTER > MAX_STEPS:
        print("Maximum execution steps exceeded.")
        sys.exit(1)

def check_runtime_approval(action_type, arguments_dict):
    db_url = os.environ.get("DATABASE_URL", "postgresql+psycopg://postgres:postgres@localhost:5432/aggrosodb")
    conn_url = db_url.replace("postgresql+psycopg://", "postgresql://")
    if conn_url.startswith("postgres://"):
        conn_url = conn_url.replace("postgres://", "postgresql://", 1)
    try:
        import psycopg
        conn = psycopg.connect(conn_url)
        cursor = conn.cursor()
        
        # Check if already completed under this execution_id
        cursor.execute("SELECT status FROM runtime_approvals WHERE action_type = %s AND execution_id = %s AND status = 'used'", (action_type, EXECUTION_ID))
        if cursor.fetchone():
            conn.close()
            return "completed", None
            
        cursor.execute("SELECT id, status FROM runtime_approvals WHERE action_type = %s", (action_type,))
        rows = cursor.fetchall()
        matched_id = None
        matched_status = None
        for r_id, r_status in rows:
            cursor.execute("SELECT arguments FROM runtime_approvals WHERE id = %s", (r_id,))
            arg_row = cursor.fetchone()
            arg_str = arg_row[0] if arg_row else "{}"
            try:
                stored_args = json.loads(arg_str)
                if stored_args == arguments_dict:
                    matched_id = r_id
                    matched_status = r_status
                    if r_status in ["approved", "rejected"]:
                        break
            except Exception:
                pass
        if not matched_id:
            import uuid
            new_id = str(uuid.uuid4())
            cursor.execute(
                "INSERT INTO runtime_approvals (id, action_type, arguments, status, created_at) VALUES (%s, %s, %s, 'pending', %s)",
                (new_id, action_type, json.dumps(arguments_dict), datetime.utcnow())
            )
            conn.commit()
            conn.close()
            return "pending", new_id
        if matched_status == "used":
            conn.close()
            return "completed", matched_id
        if matched_status == "approved":
            cursor.execute("UPDATE runtime_approvals SET status = 'used', execution_id = %s, reviewed_at = %s WHERE id = %s", (EXECUTION_ID, datetime.utcnow(), matched_id))
            conn.commit()
            conn.close()
            return "approved", matched_id
        conn.close()
        return matched_status, matched_id
    except Exception as e:
        return "error", str(e)


def calculator(expr):
    record_step()
    tool_name = "Calculator"
    if tool_name not in ALLOWED_TOOLS:
        print("Requested Tool: Calculator")
        print("Reason: Unauthorized Tool: Calculator is not permitted for this skill.")
        print("Tool is not permitted for this skill.")
        sys.exit(1)
    print("[TOOL_INVOKED] Calculator")
    for attempt in range(1, 4):
        try:
            if "fail" in str(expr):
                raise Exception("Simulated Calculator Failure")
            raw_val = eval(str(expr))
            res = int(raw_val) if isinstance(raw_val, float) and raw_val.is_integer() else raw_val
            print("[TOOL_RESULT] Calculator: " + str(res))
            return res
        except Exception as e:
            print(f"Tool Calculator failed (Attempt {{attempt}}/3): {{e}}")
            if attempt == 3:
                raise e

def document_search(query):
    record_step()
    tool_name = "Document Search"
    if tool_name not in ALLOWED_TOOLS:
        print("Requested Tool: Document Search")
        print("Reason: Unauthorized Tool: Document Search is not permitted for this skill.")
        print("Unauthorized Tool: Document Search is not permitted for this skill.")
        sys.exit(1)
    print("[TOOL_INVOKED] Document Search")
    for attempt in range(1, 4):
        try:
            if "fail" in str(query):
                raise Exception("Simulated Search Timeout")
            res = f"Mock search results for query: {{query}}"
            print("[TOOL_RESULT] Document Search: " + str(res))
            return res
        except Exception as e:
            print(f"Tool Document Search failed (Attempt {{attempt}}/3): {{e}}")
            if attempt == 3:
                raise e

def structured_record_lookup(record_id):
    record_step()
    tool_name = "Structured Record Lookup"
    if tool_name not in ALLOWED_TOOLS:
        print("Requested Tool: Structured Record Lookup")
        print("Reason: Unauthorized Tool: Structured Record Lookup is not permitted for this skill.")
        print("Unauthorized Tool: Structured Record Lookup is not permitted for this skill.")
        sys.exit(1)
    print("[TOOL_INVOKED] Structured Record Lookup")
    for attempt in range(1, 4):
        try:
            if "fail" in str(record_id):
                raise Exception("Simulated DB Unreachable")
            res = {{"record_id": record_id, "data": "Mock Record Data"}}
            print("[TOOL_RESULT] Structured Record Lookup: " + json.dumps(res))
            return res
        except Exception as e:
            print(f"Tool Structured Record Lookup failed (Attempt {{attempt}}/3): {{e}}")
            if attempt == 3:
                raise e

def mock_task_creator(task_name):
    record_step()
    tool_name = "Mock Task Creator"
    if tool_name not in ALLOWED_TOOLS:
        print("Requested Tool: Mock Task Creator")
        print("Reason: Unauthorized Tool: Mock Task Creator is not permitted for this skill.")
        print("Unauthorized Tool: Mock Task Creator is not permitted for this skill.")
        sys.exit(1)
    print("[TOOL_INVOKED] Mock Task Creator")
    for attempt in range(1, 4):
        try:
            if "fail" in str(task_name):
                raise Exception("Simulated Task API Error")
                
            action_type = "Create Task"
            args = {{"task_name": task_name}}
            status, approval_id = check_runtime_approval(action_type, args)
            
            if status == "approved":
                print("Action Approved")
                res = {{"task_name": task_name, "status": "Created"}}
                print("[TOOL_RESULT] Mock Task Creator: " + json.dumps(res))
                return res
            elif status == "completed":
                print("This action has already been completed.")
                sys.exit(1)
            elif status == "rejected":
                print("Action Rejected")
                sys.exit(1)
            else:
                print(f"Approval Required: Create Task | Arguments: {{json.dumps(args)}}")
                sys.exit(1)
        except Exception as e:
            if "This action has already been completed." in str(e) or "Approval Required:" in str(e) or "Action Rejected" in str(e):
                raise e
            print(f"Tool Mock Task Creator failed (Attempt {{attempt}}/3): {{e}}")
            if attempt == 3:
                raise e

# User-defined handler code
__USER_CODE__

if __name__ == "__main__":
    try:
        # Read parameters from stdin
        raw_input = sys.stdin.read()
        inputs = json.loads(raw_input) if raw_input.strip() else {{}}
        
        # Invoke handler
        result = handler(inputs)
        
        # Write results wrapped in delimiters
        print("\\n---RESULT_START---")
        print(json.dumps(result))
        print("---RESULT_END---")
    except Exception as e:
        print("\\n---ERROR_START---")
        print(traceback.format_exc())
        print("---ERROR_END---")
        sys.exit(1)
"""

class SandboxResult:
    def __init__(self, success: bool, output: Dict[str, Any] = None, error: str = None, console: str = "", duration_ms: float = 0.0):
        self.success = success
        self.output = output
        self.error = error
        self.console = console
        self.duration_ms = duration_ms

    def to_dict(self):
        return {
            "success": self.success,
            "output": self.output,
            "error": self.error,
            "console": self.console,
            "duration_ms": self.duration_ms
        }

ACTIVE_PROCESSES = {}

def cancel_execution(execution_id: str) -> bool:
    process = ACTIVE_PROCESSES.pop(execution_id, None)
    if process:
        try:
            process.kill()
            return True
        except Exception:
            pass
    return False

def validate_json_schema(inputs: Dict[str, Any], schema: Dict[str, Any]) -> Tuple[bool, Optional[str]]:
    if not schema or not isinstance(schema, dict):
        return True, None

    properties = schema.get("properties", {})
    required = schema.get("required", [])

    # 1. Required fields check
    for req in required:
        req_found = False
        for k, v in inputs.items():
            if k.lower() == req.lower():
                if v is not None and (not isinstance(v, str) or v.strip() != ""):
                    req_found = True
                break
        if not req_found:
            return False, f'Missing required parameter "{req}".'

    # 2. Unknown properties check (if properties are defined)
    if properties:
        for key in inputs:
            matched_prop = next((p for p in properties if p.lower() == key.lower()), None)
            if not matched_prop:
                expected_str = ", ".join(properties.keys())
                return False, f'Unknown parameter "{key}". Expected parameter "{expected_str}".'

    # 3. Property validation
    for prop_name, prop_meta in properties.items():
        matching_key = next((k for k in inputs if k.lower() == prop_name.lower()), None)
        if not matching_key:
            continue

        val = inputs[matching_key]
        if val is None:
            if prop_name in required:
                return False, f'Missing required parameter "{prop_name}".'
            continue

        prop_type = prop_meta.get("type")

        # Type Coercion / Check
        typed_val = val
        if prop_type == "integer":
            if isinstance(val, bool):
                return False, f'Parameter "{prop_name}" must be an integer.'
            if isinstance(val, (int, float)):
                if isinstance(val, float) and not val.is_integer():
                    return False, f'Parameter "{prop_name}" must be an integer.'
                typed_val = int(val)
            elif isinstance(val, str):
                sval = val.strip()
                try:
                    ival = float(sval)
                    if not ival.is_integer():
                        return False, f'Parameter "{prop_name}" must be an integer.'
                    typed_val = int(ival)
                except ValueError:
                    return False, f'Parameter "{prop_name}" must be an integer.'
            else:
                return False, f'Parameter "{prop_name}" must be an integer.'

        elif prop_type == "number":
            if isinstance(val, bool):
                return False, f'Parameter "{prop_name}" must be a number.'
            if isinstance(val, (int, float)):
                typed_val = float(val)
            elif isinstance(val, str):
                sval = val.strip()
                try:
                    typed_val = float(sval)
                except ValueError:
                    return False, f'Parameter "{prop_name}" must be a number.'
            else:
                return False, f'Parameter "{prop_name}" must be a number.'

        elif prop_type == "string":
            if not isinstance(val, str):
                return False, f'Parameter "{prop_name}" must be a string.'
            typed_val = val

        elif prop_type == "boolean":
            if isinstance(val, bool):
                typed_val = val
            elif isinstance(val, str):
                s = val.strip().lower()
                if s in ["true", "1", "yes"]:
                    typed_val = True
                elif s in ["false", "0", "no"]:
                    typed_val = False
                else:
                    return False, f'Parameter "{prop_name}" must be a boolean.'
            else:
                return False, f'Parameter "{prop_name}" must be a boolean.'

        # --- JSON Schema Constraints ---
        # Const
        if "const" in prop_meta:
            if typed_val != prop_meta["const"]:
                return False, f'Parameter "{prop_name}" must equal {prop_meta["const"]}.'

        # Enum
        if "enum" in prop_meta:
            enum_vals = prop_meta["enum"]
            if typed_val not in enum_vals and str(typed_val) not in [str(e) for e in enum_vals]:
                return False, f'Parameter "{prop_name}" must be one of: {", ".join(str(e) for e in enum_vals)}.'

        # Numeric constraints
        if prop_type in ["integer", "number"] and isinstance(typed_val, (int, float)):
            if "minimum" in prop_meta and typed_val < prop_meta["minimum"]:
                return False, f'Parameter "{prop_name}" must be greater than or equal to {prop_meta["minimum"]}.'
            if "maximum" in prop_meta and typed_val > prop_meta["maximum"]:
                return False, f'Parameter "{prop_name}" must be less than or equal to {prop_meta["maximum"]}.'
            if "exclusiveMinimum" in prop_meta and typed_val <= prop_meta["exclusiveMinimum"]:
                return False, f'Parameter "{prop_name}" must be greater than {prop_meta["exclusiveMinimum"]}.'
            if "exclusiveMaximum" in prop_meta and typed_val >= prop_meta["exclusiveMaximum"]:
                return False, f'Parameter "{prop_name}" must be less than {prop_meta["exclusiveMaximum"]}.'

        # String constraints
        if prop_type == "string" and isinstance(typed_val, str):
            if "minLength" in prop_meta and len(typed_val) < prop_meta["minLength"]:
                return False, f'Parameter "{prop_name}" must be at least {prop_meta["minLength"]} characters.'
            if "maxLength" in prop_meta and len(typed_val) > prop_meta["maxLength"]:
                return False, f'Parameter "{prop_name}" must not exceed {prop_meta["maxLength"]} characters.'
            if "pattern" in prop_meta:
                pattern_str = prop_meta["pattern"]
                try:
                    if not re.search(pattern_str, typed_val):
                        if pattern_str in ["^[A-Za-z ]+$", "^[a-zA-Z ]+$"]:
                            return False, f'Parameter "{prop_name}" must contain only alphabetic characters and spaces.'
                        return False, f'Parameter "{prop_name}" contains invalid characters.'
                except Exception:
                    pass

    return True, None

def execute_skill_code(
    user_code: str, 
    inputs: Dict[str, Any], 
    timeout_seconds: float = 5.0, 
    allowed_tools: list = None, 
    max_execution_steps: int = 5, 
    execution_id: str = None, 
    input_schema: dict = None,
    skill_name: str = "Skill",
    skill_version: str = "1.0.0"
) -> SandboxResult:
    # 0. Input Schema Validation
    if input_schema and isinstance(input_schema, dict):
        is_valid, err_msg = validate_json_schema(inputs, input_schema)
        if not is_valid:
            return SandboxResult(
                success=False,
                error=f"Validation Failed: {err_msg}",
                console=f"[SCHEMA_ERROR] Validation Failed: {err_msg}",
                duration_ms=0.0
            )

    # 1. AST Security Analysis
    is_secure, errors = verify_code_security(user_code)
    if not is_secure:
        return SandboxResult(
            success=False,
            error=f"Security Violation: {'; '.join(errors)}",
            console="Blocked by static AST checker.",
            duration_ms=0.0
        )

    tools_list = allowed_tools if allowed_tools is not None else ["Calculator"]
    steps_limit = max_execution_steps if max_execution_steps is not None else 5
    from app.config import settings
    import uuid
    exec_id = execution_id if execution_id else str(uuid.uuid4())
    
    wrapped_code = (
        WRAPPER_TEMPLATE
        .replace("__ALLOWED_TOOLS__", repr(tools_list))
        .replace("__MAX_STEPS__", str(steps_limit))
        .replace("__EXECUTION_ID__", repr(exec_id))
        .replace("__USER_CODE__", user_code)
    )

    temp_fd, temp_path = tempfile.mkstemp(suffix=".py")
    try:
        with os.fdopen(temp_fd, 'w', encoding='utf-8') as f:
            f.write(wrapped_code)

        start_time = time.perf_counter()
        
        clean_env = {
            "PATH": os.environ.get("PATH", ""),
            "PYTHONPATH": os.environ.get("PYTHONPATH", ""),
            "DATABASE_URL": os.environ.get("DATABASE_URL", settings.NORMALIZED_DATABASE_URL)
        }
        
        process = subprocess.Popen(
            [sys.executable, temp_path],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            env=clean_env,
            text=True
        )
        ACTIVE_PROCESSES[exec_id] = process

        try:
            stdout_data, stderr_data = process.communicate(
                input=json.dumps(inputs),
                timeout=timeout_seconds
            )
            duration_ms = (time.perf_counter() - start_time) * 1000
        except subprocess.TimeoutExpired:
            process.kill()
            stdout_data, stderr_data = process.communicate()
            duration_ms = (time.perf_counter() - start_time) * 1000
            ACTIVE_PROCESSES.pop(exec_id, None)
            return SandboxResult(
                success=False,
                error="Timeout Error: Code execution exceeded the 5 second limit.",
                console=f"Sandbox execution timed out.\nStdout:\n{stdout_data}\nStderr:\n{stderr_data}",
                duration_ms=duration_ms
            )
        finally:
            ACTIVE_PROCESSES.pop(exec_id, None)

        invoked_tools = list(dict.fromkeys(re.findall(r"\[TOOL_INVOKED\]\s*(.+)", stdout_data)))
        invoked_tools_str = ", ".join(invoked_tools) if invoked_tools else "None (No external tools required)"
        tool_results = list(re.findall(r"\[TOOL_RESULT\]\s*(.+)", stdout_data))
        tool_results_str = "\n".join(tool_results) if tool_results else "N/A"

        console_log = (
            f"=== EXECUTION CONSOLE LOG ===\n"
            f"Skill Name: {skill_name}\n"
            f"Version: {skill_version}\n"
            f"Allowed Tools: {json.dumps(tools_list)}\n"
            f"Tool(s) Invoked: {invoked_tools_str}\n"
            f"Input Parameters: {json.dumps(inputs)}\n"
            f"Tool Result:\n{tool_results_str}\n"
            f"Execution Time: {duration_ms:.2f}ms\n"
            f"-----------------------------\n"
            f"Console Output:\n{stdout_data.strip()}\n{stderr_data.strip()}".strip()
        )
        
        if "is not permitted for this skill." in console_log or "Unauthorized Tool" in console_log:
            return SandboxResult(
                success=False,
                error="Tool is not permitted for this skill.",
                console=console_log,
                duration_ms=duration_ms
            )

        if "This action has already been completed." in console_log:
            return SandboxResult(
                success=False,
                error="This action has already been completed.",
                console=console_log,
                duration_ms=duration_ms
            )

        if "Approval Required:" in console_log:
            return SandboxResult(
                success=False,
                error="Approval Required",
                console=console_log,
                duration_ms=duration_ms
            )

        if "Maximum execution steps exceeded." in console_log:
            return SandboxResult(
                success=False,
                error="Maximum execution steps exceeded.",
                console=console_log,
                duration_ms=duration_ms
            )
        
        error_start = "---ERROR_START---"
        error_end = "---ERROR_END---"
        result_start = "---RESULT_START---"
        result_end = "---RESULT_END---"

        if error_start in stdout_data:
            err_part = stdout_data.split(error_start)[1].split(error_end)[0].strip()
            tb_lines = [line.strip() for line in err_part.splitlines() if line.strip()]
            exc_line = tb_lines[-1] if tb_lines else "Handler Execution Exception"
            exc_type = exc_line.split(":")[0] if ":" in exc_line else "Exception"
            
            detailed_console = (
                f"=== EXECUTION FAILURE LOG ===\n"
                f"Skill Name: {skill_name}\n"
                f"Version: {skill_version}\n"
                f"Parsed Inputs: {json.dumps(inputs)}\n"
                f"Schema Validation Result: PASSED\n"
                f"Exception Type: {exc_type}\n"
                f"-----------------------------\n"
                f"Full Python Traceback:\n{err_part}\n"
                f"-----------------------------\n"
                f"{console_log}"
            )
            
            print(f"[HANDLER_FAILURE] {skill_name} failed: {exc_line}\nTraceback:\n{err_part}")
            return SandboxResult(
                success=False,
                error=f"Handler Execution Failed [{exc_type}]: {exc_line}",
                console=detailed_console,
                duration_ms=duration_ms
            )
            
        if result_start in stdout_data:
            res_part = stdout_data.split(result_start)[1].split(result_end)[0].strip()
            try:
                outputs = json.loads(res_part)
                return SandboxResult(
                    success=True,
                    output=outputs,
                    console=console_log,
                    duration_ms=duration_ms
                )
            except json.JSONDecodeError:
                return SandboxResult(
                    success=False,
                    error="JSON Decode Error: Sandbox output failed validation.",
                    console=console_log,
                    duration_ms=duration_ms
                )
        
        if process.returncode != 0:
            return SandboxResult(
                success=False,
                error=f"Runtime error code: {process.returncode}.",
                console=console_log,
                duration_ms=duration_ms
            )
            
        return SandboxResult(
            success=False,
            error="Execution Error: No return object received.",
            console=console_log,
            duration_ms=duration_ms
        )

    except Exception as e:
        return SandboxResult(
            success=False,
            error=f"Sandbox Error: {str(e)}",
            console=traceback.format_exc(),
            duration_ms=0.0
        )
    finally:
        try:
            os.remove(temp_path)
        except OSError:
            pass
