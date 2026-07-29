import json
import httpx
import time
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session

from ...config import settings
from ...services.skill_service import get_active_skills_with_latest_version
from ...services.execution_service import create_execution_record
from ..sandbox.runner import execute_skill_code
from ...schemas import AgentChatResponse

# Standard system prompt builder
def build_agent_system_prompt(active_tools: List[Dict[str, Any]]) -> str:
    tools_summary = ""
    for idx, tool in enumerate(active_tools):
        tools_summary += f"\n- Name: {tool['name']}\n  Description: {tool['description']}\n  Input Schema: {json.dumps(tool['schema'])}\n"
        if tool.get("instructions"):
            tools_summary += f"  Instructions: {tool['instructions']}\n"
        if tool.get("examples"):
            tools_summary += f"  Examples:\n"
            for ex in tool["examples"]:
                tools_summary += f"    - Example Name: {ex.get('name')}\n      Input: {json.dumps(ex.get('input'))}\n      Expected Output: {json.dumps(ex.get('output'))}\n"

    prompt = (
        "You are AGGROSO, a dynamic agent orchestrator. You are equipped with user-defined tools that run in a sandboxed runtime.\n"
        "Your task is to analyze user queries, determine if one of your active tools is required, extract parameters matching its JSON Schema, and invoke it.\n\n"
        f"--- ACTIVE TOOLS LIBRARY ---{tools_summary}\n"
        "--- SYSTEM PROTOCOL ---\n"
        "1. If a user query matches an active tool description, output a JSON tool call structure enclosed between '===TOOL_CALL_START===' and '===TOOL_CALL_END===', matching this format:\n"
        "   {\n"
        "     \"name\": \"tool_name\",\n"
        "     \"arguments\": {\"param1\": \"val1\"}\n"
        "   }\n"
        "2. Do NOT output code. Only output the parameters block to be processed by the sandbox execution engine.\n"
        "3. If no active tools match the query or if you have completed tool evaluation, reply conversationally.\n"
        "4. If a tool returns an execution error, format your reply explaining the issue and how the user can fix the input parameters.\n"
    )
    return prompt

class AIAgentManager:
    """
    Manages LLM API connections (OpenAI or Gemini compatibility via standard API calls).
    Includes auto-retry, prompt building, response parsing, validation, and history logging.
    """
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or getattr(settings, "OPENAI_API_KEY", None)
        self.endpoint = "https://api.openai.com/v1/chat/completions"

    def call_llm_with_retry(self, messages: List[Dict[str, str]], retries: int = 3, backoff: float = 1.0) -> Optional[str]:
        """
        Executes HTTP call to the LLM endpoint with retry logic for network and rate limit handling.
        """
        if not self.api_key:
            return None # Fallback to local parsing trigger

        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}"
        }
        payload = {
            "model": "gpt-4o-mini",
            "messages": messages,
            "temperature": 0.2
        }

        for attempt in range(retries):
            try:
                with httpx.Client(timeout=15.0) as client:
                    response = client.post(self.endpoint, headers=headers, json=payload)
                    if response.status_code == 200:
                        res_json = response.json()
                        return res_json["choices"][0]["message"]["content"]
                    elif response.status_code == 429: # Rate limit
                        time.sleep(backoff * (attempt + 1))
                    else:
                        time.sleep(0.5)
            except Exception as e:
                time.sleep(backoff * (attempt + 1))
        return None

    def parse_response(self, content: str) -> Dict[str, Any]:
        """
        Extracts and validates JSON tool calls formatted by the LLM output.
        """
        call_start = "===TOOL_CALL_START==="
        call_end = "===TOOL_CALL_END==="
        
        if call_start in content and call_end in content:
            try:
                json_part = content.split(call_start)[1].split(call_end)[0].strip()
                parsed = json.loads(json_part)
                return {
                    "type": "tool_call",
                    "name": parsed.get("name"),
                    "arguments": parsed.get("arguments", {}),
                    "raw_content": content
                }
            except Exception:
                pass
        return {
            "type": "conversational",
            "content": content
        }

