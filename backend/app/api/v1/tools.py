from fastapi import APIRouter, Depends
from typing import List, Dict, Any
from app.core.sandbox.registry import TOOL_REGISTRY
from app.models.all_models import User
from app.api.v1.auth import get_current_user

router = APIRouter(tags=["tools"])

@router.get("")
def get_registry_tools(current_user: User = Depends(get_current_user)) -> List[Dict[str, Any]]:
    return list(TOOL_REGISTRY.values())
