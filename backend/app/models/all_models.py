from datetime import datetime
from uuid import uuid4
from sqlalchemy import Column, String, DateTime, ForeignKey, Text, Float, Boolean, Integer, Numeric
from sqlalchemy.orm import relationship
from ..database import Base

class User(Base):
    __tablename__ = "users"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid4()))
    email = Column(String, unique=True, nullable=False, index=True)
    password_hash = Column(String, nullable=False)
    full_name = Column(String, nullable=True)
    role = Column(String, nullable=False, default="developer") # admin, developer, agent
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    skills = relationship("Skill", back_populates="creator")

class Skill(Base):
    __tablename__ = "skills"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid4()))
    name = Column(String, unique=True, nullable=False, index=True)
    description = Column(Text, nullable=True)
    category = Column(String, default="General")
    status = Column(String, default="Draft") # Draft, Testing, Pending, Approved, Deprecated
    created_by = Column(String, ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    creator = relationship("User", back_populates="skills")
    versions = relationship("SkillVersion", back_populates="skill", cascade="all, delete-orphan")
    published = relationship("PublishedSkill", back_populates="skill", uselist=False, cascade="all, delete-orphan")
    draft = relationship("DraftSkill", back_populates="skill", uselist=False, cascade="all, delete-orphan")

class SkillVersion(Base):
    __tablename__ = "skill_versions"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid4()))
    skill_id = Column(String, ForeignKey("skills.id"), nullable=False)
    version = Column(String, nullable=False) # e.g. "1.0.0"
    code = Column(Text, nullable=False)
    input_schema = Column(Text, nullable=False) # JSON String
    output_schema = Column(Text, nullable=False) # JSON String
    instructions = Column(Text, nullable=True, default="")
    examples = Column(Text, nullable=True, default="[]")
    allowed_tools = Column(Text, nullable=True, default='["Calculator"]')
    max_execution_steps = Column(Integer, nullable=True, default=5)
    created_by = Column(String, ForeignKey("users.id"))
    created_at = Column(DateTime, default=datetime.utcnow)

    skill = relationship("Skill", back_populates="versions")
    executions = relationship("ExecutionHistory", back_populates="skill_version")
    approvals = relationship("Approval", back_populates="skill_version", cascade="all, delete-orphan")

class PublishedSkill(Base):
    __tablename__ = "published_skills"
    
    skill_id = Column(String, ForeignKey("skills.id"), primary_key=True)
    published_version_id = Column(String, ForeignKey("skill_versions.id"), nullable=False)
    published_at = Column(DateTime, default=datetime.utcnow)
    published_by = Column(String, ForeignKey("users.id"))

    skill = relationship("Skill", back_populates="published")

class DraftSkill(Base):
    __tablename__ = "draft_skills"
    
    skill_id = Column(String, ForeignKey("skills.id"), primary_key=True)
    draft_version_id = Column(String, ForeignKey("skill_versions.id"), nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    skill = relationship("Skill", back_populates="draft")

class Approval(Base):
    __tablename__ = "approvals"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid4()))
    skill_version_id = Column(String, ForeignKey("skill_versions.id"), nullable=False)
    reviewer_id = Column(String, ForeignKey("users.id"), nullable=False)
    status = Column(String, nullable=False) # approved, rejected, pending
    comments = Column(Text, nullable=True)
    reviewed_at = Column(DateTime, default=datetime.utcnow)

    skill_version = relationship("SkillVersion", back_populates="approvals")

class ExecutionHistory(Base):
    __tablename__ = "execution_history"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid4()))
    skill_version_id = Column(String, ForeignKey("skill_versions.id"), nullable=False)
    initiated_by = Column(String, ForeignKey("users.id"), nullable=False)
    status = Column(String, nullable=False) # success, failure, timeout, oom
    execution_time_ms = Column(Float, default=0.0)
    cost = Column(Numeric(10, 6), default=0.0)
    inputs = Column(Text, nullable=True) # JSON inputs string
    outputs = Column(Text, nullable=True) # JSON outputs string
    timestamp = Column(DateTime, default=datetime.utcnow)

    skill_version = relationship("SkillVersion", back_populates="executions")
    steps = relationship("ExecutionStep", back_populates="execution", cascade="all, delete-orphan")
    tool_calls = relationship("ToolCall", back_populates="execution", cascade="all, delete-orphan")
    logs = relationship("Log", back_populates="execution", cascade="all, delete-orphan")

class ExecutionStep(Base):
    __tablename__ = "execution_steps"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid4()))
    execution_id = Column(String, ForeignKey("execution_history.id"), nullable=False)
    step_name = Column(String, nullable=False)
    status = Column(String, nullable=False) # pending, running, success, failure
    duration_ms = Column(Float, nullable=True)
    order_index = Column(Integer, nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow)

    execution = relationship("ExecutionHistory", back_populates="steps")

class ToolCall(Base):
    __tablename__ = "tool_calls"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid4()))
    execution_id = Column(String, ForeignKey("execution_history.id"), nullable=False)
    tool_name = Column(String, nullable=False)
    inputs = Column(Text, nullable=True) # JSON
    outputs = Column(Text, nullable=True) # JSON
    status = Column(String, nullable=False)
    duration_ms = Column(Float, nullable=True)

    execution = relationship("ExecutionHistory", back_populates="tool_calls")

class Log(Base):
    __tablename__ = "logs"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid4()))
    execution_id = Column(String, ForeignKey("execution_history.id"), nullable=False)
    log_level = Column(String, default="INFO")
    message = Column(Text, nullable=False)
    traceback = Column(Text, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow)

    execution = relationship("ExecutionHistory", back_populates="logs")

class RuntimeApproval(Base):
    __tablename__ = "runtime_approvals"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid4()))
    execution_id = Column(String, nullable=True)
    action_type = Column(String, nullable=False)
    arguments = Column(Text, nullable=False) # JSON
    status = Column(String, nullable=False, default="pending") # pending, approved, rejected, used
    created_at = Column(DateTime, default=datetime.utcnow)
    reviewed_at = Column(DateTime, nullable=True)
    reviewed_by = Column(String, nullable=True)
