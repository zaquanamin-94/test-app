ARG NODE_VERSION="18-alpine"
ARG PYTHON_VERSION="3.13-slim"

# Stage 1: Build React Frontend
FROM node:${NODE_VERSION} AS frontend

# Set working dir for your React code
WORKDIR /app/ui

# Copy only package manifests, install deps, then copy the rest and build
COPY ui/package*.json ./
RUN npm ci
COPY ui/ ./
RUN npm run build

# Stage 2: Build Python Backend and Frontend
FROM python:${PYTHON_VERSION}

ARG VERSION="0.0.0"

# Install vim for text editing and tzdata for timezone support
RUN apt-get update && apt-get install -y vim tzdata default-mysql-client && rm -rf /var/lib/apt/lists/*

# Set timezone to GMT+8
ENV TZ=Asia/Kuala_Lumpur
RUN ln -snf /usr/share/zoneinfo/$TZ /etc/localtime && echo $TZ > /etc/timezone

# Set working directory within the container
WORKDIR /app

# Create a virtual environment in /venv (outside /app so it won't be overwritten)
RUN python -m venv /venv

# Ensure that the virtual environment's bin directory is in the PATH
ENV PATH="/venv/bin:$PATH"

# Copy requirements file and install dependencies (including uvicorn)
COPY requirements.txt .

# Set pip defaults (or use inline flags—either way works)
ENV PIP_DEFAULT_TIMEOUT=60 \
    PIP_RETRIES=5

RUN pip install --upgrade pip \
 && pip install --no-cache-dir -r requirements.txt

# Copy backend source code
COPY src src

# Copy cli tools
COPY cli cli

# Copy alembic for migrations
COPY alembic alembic

# Copy alembic.ini
COPY alembic.ini alembic.ini

COPY newrelic.ini newrelic.ini

# Create VERSION.txt from build arg
RUN echo "${VERSION}" > VERSION.txt

# Copy frontend files
COPY --from=frontend /app/ui/dist ./static

# Move contents of static/public to static (if public exists)
RUN if [ -d ./static/public ]; then mv ./static/public/* ./static/ && rmdir ./static/public; fi

# Expose the port that the app will run on
EXPOSE 8080

# Start the app using the Python interpreter
CMD ["newrelic-admin", "run-program", "python", "-m", "uvicorn", "src.main:app", "--host", "0.0.0.0", "--port", "8080"]
