# =============================================================================
# Dockerfile — Python AI Microservice (FastAPI + LangChain)
# =============================================================================

FROM python:3.12-slim

WORKDIR /app

# Copy requirements FIRST to exploit Docker's layer cache.
# If requirements.txt doesn't change between builds, this layer is reused
# and `pip install` is skipped — making subsequent builds much faster.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy the application code after dependencies are installed
COPY . .

# Document which port the app listens on (doesn't actually publish it — that's
# done in docker-compose.yml)
EXPOSE 8000

# Start the FastAPI app using uvicorn (the ASGI server).
# --host 0.0.0.0  — Listen on all interfaces (required inside Docker containers).
# --port 8000     — Match the EXPOSE above.
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
