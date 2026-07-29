# Dynamic Tool Authoring & Agent Usage Guide

This guide explains how to define, review, and utilize dynamic skills as tool options in the AGGROSO agent workspace.

---

## 1. Skill Code Architecture

Every dynamic skill must define a root `handler(inputs)` function in Python:

- **Inputs**: A single dictionary (`dict`) representing parsed parameters matching your declared input schema.
- **Outputs**: Must return a JSON-serializable dictionary (`dict`) matching your declared output schema.

### Example: Temperature Converter
```python
def handler(inputs):
    celsius = inputs.get("celsius", 0.0)
    fahrenheit = (celsius * 9/5) + 32
    return {"fahrenheit": fahrenheit}
```

---

## 2. Defining JSON Schemas

JSON Schemas declare exactly what parameters the LLM agent needs to extract from user messages.

### Input Schema
Matches parameters to pass to `handler`:
```json
{
  "type": "object",
  "properties": {
    "celsius": {
      "type": "number",
      "description": "The temperature in Celsius degrees to convert"
    }
  },
  "required": ["celsius"]
}
```

### Output Schema
Matches parameters returned by `handler`:
```json
{
  "type": "object",
  "properties": {
    "fahrenheit": {
      "type": "number"
    }
  }
}
```

---

## 3. Tool Workflow Lifecycle

### Step 1: Draft
Write your Python script and schemas in the **Create Skill** editor panel. Click **Run Sandbox** to dry-run the execution locally.

### Step 2: Testing
Submit your draft to the **Testing** state. Run automated tests to check for time and memory constraints.

### Step 3: Review & Approval
Request admin approval. Administrators review code differences, inspect static security check flags, and click **Approve**.

### Step 4: Publish
Once approved, the skill is automatically exposed to the active LLM agent pool.

---

## 4. Execution via Agent Chat
Simply type queries in the chat terminal:
- *"Convert 25 celsius to fahrenheit"*
- *"Run calculator with expression: (12 + 8) * 4"*

The orchestrator will automatically match your intent, extract schema variables, run the tool inside the sandbox, and reply with the formatted result.
