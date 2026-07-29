import pytest
from app.core.sandbox.ast_checker import verify_code_security
from app.core.sandbox.runner import execute_skill_code

def test_ast_checker_prohibits_dangerous_modules():
    dangerous_code = "import os\ndef handler(inputs):\n    return {}"
    is_secure, errors = verify_code_security(dangerous_code)
    assert not is_secure
    assert any("prohibited module" in err for err in errors)

def test_ast_checker_prohibits_eval():
    dangerous_code = "def handler(inputs):\n    eval('1+1')\n    return {}"
    is_secure, errors = verify_code_security(dangerous_code)
    assert not is_secure
    assert any("built-in function 'eval'" in err for err in errors)

def test_ast_checker_accepts_clean_handler():
    clean_code = "def handler(inputs):\n    val = inputs.get('val', 0)\n    return {'result': val * 2}"
    is_secure, errors = verify_code_security(clean_code)
    assert is_secure
    assert len(errors) == 0

def test_sandbox_runs_valid_code():
    code = "def handler(inputs):\n    return {'result': 42}"
    res = execute_skill_code(code, {})
    assert res.success
    assert res.output == {'result': 42}

def test_sandbox_catches_infinite_loop_timeout():
    infinite_loop_code = "def handler(inputs):\n    while True:\n        pass\n    return {}"
    res = execute_skill_code(infinite_loop_code, {}, timeout_seconds=1.0)
    assert not res.success
    assert "Timeout" in res.error

def test_approval_idempotency():
    from app.database import SessionLocal, Base, engine
    from app.services.skill_service import create_approval_record
    from app.schemas import ApprovalCreate
    from app.models import User, Skill, SkillVersion, Approval
    
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == "test_approvals@example.com").first()
        if not user:
            user = User(email="test_approvals@example.com", password_hash="hash", role="admin")
            db.add(user)
            db.commit()
            db.refresh(user)
            
        skill = db.query(Skill).filter(Skill.name == "mock_approval_skill").first()
        if not skill:
            skill = Skill(name="mock_approval_skill", status="Pending", created_by=user.id)
            db.add(skill)
            db.commit()
            db.refresh(skill)
            
        version = db.query(SkillVersion).filter(SkillVersion.skill_id == skill.id).first()
        if not version:
            mock_code = (
                "def handler(inputs):\n"
                "    return {\n"
                '        "status": "approved",\n'
                '        "message": "Mock approval executed successfully"\n'
                "    }"
            )
            version = SkillVersion(skill_id=skill.id, version="1.0.0", code=mock_code, input_schema="{}", output_schema="{}", created_by=user.id)
            db.add(version)
            db.commit()
            db.refresh(version)
            
        db.query(Approval).filter(Approval.skill_version_id == version.id).delete()
        db.commit()
        
        app_in = ApprovalCreate(version_id=version.id, status="approved", comments="All looks good")
        app1 = create_approval_record(db, app_in, user.id)
        
        app2 = create_approval_record(db, app_in, user.id)
        assert app1.id == app2.id
        
        total_approvals = db.query(Approval).filter(Approval.skill_version_id == version.id, Approval.reviewer_id == user.id).count()
        assert total_approvals == 1
    finally:
        db.close()

def test_instructions_and_examples_persistence():
    from app.database import SessionLocal, Base, engine
    from app.models import User, Skill, SkillVersion
    from app.services.skill_service import create_skill_version
    from app.schemas import SkillVersionCreate
    
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == "test_instructions@example.com").first()
        if not user:
            user = User(email="test_instructions@example.com", password_hash="hash", role="developer")
            db.add(user)
            db.commit()
            db.refresh(user)
            
        skill = db.query(Skill).filter(Skill.name == "instructions_test_skill").first()
        if not skill:
            skill = Skill(name="instructions_test_skill", status="Draft", created_by=user.id)
            db.add(skill)
            db.commit()
            db.refresh(skill)
            
        # Create version with instructions and examples
        ver_create = SkillVersionCreate(
            version="1.0.0",
            code="def handler(inputs):\n    return {}",
            input_schema={},
            output_schema={},
            instructions="Run this to do tests",
            examples=[
                {
                    "name": "Test Example",
                    "input": {"x": 1},
                    "output": {"y": 2}
                }
              ]
        )
        
        ver = create_skill_version(db, skill.id, ver_create, user.id)
        
        # Query from DB to verify persistence
        queried = db.query(SkillVersion).filter(SkillVersion.id == ver.id).first()
        assert queried.instructions == "Run this to do tests"
        
        import json
        parsed_examples = json.loads(queried.examples)
        assert len(parsed_examples) == 1
        assert parsed_examples[0]["name"] == "Test Example"
        assert parsed_examples[0]["input"] == {"x": 1}
        assert parsed_examples[0]["output"] == {"y": 2}
    finally:
        db.close()

