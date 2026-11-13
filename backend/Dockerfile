FROM python:3.11-slim

# Install system dependencies including build tools for psutil, docker CLI, curl, openssl, and util-linux
RUN apt-get update && apt-get install -y \
    gcc \
    python3-dev \
    curl \
    openssl \
    util-linux \
    && curl -fsSL https://get.docker.com | sh \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY main.py .

RUN mkdir -p /app/data

EXPOSE 8001

CMD ["uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8001"]
