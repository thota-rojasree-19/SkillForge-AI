# AGGROSO REST API Reference

All backend endpoints are prefixed with `/api/v1`.

---

## 1. Authentication Endpoints

### Register User
`POST /auth/register`
- **Request Body**:
  ```json
  {
    "email": "dev@aggroso.com",
    "password": "devpassword123",
    "first_name": "Developer",
    "role": "developer"
  }
  ```
- **Response (200 OK)**: Returns user ID and metadata.

### Login / Fetch JWT
`POST /auth/token`
- **Request Body** (Form-Data):
  - `username`: Email address
  - `password`: Password
- **Response (200 OK)**:
  ```json
  {
    "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "token_type": "bearer"
  }
  ```

---

## 2. Skills & Versions Endpoints

### Create Skill
`POST /skills` (Requires Token)
- **Request Body**:
  ```json
  {
    "name": "calc_double",
    "description": "Doubles a number.",
    "category": "Math",
    "initial_version": {
      "version": "1.0.0",
      "code": "def handler(inputs):\n    return {'result': inputs.get('val', 0) * 2}",
      "input_schema": {
        "type": "object",
        "properties": { "val": { "type": "integer" } },
        "required": ["val"]
      },
      "output_schema": {
        "type": "object",
        "properties": { "result": { "type": "integer" } }
      }
    }
  }
  ```

### Publish Skill Version
`POST /skills/publish` (Requires Admin Token)
- **Request Body**:
  ```json
  {
    "skill_id": "<skill-uuid>",
    "version_id": "<version-uuid>"
  }
  ```

---

## 3. Sandbox & Orchestrator Endpoints

### Sandbox Dry-Run
`POST /sandbox/dry-run` (Requires Token)
- **Request Body**:
  ```json
  {
    "code": "def handler(inputs):\n    return {'hello': 'world'}",
    "inputs": {}
  }
  ```

### Rerun Execution
`POST /sandbox/rerun` (Requires Token)
- **Request Body**:
  ```json
  {
    "execution_id": "<execution-uuid>"
  }
  ```

### Agent Chat Orchestration
`POST /agent/chat` (Requires Token)
- **Request Headers**:
  - `X-LLM-API-Key`: (Optional) OpenAI API Key
- **Request Body**:
  ```json
  {
    "message": "Double the number 10"
  }
  ```
- **Response**: Returns conversational agent text and tool execution outputs.
