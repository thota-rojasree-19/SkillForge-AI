import requests
import json
import time

BASE_URL = "http://127.0.0.1:8001"

def audit_backend():
    print("====================================================")
    print("         SKILLFORGE AI PRODUCTION READINESS AUDIT   ")
    print("====================================================\n")

    results = {}

    # 1. Swagger Docs & Health
    try:
        r_docs = requests.get(f"{BASE_URL}/docs", timeout=5)
        results["swagger_docs"] = (r_docs.status_code == 200)
        print(f"[1/6] Swagger UI (/docs): {'PASS' if results['swagger_docs'] else 'FAIL'} (HTTP {r_docs.status_code})")
    except Exception as e:
        results["swagger_docs"] = False
        print(f"[1/6] Swagger UI (/docs): FAIL ({e})")

    # 2. Authentication & Demo User Login
    session = requests.Session()
    dev_token = None
    try:
        r_login = session.post(
            f"{BASE_URL}/api/v1/auth/token",
            data={"username": "developer@aggroso.com", "password": "developer@123"},
            timeout=5
        )
        if r_login.status_code == 200 and "access_token" in r_login.json():
            dev_token = r_login.json()["access_token"]
            results["authentication"] = True
            print(f"[2/6] Auth & JWT Validation: PASS (JWT Token acquired)")
        else:
            results["authentication"] = False
            print(f"[2/6] Auth & JWT Validation: FAIL ({r_login.text})")
    except Exception as e:
        results["authentication"] = False
        print(f"[2/6] Auth & JWT Validation: FAIL ({e})")

    headers = {"Authorization": f"Bearer {dev_token}"} if dev_token else {}

    # 3. Approved Skills & Tool Library Retrieval
    try:
        r_skills = session.get(f"{BASE_URL}/api/v1/skills", headers=headers, timeout=5)
        r_tools = session.get(f"{BASE_URL}/api/v1/tools", headers=headers, timeout=5)
        if r_skills.status_code == 200 and r_tools.status_code == 200:
            skills_cnt = len(r_skills.json())
            tools_cnt = len(r_tools.json())
            results["skills_retrieval"] = True
            print(f"[3/6] Skills System Retrieval: PASS ({skills_cnt} active skills, {tools_cnt} approved tools)")
        else:
            results["skills_retrieval"] = False
            print(f"[3/6] Skills System Retrieval: FAIL")
    except Exception as e:
        results["skills_retrieval"] = False
        print(f"[3/6] Skills System Retrieval: FAIL ({e})")

    # 4. Orchestrator Pipeline Verification (All 11 Commands)
    test_commands = [
        "Calculate (25+15)*2",
        "Evaluate 50/5",
        "Compute 9*8",
        "Run calculator with expr=(25+15)*2",
        "Run calculator with expression=(25+15)*2",
        "Run calculator with equation=(25+15)*2",
        "Run age_checker with age=22",
        "Check age 22",
        "Age is 65",
        "Run password_strength_checker with password=Skill@123",
        "Check password strength of Skill@123"
    ]

    print("\n--- Testing Orchestrator 11 Commands Pipeline ---")
    passed_cmd_count = 0

    for idx, cmd in enumerate(test_commands, 1):
        try:
            r_chat = session.post(
                f"{BASE_URL}/api/v1/agent/chat",
                json={"message": cmd},
                headers=headers,
                timeout=15
            )
            if r_chat.status_code == 200:
                body = r_chat.json()
                status = body.get("status")
                tool = body.get("tool_called")
                inp = body.get("tool_input")
                out = body.get("tool_output")
                
                if status == "tool_success":
                    passed_cmd_count += 1
                    print(f"   [{idx:02d}/11] '{cmd}' -> Tool: {tool} | Input: {inp} | Output: {out} [PASS]")
                else:
                    print(f"   [{idx:02d}/11] '{cmd}' -> Status: {status} [FAIL]")
            else:
                print(f"   [{idx:02d}/11] '{cmd}' -> HTTP {r_chat.status_code} [FAIL]")
        except Exception as e:
            print(f"   [{idx:02d}/11] '{cmd}' -> Exception: {e} [FAIL]")

    results["orchestrator_pipeline"] = (passed_cmd_count == 11)
    print(f"Orchestrator Pipeline Score: {passed_cmd_count}/11 Passed ({passed_cmd_count/11*100:.1f}%)\n")

    # 5. Execution History & Audit Logs
    time.sleep(2)  # Allow server to settle after orchestrator pipeline
    try:
        r_hist = session.get(f"{BASE_URL}/api/v1/sandbox/history", headers=headers, timeout=30)
        if r_hist.status_code == 200:
            hist_cnt = len(r_hist.json())
            results["execution_history"] = True
            print(f"[5/6] Sandbox Execution History: PASS ({hist_cnt} records logged)")
        else:
            results["execution_history"] = False
            print(f"[5/6] Sandbox Execution History: FAIL (HTTP {r_hist.status_code})")
    except Exception as e:
        results["execution_history"] = False
        print(f"[5/6] Sandbox Execution History: FAIL ({e})")

    # 6. Final Status Summary
    all_passed = all(results.values())
    print("\n====================================================")
    print(f"FINAL AUDIT RESULT: {'ALL SYSTEMS GO' if all_passed else 'ISSUES DETECTED'}")
    print("====================================================")

if __name__ == "__main__":
    audit_backend()