def run_integrated_agent(db: Session, user_message: str, user_id: str, user_role: str = None, api_key: Optional[str] = None) -> AgentChatResponse:
    # 1. Gather approved skills tool specifications
    active_skills = get_active_skills_with_latest_version(db, user_id=user_id, user_role=user_role)
    tools_list = []
    tools_map = {}
    
    for skill, version in active_skills:
        try:
            in_schema = json.loads(version.input_schema)
        except Exception:
            in_schema = {}
        try:
            examples_list = json.loads(version.examples) if getattr(version, "examples", None) else []
        except Exception:
            examples_list = []
        tool_item = {
            "name": skill.name,
            "description": skill.description,
            "schema": in_schema,
            "instructions": getattr(version, "instructions", ""),
            "examples": examples_list
        }
        tools_list.append(tool_item)
        tools_map[skill.name] = (skill, version)

    # 2. Build system prompt
    system_prompt = build_agent_system_prompt(tools_list)
    
    # 3. Build context history (standard chat format)
    # In production, this can pull from a chat history DB. For now, we form the message stack.
    messages = [
        {"role": "system", "content": system_prompt},
        {"role": "user", "content": user_message}
    ]

    agent = AIAgentManager(api_key)
    
    # 4. Call LLM
    llm_content = agent.call_llm_with_retry(messages)
    
    if not llm_content:
        # Fallback to local rule-based match if LLM client fails or no API Key present
        from .orchestrator import run_agent_orchestrator
        print("[Orchestrator] API Key missing/LLM failed. Falling back to local orchestrator routing...")
        return run_agent_orchestrator(db, user_message, user_id, user_role=user_role)

    # 5. Parse response
    parsed = agent.parse_response(llm_content)

    if parsed["type"] == "tool_call" and parsed["name"] in tools_map:
        skill_name = parsed["name"]
        skill, version = tools_map[skill_name]
        arguments = parsed["arguments"]

        # Validate extracted args against input schema
        # In a real environment, we check Pydantic or jsonschema
        # 6. Execute in Sandbox
        start_time = time.perf_counter()
        try:
            allowed_tools = json.loads(version.allowed_tools) if getattr(version, "allowed_tools", None) else ["Calculator"]
        except Exception:
            allowed_tools = ["Calculator"]
        try:
            in_schema = json.loads(version.input_schema) if isinstance(version.input_schema, str) else (version.input_schema or {})
        except Exception:
            in_schema = {}
        max_execution_steps = version.max_execution_steps if getattr(version, "max_execution_steps", None) is not None else 5
        sandbox_res = execute_skill_code(version.code, arguments, allowed_tools=allowed_tools, max_execution_steps=max_execution_steps, input_schema=in_schema)
        duration_ms = (time.perf_counter() - start_time) * 1000

        # 7. Log History
        create_execution_record(
            db=db,
            version_id=version.id,
            user_id=user_id,
            status="success" if sandbox_res.success else "failure",
            duration=duration_ms,
            inputs=arguments,
            outputs=sandbox_res.output,
            error_msg=sandbox_res.error,
            console=sandbox_res.console
        )

        if sandbox_res.success:
            reply = (
                f"Agent matched query to tool **{skill_name}**.\n\n"
                f"**Sandbox Result**:\n```json\n{json.dumps(sandbox_res.output, indent=2)}\n```\n"
                f"**Execution time**: {duration_ms:.2f}ms"
            )
            status = "tool_success"
            failed_step = None
        else:
            err = sandbox_res.error or ""
            if "Validation Failed" in err or "[SCHEMA_ERROR]" in (sandbox_res.console or ""):
                failed_step = 2
            elif "not permitted" in err.lower() or "Tool is not permitted" in err:
                failed_step = 3
            elif "Approval Required" in err:
                failed_step = 4
            else:
                failed_step = 4
            reply = (
                f"Agent triggered tool **{skill_name}** but it failed.\n\n"
                f"**Sandbox Error**: {err}\n"
                f"**Logs**:\n```\n{sandbox_res.console}\n```"
            )
            status = "tool_failure"

        return AgentChatResponse(
            response=reply,
            tool_called=skill_name,
            tool_input=arguments,
            tool_output=sandbox_res.output if sandbox_res.success else None,
            status=status,
            failed_step=failed_step
        )

    # Conversational response
    return AgentChatResponse(
        response=parsed.get("content", llm_content),
        tool_called=None,
        tool_input=None,
        tool_output=None,
        status="conversational"
    )
