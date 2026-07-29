# Base image
FROM python:3.13-slim as base

# Set working directory
WORKDIR /backend

# Setup environment variables
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

# Install runtime dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Copy requirements
COPY requirements.txt .

# Install dependencies
RUN pip install --no-cache-dir --user -r requirements.txt

# Final stage
FROM python:3.13-slim as final
WORKDIR /backend

# Copy dependencies from base
COPY --from=base /root/.local /root/.local
COPY --from=base /usr/lib /usr/lib

ENV PATH=/root/.local/bin:$PATH

# Copy application files
COPY ./app ./app

# Expose port
EXPOSE 8000

# Start server
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
