from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import engine, Base
from .api.v1 import auth, skills, approvals, execution, agent, tools, runtime_approvals
from .config import settings
from .core.logger import LoggingMiddleware

# Initialize database tables on startup
Base.metadata.create_all(bind=engine)

from sqlalchemy import text
with engine.connect() as conn:
    for col_name, col_type, default_val in [
        ("instructions", "TEXT", "''"), 
        ("examples", "TEXT", "'[]'"), 
        ("allowed_tools", "TEXT", "'[\"Calculator\"]'"),
        ("max_execution_steps", "INTEGER", "5")
    ]:
        try:
            conn.execute(text(f"ALTER TABLE skill_versions ADD COLUMN {col_name} {col_type} DEFAULT {default_val}"))
            conn.commit()
        except Exception:
            pass

    try:
        conn.execute(text("ALTER TABLE runtime_approvals ADD COLUMN execution_id TEXT"))
        conn.commit()
    except Exception:
        pass

    # Sync allowed_tools for standard skills to match their purpose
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

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Dynamic User-Defined Skills Agent Platform",
    version="1.0.0"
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
