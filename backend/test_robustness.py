import requests
import json
import time

BASE_URL = "http://127.0.0.1:8001"

def test_robustness():
    session = requests.Session()
    tok_res = session.post(
        f"{BASE_URL}/api/v1/auth/token",
        data={"username": "developer@aggroso.com", "password": "developer@123"}
    ).json()

    token = tok_res.get("access_token")
    if not token:
        print("Token acquisition failed:", tok_res)
        return

    headers = {"Authorization": f"Bearer {token}"}

    edge_cases = [
        # --- Calculator ---
        {"name": "Valid Math Expression", "cmd": "Calculate (25+15)*2", "expected_status": "tool_success"},
        {"name": "Arbitrary String Rejection ('hello')", "cmd": "Run calculator with expr=\"hello\"", "expected_status": "validation_failure"},
        {"name": "Malicious Code Injection Rejection", "cmd": "Run calculator with expr=\"import os; os.system('echo 1')\"", "expected_status": "validation_failure"},

        # --- Age Checker ---
        {"name": "Valid Integer Age (22)", "cmd": "Run age_checker with age=22", "expected_status": "tool_success"},
        {"name": "Valid Senior Age (65)", "cmd": "Age is 65", "expected_status": "tool_success"},
        {"name": "Negative Age Rejection (-5)", "cmd": "Run age_checker with age=-5", "expected_status": "validation_failure"},
        {"name": "Unrealistic Age Rejection (150)", "cmd": "Run age_checker with age=150", "expected_status": "validation_failure"},

        # --- Password Strength Checker ---
        {"name": "Valid Password", "cmd": "Run password_strength_checker with password=Skill@123", "expected_status": "tool_success"},
        {"name": "Unicode Password Handling", "cmd": "Run password_strength_checker with password=🔐Pässwôrd123!", "expected_status": "tool_success"},

        # --- NLP Parser & Quoted Inputs ---
        {"name": "Quoted Parameter Value", "cmd": "Run calculator with expr=\"50/5\"", "expected_status": "tool_success"},
        {"name": "Extra Whitespace Handling", "cmd": "   Compute    9 * 8   ", "expected_status": "tool_success"}
    ]

    print("====================================================")
    print("      ORCHESTRATOR & SKILL ROBUSTNESS AUDIT         ")
    print("====================================================\n")

    passed_count = 0

    for idx, tc in enumerate(edge_cases, 1):
        time.sleep(0.5)
        res = session.post(
            f"{BASE_URL}/api/v1/agent/chat",
            json={"message": tc["cmd"]},
            headers=headers
        ).json()

        status = res.get("status")
        err_code = res.get("error_code")
        tool = res.get("tool_called")
        inp = res.get("tool_input")
        out = res.get("tool_output")

        is_pass = (status == tc["expected_status"])
        if is_pass:
            passed_count += 1

        print(f"[{idx:02d}/{len(edge_cases)}] Test Case: {tc['name']}")
        print(f"       Command: '{tc['cmd'].encode('ascii', 'backslashreplace').decode('ascii')}'")
        print(f"       Status: {status} (Expected: {tc['expected_status']}) {'PASS' if is_pass else 'FAIL'}")
        if err_code:
            print(f"       Error Code: {err_code}")
        if out:
            print(f"       Output: {out}")
        print("-" * 65)

    print(f"\nRobustness Test Result: {passed_count}/{len(edge_cases)} Passed ({passed_count/len(edge_cases)*100:.1f}%)\n")

if __name__ == "__main__":
    test_robustness()
