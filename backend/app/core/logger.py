import logging
import time
from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware

# Configure standard logger formatting
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    handlers=[
        logging.StreamHandler()
    ]
)

# Custom loggers for different concerns
system_logger = logging.getLogger("aggroso.system")
user_activity_logger = logging.getLogger("aggroso.activity")
ai_logger = logging.getLogger("aggroso.ai")
sandbox_logger = logging.getLogger("aggroso.sandbox")

# --- FASTAPI LOGGING MIDDLEWARE ---
class LoggingMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        start_time = time.perf_counter()
        
        # Capture basic request details
        method = request.method
        url = request.url.path
        client_host = request.client.host if request.client else "unknown"
        
        system_logger.info(f"Incoming Request: {method} {url} from {client_host}")
        
        try:
            response = await call_next(request)
            duration_ms = (time.perf_counter() - start_time) * 1000
            
            # Log successful completion and execution timing
            system_logger.info(
                f"Completed Request: {method} {url} | Status: {response.status_code} | Duration: {duration_ms:.2f}ms"
            )
            return response
        except Exception as e:
            duration_ms = (time.perf_counter() - start_time) * 1000
            system_logger.error(
                f"Failed Request: {method} {url} | Error: {str(e)} | Duration: {duration_ms:.2f}ms",
                exc_info=True
            )
            raise e

# --- CONVENIENCE LOGGING FUNCTIONS ---

def log_user_activity(email: str, action: str, details: str):
    """
    Logs modifications, credentials changes, approvals, and registration events.
    """
    user_activity_logger.info(f"User: {email} | Action: {action} | Details: {details}")

def log_ai_chat(message: str, prompt_tokens: int = 0, completion_tokens: int = 0):
    """
    Logs LLM input prompts and parsed parameters.
    """
    ai_logger.info(
        f"AI Message: '{message[:50]}...' | Prompt Tokens: {prompt_tokens} | Completion Tokens: {completion_tokens}"
    )

def log_sandbox_execution(skill_name: str, duration_ms: float, success: bool, error: str = None):
    """
    Logs sandbox running metrics, timeouts, and memory outputs.
    """
    status = "SUCCESS" if success else "FAILED"
    error_msg = f" | Error: {error}" if error else ""
    sandbox_logger.info(
        f"Sandbox Execution: {skill_name} | Status: {status} | Duration: {duration_ms:.2f}ms{error_msg}"
    )
