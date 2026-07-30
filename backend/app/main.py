from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import engine, Base
from .api.v1 import auth, skills, approvals, execution, agent, tools, runtime_approvals
from .config import settings
from .core.logger import LoggingMiddleware

from contextlib import asynccontextmanager

def seed_demo_users():
    from .database import SessionLocal
    from .models import User
    from .core.security import get_password_hash

    db = SessionLocal()
    try:
        dev_email = "developer@aggroso.com"
        admin_email = "administration@aggroso.com"

        dev_user = db.query(User).filter(User.email == dev_email).first()
        admin_user = db.query(User).filter(User.email == admin_email).first()

        if dev_user and admin_user:
            print("[SEED_NOTICE] Demo users already exist.")
            return

        created_any = False
        if not dev_user:
            dev = User(
                email=dev_email,
                password_hash=get_password_hash("developer@123"),
                full_name="Developer User",
                role="developer"
            )
            db.add(dev)
            created_any = True

        if not admin_user:
            admin = User(
                email=admin_email,
                password_hash=get_password_hash("admin@123"),
                full_name="Administrator User",
                role="admin"
            )
            db.add(admin)
            created_any = True

        if created_any:
            db.commit()
            print("[SEED_NOTICE] Demo users created successfully.")
    except Exception as e:
        print(f"[SEED_ERROR] Error seeding demo users: {e}")
        db.rollback()
