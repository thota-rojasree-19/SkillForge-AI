from typing import Dict, Any

TOOL_REGISTRY: Dict[str, Dict[str, Any]] = {
    "Calculator": {
        "name": "Calculator",
        "description": "Evaluate arbitrary mathematical expressions using standard Python operator logic.",
        "input_schema": {
            "type": "object",
            "properties": {
                "expr": {
                    "type": "string",
                    "description": "Mathematical expression to solve, e.g., '12 * (3 + 4)'"
                }
            },
            "required": ["expr"]
        },
        "output_schema": {
            "type": "object",
            "properties": {
                "result": {
                    "type": "string",
                    "description": "Calculation outcome or evaluation failure description"
                }
            }
        }
    },
    "Document Search": {
        "name": "Document Search",
        "description": "Mock system search inside document databases. Performs case-insensitive partial text search based on query keywords.",
        "input_schema": {
            "type": "object",
            "properties": {
                "query": {
                    "type": "string",
                    "description": "Key phrases or query terms to search for inside documents"
                }
            },
            "required": ["query"]
        },
        "output_schema": {
            "type": "object",
            "properties": {
                "result": {
                    "type": "string",
                    "description": "JSON serialized string of document matches and matching context snippets"
                }
            }
        }
    },
    "Structured Record Lookup": {
        "name": "Structured Record Lookup",
        "description": "Mock database search returning structured records containing key-value items by ID.",
        "input_schema": {
            "type": "object",
            "properties": {
                "record_id": {
                    "type": "string",
                    "description": "Record identifier key to lookup"
                }
            },
            "required": ["record_id"]
        },
        "output_schema": {
            "type": "object",
            "properties": {
                "record_id": {
                    "type": "string"
                },
                "data": {
                    "type": "string",
                    "description": "Retrieved structured record payload"
                }
            }
        }
    },
    "Mock Task Creator": {
        "name": "Mock Task Creator",
        "description": "Creates task entries inside the mock planning registry.",
        "input_schema": {
            "type": "object",
            "properties": {
                "task_name": {
                    "type": "string",
                    "description": "Readable task title"
                }
            },
            "required": ["task_name"]
        },
        "output_schema": {
            "type": "object",
            "properties": {
                "task_name": {
                    "type": "string"
                },
                "status": {
                    "type": "string",
                    "description": "Created status code"
                }
            }
        }
    }
}