def test_unauthorized_tool_refusal():
    # 1. Test when Document Search is called but not in allowed_tools list
    unauthorized_code = (
        "def handler(inputs):\n"
        "    res = document_search('secret info')\n"
        "    return {'result': res}"
    )
    # By default allowed_tools has ["Calculator"]
    res = execute_skill_code(unauthorized_code, {}, allowed_tools=["Calculator"])
    assert not res.success
    assert res.error == "Tool is not permitted for this skill."
    
    # 2. Test when Document Search is in allowed_tools list
    res_authorized = execute_skill_code(unauthorized_code, {}, allowed_tools=["Calculator", "Document Search"])
    assert res_authorized.success
    assert "Mock search results for query: secret info" in res_authorized.output["result"]

def test_max_execution_steps_limit():
    loop_tool_calls_code = (
        "def handler(inputs):\n"
        "    r1 = calculator('1+1')\n"
        "    r2 = calculator('2+2')\n"
        "    r3 = calculator('3+3')\n"
        "    return {'val': r3}"
    )
    # Test case 1: Allow 3 steps -> Should succeed
    res_ok = execute_skill_code(loop_tool_calls_code, {}, allowed_tools=["Calculator"], max_execution_steps=3)
    assert res_ok.success
    assert res_ok.output == {"val": 6}
    assert "Step 1/3" in res_ok.console
    assert "Step 2/3" in res_ok.console
    assert "Step 3/3" in res_ok.console

    # Test case 2: Allow 2 steps -> Third call exceeds -> Should fail
    res_fail = execute_skill_code(loop_tool_calls_code, {}, allowed_tools=["Calculator"], max_execution_steps=2)
    assert not res_fail.success
    assert res_fail.error == "Maximum execution steps exceeded."
    assert "Step 1/2" in res_fail.console
    assert "Step 2/2" in res_fail.console
    assert "Step 3/2" in res_fail.console
    assert "Maximum execution steps exceeded." in res_fail.console

def test_tools_registry_endpoint():
    from app.core.sandbox.registry import TOOL_REGISTRY
    assert len(TOOL_REGISTRY) == 4
    for key, tool in TOOL_REGISTRY.items():
        assert "name" in tool
        assert "description" in tool
        assert "input_schema" in tool
        assert "output_schema" in tool

def test_execution_plan_persistence():
    from app.services.execution_service import create_execution_record
    from app.database import SessionLocal
    db = SessionLocal()
    try:
        from app.models.all_models import SkillVersion, User
        user = db.query(User).first()
        ver = db.query(SkillVersion).first()
        if not user or not ver:
            return # skip if setup hasn't run
        
        record = create_execution_record(
            db=db,
            version_id=ver.id,
            user_id=user.id,
            status="success",
            duration=150.0,
            inputs={"x": 1},
            outputs={"y": 2}
        )
        assert record.status == "success"
        assert len(record.steps) == 9
        steps_sorted = sorted(record.steps, key=lambda s: s.order_index)
        assert steps_sorted[0].step_name == "Skill Selected"
        assert steps_sorted[0].status == "success"
        assert steps_sorted[8].step_name == "Final Output"
        assert steps_sorted[8].status == "success"
    finally:
        db.close()

def test_runtime_write_approval():
    from app.core.sandbox.runner import execute_skill_code
    from app.database import SessionLocal
    from app.models.all_models import RuntimeApproval
    import json
    
    db = SessionLocal()
    try:
        db.query(RuntimeApproval).filter(RuntimeApproval.action_type == "Create Task").delete()
        db.commit()
    finally:
        db.close()
    
    write_code = (
        "def handler(inputs):\n"
        "    res = mock_task_creator('Setup Server')\n"
        "    return {'result': res}"
    )
    
    # 1. Run without token -> Should return Approval Required
    res1 = execute_skill_code(write_code, {}, allowed_tools=["Mock Task Creator"])
    assert not res1.success
    assert res1.error == "Approval Required"
    
    db = SessionLocal()
    try:
        # Create approved token
        token = RuntimeApproval(
            action_type="Create Task",
            arguments=json.dumps({"task_name": "Setup Server"}),
            status="approved"
        )
        db.add(token)
        db.commit()
        db.refresh(token)
        
        # 2. Run with approved token -> Should succeed
        res2 = execute_skill_code(write_code, {}, allowed_tools=["Mock Task Creator"])
        assert res2.success
        assert res2.output["result"]["status"] == "Created"
        
        # Check token updated to used
        db.refresh(token)
        assert token.status == "used"
        
        # 3. Run again -> Should fail with duplicate execution block
        res3 = execute_skill_code(write_code, {}, allowed_tools=["Mock Task Creator"])
        assert not res3.success
        assert res3.error == "This action has already been completed."
    finally:
        db.close()

