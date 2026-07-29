import json
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from ...database import get_db
from ...models import User, SkillVersion, ExecutionHistory
from ...schemas import DryRunRequest, ExecutionResponse, RerunRequest
from ...core.sandbox.runner import execute_skill_code
from ...services.execution_service import create_execution_record, get_logs
from .auth import get_current_user

router = APIRouter(tags=["execution"])

@router.post("/dry-run")
def sandbox_dry_run(req: DryRunRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    result = execute_skill_code(req.code, req.inputs, allowed_tools=req.allowed_tools, max_execution_steps=req.max_execution_steps, execution_id=req.execution_id, input_schema=req.input_schema)
    if not result.success and result.error == "Approval Required":
        # Parse and log pending approval
        try:
            parts = result.console.split("Approval Required:")[1].split("\n")[0].split("|")
            action_type = parts[0].strip()
            arguments_str = parts[1].split("Arguments:")[1].strip()
            from app.models.all_models import RuntimeApproval
            existing = db.query(RuntimeApproval).filter(
                RuntimeApproval.action_type == action_type,
                RuntimeApproval.arguments == arguments_str,
                RuntimeApproval.status == "pending"
            ).first()
            if not existing:
                new_app = RuntimeApproval(
                    action_type=action_type,
                    arguments=arguments_str,
                    status="pending"
                )
                db.add(new_app)
                db.commit()
        except Exception as e:
            print("Failed to auto-create runtime approval record:", e)
            
    return result.to_dict()

@router.get("/history", response_model=List[ExecutionResponse])
def get_execution_history(
    limit: int = 100, 
    db: Session = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    logs = get_logs(db, limit=limit, user_id=current_user.id, user_role=current_user.role)
    for log in logs:
        log.inputs = json.loads(log.inputs) if isinstance(log.inputs, str) else log.inputs
        log.outputs = json.loads(log.outputs) if isinstance(log.outputs, str) else log.outputs
    return logs

@router.post("/rerun")
def rerun_execution(
    req: RerunRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    hist = db.query(ExecutionHistory).filter(ExecutionHistory.id == req.execution_id).first()
    if not hist:
        raise HTTPException(status_code=404, detail="Execution log not found")
        
    version = db.query(SkillVersion).filter(SkillVersion.id == hist.skill_version_id).first()
    if not version:
        raise HTTPException(status_code=404, detail="Skill version not found")
        
    try:
        inputs = json.loads(hist.inputs) if isinstance(hist.inputs, str) else (hist.inputs or {})
    except Exception:
        inputs = {}
        
    try:
        allowed_tools = json.loads(version.allowed_tools) if isinstance(version.allowed_tools, str) else version.allowed_tools
    except Exception:
        allowed_tools = ["Calculator"]
        
    try:
        in_schema = json.loads(version.input_schema) if isinstance(version.input_schema, str) else (version.input_schema or {})
    except Exception:
        in_schema = {}

    max_execution_steps = version.max_execution_steps if version.max_execution_steps is not None else 5
    sandbox_result = execute_skill_code(version.code, inputs, allowed_tools=allowed_tools, max_execution_steps=max_execution_steps, input_schema=in_schema)
    if not sandbox_result.success and sandbox_result.error == "Approval Required":
        try:
            parts = sandbox_result.console.split("Approval Required:")[1].split("\n")[0].split("|")
            action_type = parts[0].strip()
            arguments_str = parts[1].split("Arguments:")[1].strip()
            from app.models.all_models import RuntimeApproval
            existing = db.query(RuntimeApproval).filter(
                RuntimeApproval.action_type == action_type,
                RuntimeApproval.arguments == arguments_str,
                RuntimeApproval.status == "pending"
            ).first()
            if not existing:
                new_app = RuntimeApproval(
                    action_type=action_type,
                    arguments=arguments_str,
                    status="pending"
                )
                db.add(new_app)
                db.commit()
        except Exception as e:
            print("Failed to auto-create runtime approval record:", e)

    new_log = create_execution_record(
        db=db,
        version_id=version.id,
        user_id=current_user.id,
        status="success" if sandbox_result.success else "failure",
        duration=sandbox_result.duration_ms,
        inputs=inputs,
        outputs=sandbox_result.output,
        error_msg=sandbox_result.error,
        console=sandbox_result.console
    )
    
    return {
        "success": True,
        "new_execution_id": new_log.id,
        "sandbox_result": sandbox_result.to_dict()
    }

@router.post("/cancel/{execution_id}")
def cancel_active_execution(
    execution_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    from ...core.sandbox.runner import cancel_execution
    success = cancel_execution(execution_id)
    return {"success": success, "message": "Execution cancelled successfully" if success else "No active process found for this execution ID"}
