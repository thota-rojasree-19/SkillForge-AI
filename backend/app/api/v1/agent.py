from fastapi import APIRouter, Depends, Header
from sqlalchemy.orm import Session
from typing import Optional
from ...database import get_db
from ...models import User
from ...schemas import AgentChatRequest, AgentChatResponse
from ...core.agent.llm_client import run_integrated_agent
from .auth import get_current_user

router = APIRouter(tags=["agent"])

@router.post("/chat", response_model=AgentChatResponse)
def execute_agent_chat(
    req: AgentChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
    x_api_key: Optional[str] = Header(None, alias="X-LLM-API-Key") # Allows passing API key in headers dynamically
):
    return run_integrated_agent(db, req.message, current_user.id, current_user.role, x_api_key)