def test_tool_execution_resilience():
    from app.core.sandbox.runner import execute_skill_code
    fail_code = (
        "def handler(inputs):\n"
        "    res = document_search('query fail')\n"
        "    return {'result': res}"
    )
    res = execute_skill_code(fail_code, {}, allowed_tools=["Document Search"])
    assert not res.success
    assert "Attempt 1/3" in res.console
    assert "Attempt 2/3" in res.console
    assert "Attempt 3/3" in res.console
    assert "Simulated Search Timeout" in res.console

def test_input_validation_enforcement():
    from app.core.sandbox.runner import execute_skill_code
    code = (
        "def handler(inputs):\n"
        "    return {'result': 42}"
    )
    schema = {
        "type": "object",
        "properties": {
            "expr": {"type": "string"}
        },
        "required": ["expr"]
    }
    res = execute_skill_code(code, {}, input_schema=schema)
    assert not res.success
    assert "Validation Failed" in res.error
    assert "Missing required" in res.error and "expr" in res.error

def test_document_search_skill():
    doc_search_code = (
        "def handler(inputs):\n"
        "    query = str(inputs.get('query', '')).strip().lower()\n"
        "    documents = [\n"
        "        'Python Guide',\n"
        "        'Node.js Handbook',\n"
        "        'React Documentation',\n"
        "        'MongoDB Manual',\n"
        "        'AI Agent Design'\n"
        "    ]\n"
        "    matches = [doc for doc in documents if query in doc.lower()]\n"
        "    return {'results': matches}\n"
    )

    # 1. query = "mongo" -> ["MongoDB Manual"]
    res1 = execute_skill_code(doc_search_code, {"query": "mongo"})
    assert res1.success
    assert res1.output == {"results": ["MongoDB Manual"]}

    # 2. query = "React" -> ["React Documentation"]
    res2 = execute_skill_code(doc_search_code, {"query": "React"})
    assert res2.success
    assert res2.output == {"results": ["React Documentation"]}

    # 3. query = "react" -> ["React Documentation"]
    res3 = execute_skill_code(doc_search_code, {"query": "react"})
    assert res3.success
    assert res3.output == {"results": ["React Documentation"]}

    # 4. query = "Guide" -> ["Python Guide"]
    res4 = execute_skill_code(doc_search_code, {"query": "Guide"})
    assert res4.success
    assert res4.output == {"results": ["Python Guide"]}

    # 5. query = "Flutter" -> []
    res5 = execute_skill_code(doc_search_code, {"query": "Flutter"})
    assert res5.success
    assert res5.output == {"results": []}

    # 6. Test leading/trailing whitespace trimming: "  mongo  " -> ["MongoDB Manual"]
    res6 = execute_skill_code(doc_search_code, {"query": "  mongo  "})
    assert res6.success
    assert res6.output == {"results": ["MongoDB Manual"]}

def test_generic_json_schema_validation():
    from app.core.sandbox.runner import validate_json_schema

    age_schema = {"type": "object", "properties": {"age": {"type": "integer", "minimum": 0, "maximum": 120}}, "required": ["age"]}
    greeting_schema = {"type": "object", "properties": {"name": {"type": "string", "pattern": "^[A-Za-z ]+$"}}, "required": ["name"]}
    discount_schema = {"type": "object", "properties": {"price": {"type": "number", "minimum": 0}, "discount": {"type": "number", "minimum": 0, "maximum": 100}}, "required": ["price", "discount"]}

    # Age Checker
    assert validate_json_schema({"age": 25}, age_schema)[0]
    ok, err = validate_json_schema({"age": -1}, age_schema)
    assert not ok and "greater than or equal to 0" in err
    ok, err = validate_json_schema({"age": 121}, age_schema)
    assert not ok and "less than or equal to 120" in err

    # Greeting
    assert validate_json_schema({"name": "Rojasree"}, greeting_schema)[0]
    ok, err = validate_json_schema({"name": "@@@"}, greeting_schema)
    assert not ok and "alphabetic characters" in err
    ok, err = validate_json_schema({"name": 123}, greeting_schema)
    assert not ok and "must be a string" in err

    # Discount Calculator
    assert validate_json_schema({"price": 1000, "discount": 20}, discount_schema)[0]
    ok, err = validate_json_schema({"price": -100, "discount": 20}, discount_schema)
    assert not ok and "greater than or equal to 0" in err
    ok, err = validate_json_schema({"price": 1000, "discount": 120}, discount_schema)
    assert not ok and "less than or equal to 100" in err

