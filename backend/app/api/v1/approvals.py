from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from ...database import get_db
from ...models import User
from ...schemas import ApprovalCreate, ApprovalResponse
from ...services import skill_service
from .auth import get_current_user

router = APIRouter(tags=["approvals"])

@router.post("", response_model=ApprovalResponse)
def submit_approval_decision(
    approval_in: ApprovalCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Forbidden: Only administrators can approve skill versions."
        )
        
    approval = skill_service.create_approval_record(db, approval_in, current_user.id)
    return approval
