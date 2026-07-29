# SkillForge AI

### Dynamic AI Skill Orchestration Platform

![Python](https://img.shields.io/badge/Python-3.13-3776AB?style=for-the-badge&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.100+-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![React](https://img.shields.io/badge/React-18.0-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-5.0-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-v4.0-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-24.0+-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)

SkillForge AI is an enterprise-grade, multi-tenant platform for authoring, testing, validating, approving, and executing user-defined Python skills as dynamic tools for Autonomous LLM Agents at runtime—without requiring system restarts or service redeployments.

---

## 📋 Table of Contents

- [Project Overview](#-project-overview)
- [Key Features](#-key-features)
- [System Architecture](#-system-architecture)
- [AI Agent Workflow](#-ai-agent-workflow)
- [Project Structure](#-project-structure)
- [Technology Stack](#-technology-stack)
- [API Documentation](#-api-documentation)
- [Database Design](#-database-design)
- [Security Features](#-security-features)
- [Installation](#-installation)
- [Usage Guide](#-usage-guide)
- [Testing](#-testing)
- [Deployment](#-deployment)
- [Screenshots](#-screenshots)
- [Known Limitations](#-known-limitations)
- [Future Enhancements](#-future-enhancements)
- [License](#-license)
- [Author](#-author)

---

## 📖 Project Overview

### Purpose
In traditional AI Agent frameworks, tool definitions are statically compiled into backend repositories. Adding a new tool requires modifying source code, passing manual security reviews, rebuilding container images, and redeploying production web services.

**SkillForge AI** introduces a **Dynamic User-Defined Skills Architecture**. Developers can author custom Python skill handlers equipped with JSON Input/Output Schemas and custom execution logic. Administrators audit code safety via static AST security analyzers, execute sample dry-runs in isolated subprocess sandboxes, and publish approved skills platform-wide.

### Business Problem Solved
- **Zero-Downtime Tool Extensibility**: Add, update, or deprecate agent capabilities dynamically at runtime.
- **Enterprise Security & Isolation**: Prevent untrusted code execution via static AST analysis, subprocess sandboxing, step counter bounds, and timeout enforcement.
- **Human-in-the-Loop Operations**: Gate sensitive write actions (e.g., database mutations or API calls) behind administrator approval queues with idempotency checks.
- **Complete Multi-Tenant Isolation**: Enforce workspace boundaries where developers interact exclusively with their authorized skills while administrators maintain global governance.

---

## ✨ Key Features

- 🔐 **Authentication & Role-Based Access Control (RBAC)**: OAuth2 Password Bearer authentication with JWT token verification. Scoped access for `Developer` and `Administrator` roles.
- ⚡ **Dynamic Skill Lifecycle Management**: Tracks versions across 5 distinct stages: `Draft` $\rightarrow$ `Testing` $\rightarrow$ `Pending` $\rightarrow$ `Approved (Published)` $\rightarrow$ `Deprecated`.
- 📐 **Complete JSON Schema Validation**: Full runtime parameter validation enforcing `type`, `minimum`, `maximum`, `exclusiveMinimum`, `exclusiveMaximum`, `pattern` (Regex), `enum`, `const`, and `required` fields.
- 🛡️ **Static AST Security Analyzer**: Pre-execution code analysis that blocks unsafe imports (`os`, `sys`, `subprocess`, `socket`) and prohibited built-in functions (`eval`, `exec`).
- 🧪 **Subprocess Sandbox Execution**: Isolated Python subprocess runner with environment sanitization, execution step limits, and 5.0-second hard timeouts.
- ✋ **Human-in-the-Loop Write Approval Queue**: Intercepts write actions (e.g., `Create Task`), creating a pending request in the Runtime Approval Queue awaiting administrator review.
- 🔁 **Idempotency & Duplicate Execution Prevention**: Tracks approved write requests by unique execution IDs to prevent double execution.
- 🤖 **Hybrid AI Agent Engine**: Live OpenAI `gpt-4o-mini` API integration with system prompt tool synthesis and automated offline fallback routing.
- 🛠️ **System Tool Registry**: Integrated bounded tools (`Calculator`, `Document Search`, `Structured Record Lookup`, `Mock Task Creator`).
- 📊 **9-Stage Execution Plan Visualization**: Real-time progress breakdown displaying: `Skill Selected` $\rightarrow$ `Input Parsed` $\rightarrow$ `Schema Validation` $\rightarrow$ `Allowed Tool Verification` $\rightarrow$ `Tool Invocation` $\rightarrow$ `Tool Result` $\rightarrow$ `Handler Execution` $\rightarrow$ `Output Validation` $\rightarrow$ `Final Output`.
- 📜 **Immutable Audit History**: Full database logging of executions, execution step durations, tool calls, console outputs, and error tracebacks.

---

## 🏗️ System Architecture

### Architectural Diagram

```mermaid
graph TD
    Client[React 18 + Vite SPA] -->|HTTP REST / JWT| API[FastAPI Async Backend]
    
    subgraph Backend API Layer
        API --> Auth[OAuth2 / JWT Auth]
        API --> SkillsRouter[Skills & Version Manager]
        API --> AgentRouter[Agent Orchestrator Endpoint]
        API --> RuntimeApprRouter[Runtime Approvals Queue API]
    end
    
    subgraph AI Agent & Planning Engine
        AgentRouter --> AgentManager[LLM Manager llm_client.py]
        AgentManager -->|API Key Present| OpenAI[OpenAI API gpt-4o-mini]
        AgentManager -->|No API Key / Fallback| LocalOrchestrator[Intent Classifier & Regex Matcher]
    end
    
    subgraph Validation & Security Layer
        OpenAI --> SchemaVal[JSON Schema Validator]
        LocalOrchestrator --> SchemaVal
        SchemaVal --> ASTCheck[Static AST Security Checker]
    end
    
    subgraph Execution Sandbox & Governance
        ASTCheck --> Runner[Python Subprocess Sandbox]
        Runner --> AllowedTools[Allowed Tools Verifier]
        Runner --> RuntimeApprCheck[Runtime Approval & Idempotency Check]
    end
    
    subgraph Audit & Persistence Layer
        Runner --> AuditLogger[Execution History & Step Logger]
        AuditLogger --> DB[(SQLite Database aggroso.db)]
    end
    
    DB --> Client
```

### Layer Breakdown

1. **Frontend Presentation Layer**: React 18 SPA built with Vite, Tailwind CSS v4, and Lucide Icons. Manages terminal interaction, dynamic schema forms, approval review dashboards, and audit visualizers.
2. **Backend API Layer**: FastAPI async application handling authentication, CORS middleware, API route dispatching, and dependency injection for SQLAlchemy sessions.
3. **Agent Orchestrator & Planner**: Dual-engine integration layer (`llm_client.py` & `orchestrator.py`). Converts active skill definitions into tool schemas and routes natural language prompts.
4. **Validation & Security Layer**: Validates JSON inputs against strict schema constraints (`validate_json_schema`) and audits Python source code for security violations via Python AST parsing (`verify_code_security`).
5. **Execution Sandbox**: Executes skill code inside temporary Python subprocesses with sanitized environment variables, bounded tool sets (`ALLOWED_TOOLS`), step limit counters (`MAX_STEPS`), and human approval gating.
6. **Persistence & Audit Layer**: Saves records to SQLite (`aggroso.db`) including version histories, approval decisions, execution steps, tool calls, and error logs.

---

## 🤖 AI Agent Workflow

```
User Terminal Command
        │
        ▼
Authentication Check (JWT Bearer Token)
        │
        ▼
Planner & Active Tool Retrieval (Role-Scoped Skills)
        │
        ▼
   ┌────┴─────────────────────────────────────────────┐
   │                                                  │
[OpenAI API Key Present]                 [No API Key / Offline Mode]
   │                                                  │
   ▼                                                  ▼
OpenAI gpt-4o-mini Response              Local Intent Matching Engine
(Tool Call Delimiter Parsing)            (Word Boundary Regex & Schema Extract)
   │                                                  │
   └────┬─────────────────────────────────────────────┘
        │
        ▼
JSON Schema Constraint Validation
        │
        ▼
AST Security Analysis (Code Import/Syntax Audit)
        │
        ▼
Allowed Tools Verification & Runtime Approval Check
        │
     ┌──┴────────────────────────────────┐
     │                                   │
[Write Action & Pending]       [Approved / Read Action]
     │                                   │
Pauses Execution               Executes Python Handler Code
(Awaits Admin Review)          in Subprocess Sandbox
     │                                   │
     └──┬────────────────────────────────┘
        │
        ▼
Audit Logging & 9-Step Plan Database Persistence
        │
        ▼
Response Returned to Orchestrator Terminal UI
```

---

## 📁 Project Structure

```
.
├── backend/
│   ├── app/
│   │   ├── api/v1/                    # REST API endpoints
│   │   │   ├── agent.py               # /api/v1/agent/chat endpoint
│   │   │   ├── approvals.py           # Skill definition review endpoint
│   │   │   ├── auth.py                # User login, registration & /me routes
│   │   │   ├── execution.py           # Sandbox testing & execution history
│   │   │   ├── runtime_approvals.py   # Runtime write action approval queue
│   │   │   ├── skills.py              # Skill CRUD, versions & lifecycle
│   │   │   └── tools.py               # Tool Registry endpoint
│   │   ├── core/                      # Core business engines
│   │   │   ├── agent/                 # Agent LLM manager & intent orchestrator
│   │   │   │   ├── llm_client.py      # OpenAI API integration & system prompt builder
│   │   │   │   └── orchestrator.py    # Local intent classifier & parameter extractor
│   │   │   ├── sandbox/               # Subprocess runner & security
│   │   │   │   ├── ast_checker.py     # Static AST code security analyzer
│   │   │   │   ├── registry.py        # System Tool Registry definitions
│   │   │   │   └── runner.py          # Subprocess execution wrapper & JSON validator
│   │   │   ├── logger.py              # Middleware request logging
│   │   │   └── security.py            # Password hashing & JWT creation
│   │   ├── models/
│   │   │   └── all_models.py          # SQLAlchemy database models
│   │   ├── schemas/
│   │   │   └── all_schemas.py         # Pydantic validation schemas
│   │   ├── services/
│   │   │   ├── execution_service.py   # Execution history & 9-step plan persistence
│   │   │   └── skill_service.py       # Skill query isolation & definition validator
│   │   ├── config.py                  # Application configuration settings
│   │   ├── database.py                # SQLAlchemy engine & session factory
│   │   └── main.py                    # FastAPI entrypoint & startup database migrations
│   ├── tests/
│   │   ├── test_api.py                # API authentication integration tests
│   │   └── test_backend.py            # AST, sandbox, isolation & orchestrator tests
│   ├── aggroso.db                     # SQLite database file
│   └── requirements.txt               # Backend Python package requirements
├── frontend/
│   ├── src/
│   │   ├── components/                # Reusable UI components (Header, Sidebar, AccessDenied)
│   │   ├── context/                   # AppContext (Global State & API client)
│   │   ├── views/                     # Main view pages
│   │   │   ├── ApprovalQueue.jsx      # Skill code approval queue
│   │   │   ├── CreateSkill.jsx        # Skill authoring & dry-run IDE
│   │   │   ├── Dashboard.jsx          # Orchestrator Terminal & metrics dashboard
│   │   │   ├── ExecutionHistory.jsx   # Execution audit log inspection
│   │   │   ├── LoginPage.jsx          # Auth login page with quick demo login
│   │   │   ├── Profile.jsx            # User profile details
│   │   │   ├── RegisterPage.jsx       # User registration page
│   │   │   ├── RuntimeApprovalQueue.jsx # Live write action approval queue
│   │   │   ├── SkillDetails.jsx       # Skill inspector & version comparison
│   │   │   └── ToolLibrary.jsx        # Tool Registry specification view
│   │   ├── App.jsx                    # Root layout & view router
│   │   └── main.jsx                   # React mounting entry point
│   ├── index.html                     # HTML root template & metadata
│   ├── package.json                   # Frontend npm packages
│   └── vite.config.js                 # Vite bundler configuration
├── tests/
│   └── playwright_test.js             # Playwright E2E browser automation test script
├── docker-compose.yml                 # Multi-container Docker Compose configuration
├── Dockerfile                         # Production Docker container build manifest
├── nginx.conf                         # Nginx reverse proxy configuration
└── README.md                          # Platform documentation
```

---

## 🛠️ Technology Stack

| Category | Technology | Description |
| :--- | :--- | :--- |
| **Frontend** | React 18 | Declarative component-based UI framework |
| | Vite 5 | Next-generation frontend tooling and bundler |
| | Tailwind CSS v4 | Utility-first styling engine with glassmorphism design |
| | Lucide Icons | Modern icon set for UI interface |
| | Axios | Promise-based HTTP client |
| **Backend** | Python 3.13 | Modern Python runtime |
| | FastAPI | High-performance async web framework |
| | Pydantic v2 | Data validation and settings management using Python type annotations |
| | SQLAlchemy 2 | SQL toolkit and Object Relational Mapper |
| **Database** | SQLite 3 | Embedded transactional SQL database engine |
| **Authentication** | JWT (JOSE) | JSON Web Tokens for stateless user authentication |
| | Passlib (Bcrypt) | Secure password hashing algorithm |
| **Security & Sandbox** | Python AST | Abstract Syntax Tree analyzer for static code auditing |
| | Subprocess | Clean Python subprocess isolation |
| **AI / LLM Integration**| OpenAI API | REST completions integration using `gpt-4o-mini` |
| | HTTPX | Async HTTP client supporting exponential retry backoff |
| **Testing** | Pytest 9 | Python testing framework (23 unit/integration tests) |
| | Playwright | End-to-end browser automation testing |
| **Deployment** | Docker | Containerization platform |
| | Docker Compose | Multi-container application orchestrator |
| | Nginx | Reverse proxy web server |

---

## 📑 API Documentation

### Authentication Routes

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Register a new developer or administrator account | No |
| `POST` | `/api/v1/auth/login` | Authenticate user and return JWT access token | No |
| `GET` | `/api/v1/auth/me` | Fetch currently authenticated user profile | Yes (Bearer) |

#### Example Request: `POST /api/v1/auth/login`
```json
{
  "username": "developer@aggroso.com",
  "password": "devpassword123"
}
```

#### Example Response:
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "bearer"
}
```

---

### Skill & Version Management Routes

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/skills` | List skills (Scoped by user for developers; global for admins) | Yes (Bearer) |
| `POST` | `/api/v1/skills` | Create a new skill with initial version | Yes (Bearer) |
| `GET` | `/api/v1/skills/{skill_id}` | Retrieve skill details and version history | Yes (Bearer) |
| `POST` | `/api/v1/skills/{skill_id}/versions` | Create a new draft version for a skill | Yes (Bearer) |
| `PUT` | `/api/v1/skills/{skill_id}` | Update skill status or metadata | Yes (Bearer) |

---

### Sandbox & Agent Execution Routes

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/sandbox/dry-run` | Run a dry-run test execution inside the subprocess sandbox | Yes (Bearer) |
| `POST` | `/api/v1/agent/chat` | Submit a prompt to the Orchestrator Terminal for agent execution | Yes (Bearer) |
| `GET` | `/api/v1/sandbox/history` | List execution history and 9-step execution plans | Yes (Bearer) |
| `POST` | `/api/v1/sandbox/cancel/{execution_id}` | Cancel an active running sandbox execution | Yes (Bearer) |

#### Example Request: `POST /api/v1/agent/chat`
```json
{
  "message": "Run discount_calculator with price = 150 and discount = 20"
}
```

#### Example Response:
```json
{
  "response": "I have successfully executed the skill **discount_calculator** (version 1.0.0) in an isolated sandbox.\n\n**Execution duration**: 4.12ms\n\n**Result Output**:\n```json\n{\n  \"final_price\": 120\n}\n```",
  "tool_called": "discount_calculator",
  "tool_input": {
    "price": 150,
    "discount": 20
  },
  "tool_output": {
    "final_price": 120
  },
  "status": "tool_success",
  "failed_step": null
}
```

---

### Approval Queue Routes

| Method | Endpoint | Description | Auth Required |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/approvals` | Submit administrator review for a pending skill version | Yes (Admin) |
| `GET` | `/api/v1/runtime-approvals` | List live write action runtime approval requests | Yes (Bearer) |
| `POST` | `/api/v1/runtime-approvals/{id}/decision` | Approve or reject a pending write action request | Yes (Admin) |

---

## 🗄️ Database Design

The database schema consists of 11 relational tables managed via SQLAlchemy ORM:

```
┌──────────────┐       ┌──────────────┐       ┌────────────────────┐
│    users     │1    * │    skills    │1    * │   skill_versions   │
├──────────────┤───────├──────────────┤───────├────────────────────┤
│ id (PK)      │       │ id (PK)      │       │ id (PK)            │
│ email        │       │ name         │       │ skill_id (FK)      │
│ password_hash│       │ status       │       │ version            │
│ role         │       │ created_by(FK│       │ code               │
└──────────────┘       └──────────────┘       │ input_schema       │
       │                                      │ allowed_tools      │
       │1                                     └────────────────────┘
       │                                                │1
       │                                                │
       │*                                               │*
┌────────────────────┐                        ┌────────────────────┐
│  runtime_approvals │                        │ execution_history  │
├────────────────────┤                        ├────────────────────┤
│ id (PK)            │                        │ id (PK)            │
│ action_type        │                        │ skill_version_id(FK│
│ arguments          │                        │ initiated_by (FK)  │
│ status             │                        │ status             │
│ reviewed_by        │                        └────────────────────┘
└────────────────────┘                                  │1
                                                        │
                                                        │*
                                              ┌────────────────────┐
                                              │  execution_steps   │
                                              ├────────────────────┤
                                              │ id (PK)            │
                                              │ execution_id (FK)  │
                                              │ step_name          │
                                              │ status             │
                                              │ order_index        │
                                              └────────────────────┘
```

### Table Definitions
- **`users`**: Stores user authentication records, email addresses, password hashes, and roles (`developer`, `admin`).
- **`skills`**: Stores skill metadata, categories, statuses (`Draft`, `Pending`, `Approved`), and owner references (`created_by`).
- **`skill_versions`**: Stores versioned code implementations, JSON Schemas, allowed tool configurations, instructions, and examples.
- **`published_skills`**: Maps published skills to active `published_version_id` records.
- **`draft_skills`**: Tracks draft version references for editable skills.
- **`approvals`**: Records administrator review logs for skill definition approvals.
- **`runtime_approvals`**: Tracks human-in-the-loop approvals for write operations, recording `action_type`, `arguments`, `status`, `reviewed_at`, and `reviewed_by`.
- **`execution_history`**: Stores execution records, runtimes, status outcomes, and inputs/outputs.
- **`execution_steps`**: Tracks 9-stage pipeline steps per execution (`Skill Selected` through `Final Output`).
- **`tool_calls`**: Stores individual bounded tool invocations executed during a sandbox run.
- **`logs`**: Stores system console logs and error tracebacks.

---

## 🔒 Security Features

1. **Stateless JWT Authentication**: Passwords hashed using `bcrypt`. API requests authenticated via `Bearer` tokens.
2. **Role-Based Access Control (RBAC)**: API endpoints enforce role authorization checks. Developers manage only their skills, while Administrators manage system-wide approvals.
3. **Static AST Code Safety Analyzer**: Pre-evaluates code via `ast.parse`. Rejects scripts attempting to import dangerous modules (`os`, `sys`, `subprocess`, `socket`, `shutil`) or call dangerous built-in functions (`eval`, `exec`, `__import__`).
4. **Python Subprocess Isolation**: Code executes inside an isolated subprocess with sanitized environment variables, preventing access to server memory.
5. **Execution Bounds & Timeouts**: Subprocesses are bounded by a 5.0-second timeout limit and step counter checks (`MAX_STEPS`).
6. **Allowed Tools Scope**: Runtime wrapper validates that any bounded tool call exists within the skill's `ALLOWED_TOOLS` list.
7. **Human-in-the-Loop Write Gating**: Sensitive operations (`Create Task`) pause execution until approved in the Runtime Approval Queue.
8. **Idempotency Locks**: Prevents re-execution of previously executed write actions under the same execution ID.

---

## ⚙️ Installation

### Prerequisites
- **Python**: v3.11 or higher
- **Node.js**: v18.0 or higher
- **Docker Compose**: (Optional, for containerized deployment)

### 1. Repository Setup
```bash
git clone https://github.com/thota-rojasree-19/Smart-Connect.git
cd Smart-Connect
```

### 2. Backend Setup
```bash
cd backend
python -m venv venv

# On Windows:
venv\Scripts\activate
# On Linux/macOS:
source venv/bin/activate

pip install -r requirements.txt
```

### 3. Environment Variable Configuration
Create a `.env` file in `backend/`:

```env
PROJECT_NAME="SkillForge AI"
API_V1_STR="/api"
SECRET_KEY="aggroso_super_secret_key_development_only_change_in_prod"
ACCESS_TOKEN_EXPIRE_MINUTES=11520
DB_FILE="aggroso.db"
OPENAI_API_KEY=""
```

### 4. Running Backend Server
```bash
python -m main
```
The FastAPI server will start at `http://127.0.0.1:8000`. Swagger API documentation is available at `http://127.0.0.1:8000/docs`.

### 5. Frontend Setup
Open a new terminal window:
```bash
cd frontend
npm install
npm run dev
```
The React SPA web interface will start at `http://localhost:5173`.

---

## 🚀 Usage Guide

### Developer Workflow
1. Navigate to `http://localhost:5173` and click **Developer Demo** to log in as `developer@aggroso.com`.
2. Click **Create Skill** in the sidebar.
3. Enter skill details:
   - **Name**: `discount_calculator`
   - **Category**: `Finance`
   - **Description**: `Calculates discounted item price.`
   - **Input Schema**:
     ```json
     {
       "type": "object",
       "properties": {
         "price": { "type": "number", "minimum": 0 },
         "discount": { "type": "number", "minimum": 0, "maximum": 100 }
       },
       "required": ["price", "discount"]
     }
     ```
   - **Handler Code**:
     ```python
     def handler(inputs):
         price = inputs["price"]
         discount = inputs["discount"]
         final_price = price * (1 - discount / 100)
         return {"final_price": final_price}
     ```
4. Click **Run Sandbox** to dry-run the code.
5. Click **Submit for Testing** $\rightarrow$ **Request Admin Approval**.

### Administrator Workflow
1. Open the user profile menu and click **Switch to Administrator** (or log in as `admin@aggroso.com`).
2. Navigate to **Approval Queue**.
3. Inspect code implementation and click **Approve** to publish the skill platform-wide.

### Terminal Orchestration
1. Switch back to the **Developer** role.
2. On the **Dashboard**, enter the following prompt in the Orchestrator Terminal:
   ```text
   Run discount_calculator with price = 250 and discount = 20
   ```
3. Inspect the execution output card and the 9-stage execution plan breakdown.

---

## 🧪 Testing

### Backend Unit & Integration Tests (Pytest)
The backend test suite covers AST security, sandbox timeouts, role isolation, JSON schema validation, and API authentication:

```bash
cd backend
python -m pytest
```
**Test Results**: `23 passed in 5.22s` (100% pass rate).

### End-to-End Browser Tests (Playwright)
Playwright automates real browser testing across login, skill authoring, dry-runs, and terminal execution:

```bash
cd frontend
npx playwright test ../tests/playwright_test.js
```

---

## 🐳 Deployment

### Docker Compose Deployment
The project includes a multi-stage `Dockerfile`, `docker-compose.yml`, and `nginx.conf` reverse proxy setup:

```bash
docker-compose up --build
```
Access the production application at `http://localhost`.

### Production Deployment Notes
- **Reverse Proxy**: Nginx proxies requests on port 80, forwarding `/api` endpoints to FastAPI container (`backend:8000`) and static assets to the React build container.
- **Database Persistence**: Mount a persistent volume to `/backend/instance` to persist SQLite data across container restarts.

---

## 📸 Screenshots

| View | Placeholder | Description |
| :--- | :--- | :--- |
| **Orchestrator Terminal** | `![Orchestrator Terminal](https://via.placeholder.com/800x450?text=SkillForge+AI+Orchestrator+Terminal)` | Natural language terminal interface with 9-step execution plan |
| **Skill Authoring IDE** | `![Create Skill IDE](https://via.placeholder.com/800x450?text=Skill+Authoring+IDE)` | Code editor with schema validation & sandbox dry-run runner |
| **Administrator Review** | `![Approval Queue](https://via.placeholder.com/800x450?text=Administrator+Approval+Queue)` | Code inspection, version comparison diffs, and approval controls |
| **Runtime Approval Queue**| `![Runtime Approvals](https://via.placeholder.com/800x450?text=Runtime+Write+Action+Approval+Queue)` | Live human-in-the-loop write request approval dashboard |

---

## ⚠️ Known Limitations

1. **SQLite Concurrency**: SQLite is utilized for single-file deployment. Production enterprise deployments requiring high write concurrency should configure PostgreSQL.
2. **Subprocess Overhead**: Process creation overhead (~15ms per run) is incurred for each sandbox execution due to subprocess isolation.

---

## 🔮 Future Enhancements

- 🐘 **PostgreSQL & Alembic Integration**: Migration to PostgreSQL with explicit schema migration scripts.
- ⚡ **Celery & Redis Task Queues**: Asynchronous background worker pools for long-running batch executions.
- 🔍 **Vector Embedding Tool Search**: Integration of vector embeddings (`pgvector` / `Qdrant`) for semantic skill selection.
- 🌐 **Webhooks & Event Triggers**: Webhook subscriptions for external event-driven skill invocations.

---

## 📜 License

Distributed under the MIT License. See `LICENSE` for details.

---

## 👤 Author

**SkillForge AI Engineering Team**
- GitHub: [@thota-rojasree-19](https://github.com/thota-rojasree-19)