def test_orchestrator_schema_validation_and_intent_matching():
    from app.database import SessionLocal
    from app.core.agent.orchestrator import run_agent_orchestrator
    from app.models.all_models import User

    db = SessionLocal()
    try:
        user = db.query(User).first()
        user_id = user.id if user else "test-user-id"

        # 1. Discount Calculator vs Calculator Schema Isolation
        res1 = run_agent_orchestrator(db, "Run discount_calculator with price = 1000 and discount = 20", user_id, user_role="admin")
        assert res1.tool_called == "discount_calculator"
        assert res1.status == "tool_success"

        res2 = run_agent_orchestrator(db, "Run discount_calculator with price = -100 and discount = 20", user_id, user_role="admin")
        assert res2.tool_called == "discount_calculator"
        assert res2.status == "validation_failure"
        assert "greater than or equal to 0" in res2.response

        # 2. Greeting Pattern Validation
        res3 = run_agent_orchestrator(db, "Run greeting with name = Rojasree", user_id, user_role="admin")
        assert res3.tool_called == "greeting"
        assert res3.status == "tool_success"

        res4 = run_agent_orchestrator(db, "Run greeting with name = @@@", user_id, user_role="admin")
        assert res4.tool_called == "greeting"
        assert res4.status == "validation_failure"
        assert "alphabetic characters" in res4.response

        # 3. Age Checker Validation
        res5 = run_agent_orchestrator(db, "Run age_checker with age = 25", user_id, user_role="admin")
        assert res5.tool_called == "age_checker"
        assert res5.status == "tool_success"

        res6 = run_agent_orchestrator(db, "Run age_checker with age = -1", user_id, user_role="admin")
        assert res6.tool_called == "age_checker"
        assert res6.status == "validation_failure"
        assert "greater than or equal to 0" in res6.response

    finally:
        db.close()

def test_user_data_isolation():
    from app.database import SessionLocal
    from app.services import skill_service, execution_service
    from app.models.all_models import Skill, ExecutionHistory

    db = SessionLocal()
    try:
        user_a_id = "user-a-123"
        user_b_id = "user-b-456"

        # Test skills query isolation
        skills_user_a = skill_service.get_skills(db, user_id=user_a_id, user_role="developer")
        skills_admin = skill_service.get_skills(db, user_id=user_a_id, user_role="admin")
        
        # Verify developer only gets their own skills while admin gets all skills
        for s in skills_user_a:
            assert s.created_by == user_a_id
            
        assert len(skills_admin) >= len(skills_user_a)

        # Test execution logs isolation
        logs_user_a = execution_service.get_logs(db, limit=100, user_id=user_a_id, user_role="developer")
        logs_admin = execution_service.get_logs(db, limit=100, user_id=user_a_id, user_role="admin")

        for log in logs_user_a:
            assert log.initiated_by == user_a_id

        assert len(logs_admin) >= len(logs_user_a)
    finally:
        db.close()

def test_role_based_skill_execution():
    from app.database import SessionLocal
    from app.core.agent.orchestrator import run_agent_orchestrator
    from app.services import skill_service

    db = SessionLocal()
    try:
        user_dev_id = "user-dev-test"
        user_other_id = "user-other-test"

        # Developer execution: Developer can only run their own approved skills
        active_dev = skill_service.get_active_skills_with_latest_version(db, user_id=user_dev_id, user_role="developer")
        for skill, ver in active_dev:
            assert skill.created_by == user_dev_id

        # Admin execution: Admin can run any approved skill in system
        active_admin = skill_service.get_active_skills_with_latest_version(db, user_id=user_dev_id, user_role="admin")
        assert len(active_admin) >= len(active_dev)

        # Developer trying to run a skill not owned by them
        if active_admin and len(active_admin) > len(active_dev):
            other_skill = next(s for s, v in active_admin if s.created_by != user_dev_id)
            res_dev = run_agent_orchestrator(db, f"Run {other_skill.name}", user_dev_id, user_role="developer")
            assert res_dev.status == "conversational"
            assert "is not available in your workspace" in res_dev.response

            # Admin running that same skill
            res_admin = run_agent_orchestrator(db, f"Run {other_skill.name}", user_dev_id, user_role="admin")
            assert res_admin.status != "conversational" or "is not available in your workspace" not in res_admin.response
    finally:
        db.close()