def seed_default_skills():
    from .database import SessionLocal
    from .models import User, Skill, SkillVersion, PublishedSkill, Approval
    import json

    db = SessionLocal()
    try:
        admin_user = db.query(User).filter(User.role == "admin").first()
        admin_id = admin_user.id if admin_user else "admin-default"

        DEFAULT_SKILLS = [
            {
                "name": "calculator",
                "description": "Safely evaluates mathematical expressions using AST checks.",
                "category": "Math",
                "code": (
                    "def handler(inputs):\n"
                    "    expr = inputs.get('expr') or inputs.get('expression') or '0'\n"
                    "    res = calculator(expr)\n"
                    "    return {'result': res}\n"
                ),
                "input_schema": {
                    "type": "object",
                    "properties": {
                        "expr": { "type": "string", "description": "Mathematical expression to evaluate" }
                    },
                    "required": ["expr"]
                },
                "output_schema": {
                    "type": "object",
                    "properties": {
                        "result": { "type": "number", "description": "Calculated numerical result" }
                    }
                },
                "instructions": "Use this tool to evaluate math expressions.",
                "examples": [
                    { "name": "Basic calculation", "input": { "expr": "(25 + 15) * 2" }, "output": { "result": 80 } }
                ],
                "allowed_tools": ["Calculator"]
            },
            {
                "name": "age_checker",
                "description": "Checks age classification for eligibility and status.",
                "category": "Utility",
                "code": (
                    "def handler(inputs):\n"
                    "    raw_age = inputs.get('age')\n"
                    "    if raw_age is None:\n"
                    "        raw_age = inputs.get('years')\n"
                    "    try:\n"
                    "        age = int(raw_age)\n"
                    "    except (ValueError, TypeError):\n"
                    "        age = 0\n"
                    "    if age < 0:\n"
                    "        status_str = 'Invalid Age'\n"
                    "    elif age < 13:\n"
                    "        status_str = 'Child'\n"
                    "    elif age < 18:\n"
                    "        status_str = 'Minor'\n"
                    "    elif age < 65:\n"
                    "        status_str = 'Adult'\n"
                    "    else:\n"
                    "        status_str = 'Senior'\n"
                    "    return {'status': status_str}\n"
                ),
                "input_schema": {
                    "type": "object",
                    "properties": {
                        "age": { "type": "integer", "description": "Person's age in years" }
                    },
                    "required": ["age"]
                },
                "output_schema": {
                    "type": "object",
                    "properties": {
                        "status": { "type": "string", "description": "Age status classification" }
                    }
                },
                "instructions": "Use this tool to evaluate age classification.",
                "examples": [
                    { "name": "Adult check", "input": { "age": 22 }, "output": { "status": "Adult" } }
                ],
                "allowed_tools": []
            },
            {
                "name": "password_strength_checker",
                "description": "Evaluates the security and strength of a password string.",
                "category": "Security",
                "code": (
                    "def handler(inputs):\n"
                    "    pwd = str(inputs.get('password') or inputs.get('pass') or inputs.get('pwd') or '')\n"
                    "    score = 0\n"
                    "    if len(pwd) >= 8:\n"
                    "        score += 30\n"
                    "    if len(pwd) >= 12:\n"
                    "        score += 20\n"
                    "    if any(c.isupper() for c in pwd):\n"
                    "        score += 15\n"
                    "    if any(c.islower() for c in pwd):\n"
                    "        score += 15\n"
                    "    if any(c.isdigit() for c in pwd):\n"
                    "        score += 10\n"
                    "    if any(c in '!@#$%^&*()_+-=[]{}|;:,.<>?' for c in pwd):\n"
                    "        score += 10\n"
                    "    if score < 40:\n"
                    "        strength = 'Weak'\n"
                    "    elif score < 75:\n"
                    "        strength = 'Moderate'\n"
                    "    else:\n"
                    "        strength = 'Strong'\n"
                    "    return {'strength': strength, 'score': score}\n"
                ),
                "input_schema": {
                    "type": "object",
                    "properties": {
                        "password": { "type": "string", "description": "Password string to evaluate" }
                    },
                    "required": ["password"]
                },
                "output_schema": {
                    "type": "object",
                    "properties": {
                        "strength": { "type": "string", "description": "Strength rating" },
                        "score": { "type": "integer", "description": "Score out of 100" }
                    }
                },
                "instructions": "Use this tool to evaluate password strength.",
                "examples": [
                    { "name": "Strong password check", "input": { "password": "Skill@123" }, "output": { "strength": "Strong", "score": 80 } }
                ],
                "allowed_tools": []
            }
        ]

        for sk_def in DEFAULT_SKILLS:
            s_name = sk_def["name"]
            existing = db.query(Skill).filter(Skill.name == s_name).first()
            if not existing:
                import uuid
                skill_id = f"skill-{uuid.uuid4().hex[:8]}"
                ver_id = f"ver-{uuid.uuid4().hex[:8]}"

                new_skill = Skill(
                    id=skill_id,
                    name=s_name,
                    description=sk_def["description"],
                    category=sk_def["category"],
                    status="Approved",
                    created_by=admin_id
                )
                db.add(new_skill)

                new_ver = SkillVersion(
                    id=ver_id,
                    skill_id=skill_id,
                    version="1.0.0",
                    code=sk_def["code"],
                    input_schema=json.dumps(sk_def["input_schema"]),
                    output_schema=json.dumps(sk_def["output_schema"]),
                    instructions=sk_def["instructions"],
                    examples=json.dumps(sk_def["examples"]),
                    allowed_tools=json.dumps(sk_def["allowed_tools"]),
                    max_execution_steps=5
                )
                db.add(new_ver)

                pub = PublishedSkill(
                    skill_id=skill_id,
                    published_version_id=ver_id,
                    published_by=admin_id
                )
                db.add(pub)

                approval = Approval(
                    skill_version_id=ver_id,
                    reviewer_id=admin_id,
                    status="approved",
                    comments="Default system skill automatically approved"
                )
                db.add(approval)

                db.commit()
                print(f"[SEED_NOTICE] Default skill '{s_name}' seeded successfully.")
            else:
                latest_ver = db.query(SkillVersion).filter(SkillVersion.skill_id == existing.id).order_by(SkillVersion.created_at.desc()).first()
                if latest_ver:
                    latest_ver.code = sk_def["code"]
                    latest_ver.input_schema = json.dumps(sk_def["input_schema"])
                    latest_ver.output_schema = json.dumps(sk_def["output_schema"])
                    latest_ver.allowed_tools = json.dumps(sk_def["allowed_tools"])
                    existing.status = "Approved"
                    db.commit()

    except Exception as e:
        print(f"[SEED_ERROR] Error seeding default skills: {e}")
        db.rollback()
    finally:
        db.close()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize database tables asynchronously during app startup
    try:
        # Ensure all models are registered
        from .models import User, Skill, SkillVersion, Approval, ExecutionHistory, RuntimeApproval
        Base.metadata.create_all(bind=engine)
        from sqlalchemy import text
        with engine.connect() as conn:
            skill_tool_mappings = {
                "calculator": '["Calculator"]',
                "document_search": '["Document Search"]',
                "structured_record_lookup": '["Structured Record Lookup"]',
                "mock_task_creator": '["Mock Task Creator"]',
                "greeting": '[]',
                "discount_calculator": '["Calculator"]',
                "age_checker": '[]',
                "bmi_calculator": '["Calculator"]'
            }
            for sname, tools_json in skill_tool_mappings.items():
                try:
                    conn.execute(
                        text("UPDATE skill_versions SET allowed_tools = :tools WHERE skill_id IN (SELECT id FROM skills WHERE name = :name)"),
                        {"tools": tools_json, "name": sname}
                    )
                    conn.commit()
                except Exception:
                    pass
        
        # Seed demo accounts if missing
        seed_demo_users()
        seed_default_skills()
    except Exception as e:
        print(f"[DATABASE_NOTICE] PostgreSQL initialization warning during startup: {e}")
    yield

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Dynamic User-Defined Skills Agent Platform",
    version="1.0.0",
    lifespan=lifespan
)

# Set up Logging middleware
app.add_middleware(LoggingMiddleware)

# Set up CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount APIRouters
app.include_router(auth.router, prefix=f"{settings.API_V1_STR}/v1/auth")
app.include_router(skills.router, prefix=f"{settings.API_V1_STR}/v1/skills")
app.include_router(approvals.router, prefix=f"{settings.API_V1_STR}/v1/approvals")
app.include_router(execution.router, prefix=f"{settings.API_V1_STR}/v1/sandbox")
app.include_router(agent.router, prefix=f"{settings.API_V1_STR}/v1/agent")
app.include_router(tools.router, prefix=f"{settings.API_V1_STR}/v1/tools")
app.include_router(runtime_approvals.router, prefix=f"{settings.API_V1_STR}/v1/runtime-approvals")

@app.get("/")
def root():
    return {"message": "Welcome to SkillForge AI platform backend API", "docs": "/docs"}

@app.get("/health")
def health():
    return {"status": "healthy"}
