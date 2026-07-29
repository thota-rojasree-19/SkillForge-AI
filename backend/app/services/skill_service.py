import json
from datetime import datetime
from sqlalchemy.orm import Session
from sqlalchemy import desc
from ..models import User, Skill, SkillVersion, PublishedSkill, DraftSkill, Approval
from ..schemas import SkillCreate, SkillUpdate, SkillVersionCreate, ApprovalCreate

import ast
from fastapi import HTTPException, status

def validate_skill_definition(
    name: str = None,
    description: str = None,
    version: str = None,
    code: str = None,
    input_schema: any = None,
    output_schema: any = None,
    allowed_tools: any = None
):
    errors = []
    if name is not None and not str(name).strip():
        errors.append("Skill name cannot be empty")
    if description is not None and not str(description).strip():
        errors.append("Skill description cannot be empty")
    if version is not None and not str(version).strip():
        errors.append("Skill version cannot be empty")
        
    if code is not None:
        if not str(code).strip():
            errors.append("Python handler code cannot be empty")
        else:
            try:
                ast.parse(code)
            except SyntaxError as e:
                errors.append(f"Python syntax error on line {e.lineno}: {e.msg}")

    if input_schema is not None:
        if isinstance(input_schema, str):
            try:
                parsed_in = json.loads(input_schema)
                if not isinstance(parsed_in, dict):
                    errors.append("Input JSON schema must be a valid JSON object")
            except Exception:
                errors.append("Input JSON schema is not valid JSON")
        elif not isinstance(input_schema, dict):
            errors.append("Input JSON schema must be an object")

    if output_schema is not None:
        if isinstance(output_schema, str):
            try:
                parsed_out = json.loads(output_schema)
                if not isinstance(parsed_out, dict):
                    errors.append("Output JSON schema must be a valid JSON object")
            except Exception:
                errors.append("Output JSON schema is not valid JSON")
        elif not isinstance(output_schema, dict):
            errors.append("Output JSON schema must be an object")

    if allowed_tools is not None:
        if not isinstance(allowed_tools, list):
            errors.append("Allowed tools must be a list of tool names")

    if errors:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Skill definition validation failed: " + "; ".join(errors)
        )

def get_skills(db: Session, skip: int = 0, limit: int = 100, user_id: str = None, user_role: str = None):
    query = db.query(Skill)
    if user_role != "admin" and user_id:
        query = query.filter(Skill.created_by == user_id)
    return query.offset(skip).limit(limit).all()

def get_skill(db: Session, skill_id: str, user_id: str = None, user_role: str = None):
    query = db.query(Skill).filter(Skill.id == skill_id)
    if user_role != "admin" and user_id:
        query = query.filter(Skill.created_by == user_id)
    return query.first()

def get_skill_by_name(db: Session, name: str):
    return db.query(Skill).filter(Skill.name == name).first()

def create_skill(db: Session, skill: SkillCreate, user_id: str):
    validate_skill_definition(
        name=skill.name,
        description=skill.description,
        version=skill.initial_version.version,
        code=skill.initial_version.code,
        input_schema=skill.initial_version.input_schema,
        output_schema=skill.initial_version.output_schema,
        allowed_tools=skill.initial_version.allowed_tools
    )

    db_skill = Skill(
        name=skill.name,
        description=skill.description,
        category=skill.category,
        status="Draft",
        created_by=user_id
    )
    db.add(db_skill)
    db.commit()
    db.refresh(db_skill)
    
    # Create the initial version
    create_skill_version(db, db_skill.id, skill.initial_version, user_id)
    db.refresh(db_skill)
    return db_skill

def update_skill(db: Session, skill_id: str, skill_update: SkillUpdate):
    db_skill = get_skill(db, skill_id)
    if not db_skill:
        return None
    
    update_data = skill_update.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_skill, key, value)
        
    if "status" in update_data and update_data["status"] == "Approved":
        pub = db.query(PublishedSkill).filter(PublishedSkill.skill_id == skill_id).first()
        if not pub:
            latest_ver = db.query(SkillVersion).filter(SkillVersion.skill_id == skill_id).order_by(desc(SkillVersion.created_at)).first()
            if latest_ver:
                pub = PublishedSkill(skill_id=skill_id, published_version_id=latest_ver.id, published_by=db_skill.created_by)
                db.add(pub)
                
    db.commit()
    db.refresh(db_skill)
    return db_skill

