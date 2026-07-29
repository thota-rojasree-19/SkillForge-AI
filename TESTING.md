# Testing & Verification Guide

This guide details how to run the automated test suites of the SkillForge AI platform.

---

## 1. Backend Testing (Pytest)

The backend includes unit and integration tests verifying the AST checker, sandbox timeouts under infinite loops, and database approvals idempotency.

### Setup Test Environment
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```

### Run Tests
Execute the tests using the Python module launcher:
```bash
python -m pytest
```

---

## 2. E2E Browser Testing (Playwright)

Playwright simulates a full developer/admin workflow in a real browser.

### Setup Playwright
1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install Playwright:
   ```bash
   npm install -D @playwright/test
   npx playwright install
   ```

### Run E2E Tests
1. Make sure your local frontend and backend servers are running.
2. Execute the E2E script:
   ```bash
   npx playwright test ../tests/playwright_test.js
   ```
