# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Common Development Commands

### Backend Development

```bash
# Start the development environment (FastAPI + MySQL + MinIO)
docker compose up -d

# Access the containerized environment
./ailab bash

# Run database migrations
./ailab alembic upgrade head

# Create a new migration
./ailab alembic revision --autogenerate -m "Description"

# Seed default data (includes default users)
./ailab python -m cli.seeders default

# Create a new package/module
./ailab python -m cli.make package <package_name>

# Run tests
./ailab pytest

# Run specific test markers
./ailab pytest -m unit
./ailab pytest -m integration
./ailab pytest -m "not slow"

# Install Python dependencies
./ailab pip install <package>

# Access MySQL database
./ailab -c fastapi_mysql mysql -ufastapi_user -pfastapi_pass
```

### Frontend Development

```bash
# Navigate to UI directory
cd ui

# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Type check TypeScript
npm run check
```

### Spark Job Operations

```bash
# Start Spark container
docker compose -f docker-compose.spark.yml up -d

# Execute Spark job
docker exec dot-spark-1 spark-run /app/spark/main.py

# Debug Delta Lake tables
docker exec dot-spark-1 spark-run /app/spark/view_delta_history.py
```

## Architecture Overview

### Core Domain Structure

The application follows a domain-driven design pattern where each feature is organized as a package under `/src/`:

- **Authentication & Authorization**: JWT-based auth with role-based access control (RBAC)
  - `/src/auth/` - Authentication logic
  - `/src/role/` - Role management
  - `/src/permission/` - Permission system
  
- **Data Management**:
  - `/src/dataset/` - Dataset operations and metadata
  - `/src/data/` - Data management services
  - `/src/deltalake/` - Delta Lake integration for scalable data storage
  - `/src/package/` - Package management system
  
- **Annotation System**:
  - `/src/annotator/` - Annotator user management
  - `/src/annotationTemplate/` - Annotation template configuration
  - `/src/taxonomy/` - Hierarchical taxonomy management
  
- **Quality Assurance**:
  - `/src/qa/` - QA workflow implementation
  
- **AI Integration**:
  - `/src/ai/` - OpenAI API integration for AI-assisted features

### API Design Patterns

Each domain package follows this structure:
```
[domain]/
├── [domain]_route.py    # FastAPI route definitions
├── [domain]_model.py    # SQLModel database models
├── [domain]_schema.py   # Pydantic schemas for API validation
└── [domain]_service.py  # Business logic implementation
```

### Database Architecture

- **ORM**: SQLModel (combines SQLAlchemy + Pydantic)
- **Migrations**: Alembic (auto-generate from models)
- **Primary Keys**: UUID-based, not auto-increment
- **Relationships**: Defined using SQLModel relationship patterns

### Data Lake Integration

The system uses Delta Lake for large-scale data storage:
- Delta tables stored in MinIO (S3-compatible)
- Spark jobs process annotator updates and merge into Delta tables
- Tables organized by `pipeline_run_id` and `data_type`

### WebSocket Support

Real-time updates via WebSocket connections:
- Centralized WebSocketConnectionManager
- Event-based broadcasting system
- Used for live collaboration features

## Testing Guidelines

- **Coverage Requirement**: 80% minimum
- **Test Organization**:
  - `/tests/api_routes/` - API endpoint tests
  - `/tests/features/` - Feature integration tests
  - `/tests/locust/` - Load testing scenarios
- **Markers**: `unit`, `integration`, `slow`
- **Framework**: pytest with async support

## Important Considerations

1. **Container-First Development**: All Python/pip commands must run inside the Docker container via `./ailab`

2. **Model Registration**: New SQLModel models must be imported in `alembic/env.py` for migration detection

3. **UUID Primary Keys**: Always use `id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)`

4. **Storage Paths**: Runtime files go in `/storage/` (logs, media uploads)

5. **Environment Variables**: Required vars documented in `.env.example`

6. **API Versioning**: All API routes under `/api/v1/`

7. **Monitoring**: New Relic and Prometheus instrumentation built-in