def create_skill_version(db: Session, skill_id: str, version_create: SkillVersionCreate, user_id: str):
    validate_skill_definition(
        version=version_create.version,
        code=version_create.code,
        input_schema=version_create.input_schema,
        output_schema=version_create.output_schema,
        allowed_tools=version_create.allowed_tools
    )

    db_version = SkillVersion(
        skill_id=skill_id,
        version=version_create.version,
        code=version_create.code,
        input_schema=json.dumps(version_create.input_schema),
        output_schema=json.dumps(version_create.output_schema),
        instructions=version_create.instructions or "",
        examples=json.dumps([ex.model_dump() for ex in version_create.examples]) if version_create.examples else "[]",
        allowed_tools=json.dumps(version_create.allowed_tools) if version_create.allowed_tools else json.dumps(["Calculator"]),
        max_execution_steps=version_create.max_execution_steps if version_create.max_execution_steps is not None else 5,
        created_by=user_id
    )
    db.add(db_version)
    db.commit()
    db.refresh(db_version)

    # Set as draft version
    draft = db.query(DraftSkill).filter(DraftSkill.skill_id == skill_id).first()
    if draft:
        draft.draft_version_id = db_version.id
    else:
        draft = DraftSkill(skill_id=skill_id, draft_version_id=db_version.id)
        db.add(draft)
    db.commit()
    
    return db_version

def get_active_skills_with_latest_version(db: Session, user_id: str = None, user_role: str = None):
    if user_id and user_role is None:
        user = db.query(User).filter(User.id == user_id).first()
        if user:
            user_role = user.role

    query = db.query(Skill).filter(Skill.status == "Approved")
    if user_role and user_role != "admin" and user_id:
        query = query.filter(Skill.created_by == user_id)
    approved_skills = query.all()
    active_skills_list = []
    
    for skill in approved_skills:
        # Check published table first
        pub = db.query(PublishedSkill).filter(PublishedSkill.skill_id == skill.id).first()
        if pub:
            latest_version = db.query(SkillVersion).filter(SkillVersion.id == pub.published_version_id).first()
        else:
            latest_version = db.query(SkillVersion)\
                .filter(SkillVersion.skill_id == skill.id)\
                .order_by(desc(SkillVersion.created_at))\
                .first()
        if latest_version:
            active_skills_list.append((skill, latest_version))
            
    return active_skills_list

def create_approval_record(db: Session, approval_data: ApprovalCreate, user_id: str):
    # Idempotency / Duplicate Prevention Check
    existing_approval = db.query(Approval).filter(
        Approval.skill_version_id == approval_data.version_id,
        Approval.reviewer_id == user_id
    ).first()

    if existing_approval:
        # If the status is the same, simply return it (idempotency)
        if existing_approval.status == approval_data.status:
            return existing_approval
        # If status changed, update the existing record instead of creating duplicates
        existing_approval.status = approval_data.status
        existing_approval.comments = approval_data.comments
        existing_approval.reviewed_at = datetime.utcnow()
        db_approval = existing_approval
    else:
        db_approval = Approval(
            skill_version_id=approval_data.version_id,
            reviewer_id=user_id,
            status=approval_data.status,
            comments=approval_data.comments
        )
        db.add(db_approval)
    
    # Update Skill status based on approval
    version = db.query(SkillVersion).filter(SkillVersion.id == approval_data.version_id).first()
    if version:
        skill = db.query(Skill).filter(Skill.id == version.skill_id).first()
        if skill:
            if approval_data.status == "approved":
                skill.status = "Approved"
                # Publish automatically on approval
                pub = db.query(PublishedSkill).filter(PublishedSkill.skill_id == skill.id).first()
                if pub:
                    pub.published_version_id = version.id
                else:
                    pub = PublishedSkill(skill_id=skill.id, published_version_id=version.id, published_by=user_id)
                    db.add(pub)
            else:
                skill.status = "Draft"
                
    db.commit()
    db.refresh(db_approval)
    return db_approval

def publish_skill_version(db: Session, skill_id: str, version_id: str, user_id: str):
    version = db.query(SkillVersion).filter(SkillVersion.id == version_id, SkillVersion.skill_id == skill_id).first()
    if not version:
        return None
        
    skill = db.query(Skill).filter(Skill.id == skill_id).first()
    if not skill:
        return None
        
    # Check if approved
    approval = db.query(Approval).filter(Approval.skill_version_id == version_id, Approval.status == "approved").first()
    if not approval and skill.status != "Approved":
        # Force status to Approved if manual override
        skill.status = "Approved"

    pub = db.query(PublishedSkill).filter(PublishedSkill.skill_id == skill_id).first()
    if pub:
        pub.published_version_id = version_id
        pub.published_by = user_id
    else:
        pub = PublishedSkill(skill_id=skill_id, published_version_id=version_id, published_by=user_id)
        db.add(pub)
        
    db.commit()
    return pub

def rollback_skill_version(db: Session, skill_id: str, version_id: str, user_id: str):
    # Identical to publish but tracks audit differently if needed
    return publish_skill_version(db, skill_id, version_id, user_id)

def compare_skill_versions(db: Session, version_a_id: str, version_b_id: str):
    import difflib
    ver_a = db.query(SkillVersion).filter(SkillVersion.id == version_a_id).first()
    ver_b = db.query(SkillVersion).filter(SkillVersion.id == version_b_id).first()
    
    if not ver_a or not ver_b:
        return None
        
    diff = difflib.unified_diff(
        ver_a.code.splitlines(),
        ver_b.code.splitlines(),
        fromfile=f"v{ver_a.version}",
        tofile=f"v{ver_b.version}",
        lineterm=""
    )
    return "\n".join(list(diff))
