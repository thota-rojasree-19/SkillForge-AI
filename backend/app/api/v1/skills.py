import json
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from ...database import get_db
from ...models import User, Skill, SkillVersion, PublishedSkill
from ...schemas import SkillCreate, SkillResponse, SkillUpdate, SkillVersionCreate, SkillVersionResponse, PublishRequest, CompareRequest, RollbackRequest
from ...services import skill_service
from .auth import get_current_user

router = APIRouter(tags=["skills"])

def deserialize_version_fields(ver):
    ver.input_schema = json.loads(ver.input_schema) if isinstance(ver.input_schema, str) else ver.input_schema
    ver.output_schema = json.loads(ver.output_schema) if isinstance(ver.output_schema, str) else ver.output_schema
    if hasattr(ver, "examples") and ver.examples:
        ver.examples = json.loads(ver.examples) if isinstance(ver.examples, str) else ver.examples
    else:
        ver.examples = []
    if hasattr(ver, "allowed_tools") and ver.allowed_tools:
        ver.allowed_tools = json.loads(ver.allowed_tools) if isinstance(ver.allowed_tools, str) else ver.allowed_tools
    else:
        ver.allowed_tools = ["Calculator"]
    if not hasattr(ver, "max_execution_steps") or ver.max_execution_steps is None:
        ver.max_execution_steps = 5

@router.get("", response_model=List[SkillResponse])
def get_all_skills(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    skills = skill_service.get_skills(db, user_id=current_user.id, user_role=current_user.role)
    for skill in skills:
        for ver in skill.versions:
            deserialize_version_fields(ver)
    return skills

@router.get("/{skill_id}", response_model=SkillResponse)
def get_single_skill(skill_id: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    skill = skill_service.get_skill(db, skill_id, user_id=current_user.id, user_role=current_user.role)
    if not skill:
        raise HTTPException(status_code=404, detail="Skill not found")
        
    for ver in skill.versions:
        deserialize_version_fields(ver)
    return skill

@router.post("", response_model=SkillResponse)
def register_skill(skill_in: SkillCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    db_skill = skill_service.get_skill_by_name(db, skill_in.name)
    if db_skill:
        raise HTTPException(status_code=400, detail="Skill name already registered")
        
    new_skill = skill_service.create_skill(db, skill_in, current_user.id)
    for ver in new_skill.versions:
        deserialize_version_fields(ver)
    return new_skill

@router.patch("/{skill_id}", response_model=SkillResponse)
def modify_skill_meta(skill_id: str, skill_update: SkillUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    db_skill = skill_service.get_skill(db, skill_id)
    if not db_skill:
        raise HTTPException(status_code=404, detail="Skill not found")
    if current_user.role != "admin" and db_skill.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied: Cannot modify skills owned by other users")

    # Validate transitions
    if skill_update.status:
        allowed_transitions = {
            "Draft": ["Testing", "Deprecated"],
            "Testing": ["Draft", "Pending", "Approved", "Deprecated"],
            "Pending": ["Approved", "Draft", "Deprecated"],
            "Approved": ["Deprecated"],
            "Deprecated": ["Draft"]
        }
        
        current_status = db_skill.status
        new_status = skill_update.status
        if new_status != current_status and new_status not in allowed_transitions.get(current_status, []):
            raise HTTPException(
                status_code=400, 
                detail=f"Forbidden status transition from {current_status} to {new_status}"
            )
            
    updated = skill_service.update_skill(db, skill_id, skill_update)
    if not updated:
        raise HTTPException(status_code=404, detail="Skill not found")
        
    for ver in updated.versions:
        deserialize_version_fields(ver)
    return updated

@router.post("/{skill_id}/versions", response_model=SkillVersionResponse)
def add_new_version(skill_id: str, version_in: SkillVersionCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    db_skill = skill_service.get_skill(db, skill_id)
    if not db_skill:
        raise HTTPException(status_code=404, detail="Skill not found")
    if current_user.role != "admin" and db_skill.created_by != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied: Cannot add version to skills owned by other users")
        
    # Check if version exists
    for v in db_skill.versions:
        if v.version == version_in.version:
            raise HTTPException(status_code=400, detail=f"Version {version_in.version} already exists")
            
    new_ver = skill_service.create_skill_version(db, skill_id, version_in, current_user.id)
    deserialize_version_fields(new_ver)
    return new_ver

@router.post("/publish")
def publish_skill(req: PublishRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    pub = skill_service.publish_skill_version(db, req.skill_id, req.version_id, current_user.id)
    if not pub:
        raise HTTPException(status_code=404, detail="Skill version not found")
    return {"success": True, "message": "Version successfully published"}

@router.post("/compare")
def compare_versions(req: CompareRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    diff = skill_service.compare_skill_versions(db, req.version_a_id, req.version_b_id)
    if diff is None:
        raise HTTPException(status_code=404, detail="Versions not found")
    return {"success": True, "diff": diff}

@router.post("/rollback")
def rollback_version(req: RollbackRequest, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    pub = skill_service.rollback_skill_version(db, req.skill_id, req.version_id, current_user.id)
    if not pub:
        raise HTTPException(status_code=404, detail="Skill version not found")
    return {"success": True, "message": "Successfully rolled back to version"}
