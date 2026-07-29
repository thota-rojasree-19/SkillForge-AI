import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.database import Base, engine

client = TestClient(app)

# Ensure database tables are created for API testing
Base.metadata.create_all(bind=engine)

def test_api_health():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.json() == {"status": "healthy"}

def test_api_root():
    response = client.get("/")
    assert response.status_code == 200
    assert "message" in response.json()

def test_api_unauthorized_skills():
    # Attempting to fetch skills without JWT should return 401
    response = client.get("/api/v1/skills")
    assert response.status_code == 401

def test_api_register_and_login():
    # Register developer
    reg_payload = {
        "email": "dev_test_api@example.com",
        "password": "devpassword123",
        "full_name": "Test Developer",
        "role": "developer"
    }
    # If user already exists (from a previous run), status might be 400. That's fine.
    response = client.post("/api/v1/auth/register", json=reg_payload)
    assert response.status_code in [200, 400]
    
    login_payload = {
        "username": "dev_test_api@example.com",
        "password": "devpassword123"
    }
    response = client.post("/api/v1/auth/token", data=login_payload)
    assert response.status_code == 200
    token_data = response.json()
    assert "access_token" in token_data
    assert token_data["token_type"] == "bearer"
