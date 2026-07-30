import json
from sqlalchemy.orm import Session, joinedload
from sqlalchemy import desc
from ..models import ExecutionHistory, ExecutionStep, ToolCall, Log

def get_logs(db: Session, limit: int = 100, user_id: str = None, user_role: str = None):
    query = db.query(ExecutionHistory).options(joinedload(ExecutionHistory.steps))
    if user_role != "admin" and user_id:
        query = query.filter(ExecutionHistory.initiated_by == user_id)
    return query.order_by(desc(ExecutionHistory.timestamp)).limit(limit).all()


def create_execution_record(
    db: Session,
    version_id: str,
    user_id: str,
    status: str,
    duration: float,
    inputs: dict,
    outputs: dict,
    error_msg: str = None,
    console: str = None
):
    final_outputs = outputs
    if status.lower() != "success" and error_msg:
        final_outputs = {"error": error_msg}

    db_history = ExecutionHistory(
        skill_version_id=version_id,
        initiated_by=user_id,
        status=status.lower(),
        execution_time_ms=duration,
        inputs=json.dumps(inputs) if inputs is not None else None,
        outputs=json.dumps(final_outputs) if final_outputs is not None else None
    )
    db.add(db_history)
    db.commit()
    db.refresh(db_history)
    
    # 1. Create a 9-step execution plan record
    succeeded = (status.lower() == "success")
    s1 = "success" # Skill Selected
    s2 = "success" # Input Parsed
    s3 = "success" # Schema Validation
    s4 = "success" # Allowed Tool Verification
    s5 = "success" # Tool Invocation
    s6 = "success" # Tool Result
    s7 = "success" # Handler Execution
    s8 = "success" # Output Validation
    s9 = "success" # Final Output
    
    if not succeeded:
        if "Unauthorized Tool" in str(error_msg) or "is not permitted" in str(error_msg):
            s4 = s5 = s6 = s7 = s8 = s9 = "failure"
        elif "Approval Required" in str(error_msg):
            s7 = s8 = s9 = "pending"
        elif "Validation Failed" in str(error_msg) or "SCHEMA_ERROR" in str(console):
            s3 = s4 = s5 = s6 = s7 = s8 = s9 = "failure"
        else:
            s7 = s8 = s9 = "failure"
            
    steps = [
        ("Skill Selected", s1, 1),
        ("Input Parsed", s2, 2),
        ("Schema Validation", s3, 3),
        ("Allowed Tool Verification", s4, 4),
        ("Tool Invocation", s5, 5),
        ("Tool Result", s6, 6),
        ("Handler Execution", s7, 7),
        ("Output Validation", s8, 8),
        ("Final Output", s9, 9)
    ]
    
    for step_name, st, idx in steps:
        db.add(ExecutionStep(
            execution_id=db_history.id,
            step_name=step_name,
            status=st,
            duration_ms=duration / 9.0 if st == "success" else 0.0,
            order_index=idx
        ))

    # 2. Store console output logs in the database logs table
    if console:
        db_log = Log(
            execution_id=db_history.id,
            log_level="INFO" if status.lower() == "success" else "ERROR",
            message=console,
            traceback=error_msg
        )
        db.add(db_log)

    db.commit()
    return db_history
