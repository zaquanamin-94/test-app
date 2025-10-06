from sqlmodel import SQLModel, create_engine, Session
import os

# Read DATABASE_URL from environment variable
DATABASE_URL = os.getenv(
    "DATABASE_URL",
    f"mysql+pymysql://{os.getenv('MYSQL_USER', 'dot')}:{os.getenv('MYSQL_PASSWORD', 'dot')}@{os.getenv('MYSQL_HOST', 'db')}/{os.getenv('MYSQL_DATABASE', 'dot')}",
)

# engine = create_engine(DATABASE_URL, echo=True)

# Create engine with connection pooling for better performance under load
engine = create_engine(
    DATABASE_URL, 
    echo=False,  # Disable SQL echo for better performance
    pool_size=30,  # Increased for moderate load
    max_overflow=50,  # Increased for burst handling
    pool_pre_ping=True,  # Test connections before using them
    pool_recycle=3600,  # Recycle connections after 1 hour
    pool_timeout=30,  # Increased timeout
    connect_args={
        "connect_timeout": 10,  # MySQL connection timeout
    }
)

# Dependency function to get a session


def get_session():
    with Session(engine) as session:
        yield session


in_memory_engine = create_engine("sqlite:///:memory:", echo=True)


def get_test_session():
    SQLModel.metadata.create_all(in_memory_engine)
    with Session(in_memory_engine) as session:
        try:
            yield session
        finally:
            session.close()  # Ensure the session is closed properly
