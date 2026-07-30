# System Architecture & Security Design

This document details the underlying architecture, data flow, and runtime security features of the AGGROSO platform.

---

## 1. High-Level Blueprint

AGGROSO operates as a multi-tier modular application utilizing a zero-trust execution sandbox:

```
[React SPA Frontend] (Port 80)
         │
         ▼  (REST / JWT APIs)
[FastAPI Backend Router] (Port 8000)
   ├── [PostgreSQL Database Session]
   ├── [Static AST Code Scanner]
   └── [Subprocess Sandbox pool Manager]
```

---

## 2. Zero-Trust Sandbox Isolation

To prevent untrusted user-submitted code from hijacking or damaging the host server, AGGROSO enforces a dual-layered security barrier:

### Layer 1: Static AST Security Analysis
Before any code reaches the executor, the backend parses it into a Python Abstract Syntax Tree (AST). The static checker blocks:
- **Module Imports**: Restricts imports of dangerous modules (`os`, `sys`, `subprocess`, `shutil`, `socket`).
- **Dangerous Callables**: Blocks invocations of built-in functions like `eval()`, `exec()`, `open()`, `compile()`.
- **Structural Integrity**: Rejects codes missing the root `def handler(inputs)` entry point.

### Layer 2: Ephemeral Subprocess Isolation
Code is executed in isolated runtime processes:
- **Environment Purging**: The host system environment variables (secrets, DB paths) are completely stripped from the subprocess block.
- **CPU Timeouts**: Subprocesses are terminated forcefully with a `SIGKILL` if runtime exceeds 5.0 seconds.
- **Restricted I/O**: Inputs and outputs pass strictly via stringified JSON payloads piped through standard input (`sys.stdin`) and stdout (`sys.stdout`).

---

## 3. Database Schema Mapping

The database schema is designed to track audit trails, metrics, and version changes:
- `users`: User roles and login hashes.
- `skills` & `skill_versions`: Version-controlled code and schemas.
- `published_skills` & `draft_skills`: Active runtime version pointers.
- `approvals`: Audit history of code evaluations.
- `execution_history`: Sandbox execution logs, steps, and timings.
