from pydantic import BaseModel, EmailStr, Field
from typing import Optional, Dict, Any, List
from datetime import datetime

# --- AUTH & USER SCHEMAS ---

class UserBase(BaseModel):
    email: EmailStr
    full_name: Optional[str] = None
    role: str = "developer" # admin, developer

class UserCreate(UserBase):
    password: str

class UserResponse(UserBase):
    id: str
    is_active: bool = True
    created_at: datetime

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    email: Optional[str] = None
    role: Optional[str] = None

# --- SKILL SCHEMAS ---

class SkillExample(BaseModel):
    name: str
    input: Dict[str, Any]
    output: Dict[str, Any]

class SkillVersionBase(BaseModel):
    version: str
    code: str
    input_schema: Dict[str, Any]
    output_schema: Dict[str, Any]
    instructions: Optional[str] = ""
    examples: Optional[List[SkillExample]] = []
    allowed_tools: Optional[List[str]] = ["Calculator"]
    max_execution_steps: Optional[int] = 5

class SkillVersionCreate(SkillVersionBase):
    pass

class SkillVersionResponse(SkillVersionBase):
    id: str
    skill_id: str
    created_at: datetime

    class Config:
        from_attributes = True

class SkillBase(BaseModel):
    name: str
    description: Optional[str] = None
    category: Optional[str] = "General"

class SkillCreate(SkillBase):
    initial_version: SkillVersionCreate

class SkillUpdate(BaseModel):
    description: Optional[str] = None
    category: Optional[str] = None
    status: Optional[str] = None

class SkillResponse(SkillBase):
    id: str
    status: str
    created_by: str
    created_at: datetime
    updated_at: datetime
    versions: List[SkillVersionResponse] = []

    class Config:
        from_attributes = True

# --- APPROVAL SCHEMAS ---

class ApprovalCreate(BaseModel):
    version_id: str
    status: str # approved, rejected
    comments: Optional[str] = None

class ApprovalResponse(BaseModel):
    id: str
    skill_version_id: str
    reviewer_id: str
    status: str
    comments: Optional[str] = None
    reviewed_at: datetime

    class Config:
        from_attributes = True

# --- EXECUTION SCHEMAS ---

class DryRunRequest(BaseModel):
    code: str
    inputs: Dict[str, Any]
    allowed_tools: Optional[List[str]] = ["Calculator"]
    max_execution_steps: Optional[int] = 5
    execution_id: Optional[str] = None
    input_schema: Optional[Dict[str, Any]] = None

class ExecutionTriggerRequest(BaseModel):
    version_id: str
    inputs: Dict[str, Any]

class ExecutionStepResponse(BaseModel):
    id: str
    step_name: str
    status: str
    duration_ms: Optional[float] = None
    order_index: int

    class Config:
        from_attributes = True

class ExecutionResponse(BaseModel):
    id: str
    skill_version_id: str
    status: str
    execution_time_ms: float
    inputs: Optional[Dict[str, Any]] = None
    outputs: Optional[Dict[str, Any]] = None
    timestamp: datetime
    steps: List[ExecutionStepResponse] = []

    class Config:
        from_attributes = True

# --- ORCHESTRATION / AGENT CHAT SCHEMAS ---

class AgentChatRequest(BaseModel):
    message: str

class AgentChatResponse(BaseModel):
    response: str
    tool_called: Optional[str] = None
    tool_input: Optional[Dict[str, Any]] = None
    tool_output: Optional[Dict[str, Any]] = None
    status: str
    failed_step: Optional[int] = None  # 1-Select Skill, 2-Validate Input, 3-Verify Tools, 4-Execute, 5-Format
    error_code: Optional[str] = None
    invalid_parameter: Optional[str] = None
    suggested_example: Optional[str] = None

# --- VERSIONING / ENGINE SCHEMAS ---

class PublishRequest(BaseModel):
    skill_id: str
    version_id: str

class CompareRequest(BaseModel):
    version_a_id: str
    version_b_id: str

class RollbackRequest(BaseModel):
    skill_id: str
    version_id: str

class RerunRequest(BaseModel):
    execution_id: str

class RuntimeApprovalResponse(BaseModel):
    id: str
    action_type: str
    arguments: str
    status: str
    created_at: datetime
    reviewed_at: Optional[datetime] = None
    reviewed_by: Optional[str] = None

    class Config:
        from_attributes = True

class RuntimeApprovalDecisionRequest(BaseModel):
    decision: str
