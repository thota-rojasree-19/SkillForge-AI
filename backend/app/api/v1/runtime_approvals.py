from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from datetime import datetime
from typing import List

from app.database import get_db
from app.models.all_models import RuntimeApproval, User
from app.schemas.all_schemas import RuntimeApprovalResponse, RuntimeApprovalDecisionRequest
from app.api.v1.auth import get_current_user

router = APIRouter(tags=["runtime-approvals"])

@router.get("", response_model=List[RuntimeApprovalResponse])
def get_runtime_approvals(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return db.query(RuntimeApproval).order_by(RuntimeApproval.created_at.desc()).all()

@router.post("/{approval_id}/decision")
def post_runtime_approval_decision(
    approval_id: str,
    req: RuntimeApprovalDecisionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    approval = db.query(RuntimeApproval).filter(RuntimeApproval.id == approval_id).first()
    if not approval:
        raise HTTPException(status_code=404, detail="Runtime approval entry not found")
    
    if req.decision.lower() not in ["approved", "rejected"]:
        raise HTTPException(status_code=400, detail="Invalid decision. Must be 'approved' or 'rejected'")
        
    approval.status = req.decision.lower()
    approval.reviewed_at = datetime.utcnow()
    approval.reviewed_by = current_user.id
    db.commit()
    db.refresh(approval)
    return {"message": f"Action successfully {approval.status}."}
