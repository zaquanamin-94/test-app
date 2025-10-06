import typer
from src.utils.db import get_session
from src.user.user_service import UserService
from src.user.user_model import UserCreate
from src.utils.security import create_access_token

app = typer.Typer()

@app.command()
def hello_world(name: str):
    print(f"Hello `{name}`")

@app.command()
def create_user(
    username: str,
    name: str,
    email: str,
    age: int,
    height: float,
    weight: float,
    password: str
):
    """
    Create a new user.
    """
    # Retrieve a session instance from the generator
    session_gen = get_session()
    session = next(session_gen)

    try:   
        service = UserService(session)
        
        user_data = UserCreate(
            username=username,
            name=name,
            email=email,
            age=age,
            height=height,
            weight=weight,
            password=password
        )
        
        user = service.create_user(user_data)
        
        typer.echo(f"User created: {user}")
    except Exception as e:
        typer.echo(f"Error creating user: {e}", err=True)
        raise typer.Exit(1)
    finally:
        session.close()
        try:
            next(session_gen)
        except StopIteration:
            pass

@app.command()
def generate_service_account_token():
    """
    Generate a non-expiring access token for the service-account user.
    """
    from src.permission.permission_model import Permission
    session_gen = get_session()
    session = next(session_gen)
    try:
        service = UserService(session)
        user = service.get_user_by_username("service-account")
        if not user:
            typer.echo("Service account user not found.", err=True)
            raise typer.Exit(1)
        token = create_access_token(data={"sub": user.username}, no_exp=True)
        typer.echo(f"=== SERVICE ACCOUNT TOKEN  ===\n{token}")
    finally:
        session.close()
        try:
            next(session_gen)
        except StopIteration:
            pass

@app.command()
def show_parquet(file_path: str):
    import pyarrow.parquet as pq

    pf = pq.ParquetFile(file_path)

    print("Schema:")
    print(pf.schema_arrow)

    print("Number of rows:", pf.metadata.num_rows)
    print("File size (bytes):", pf.metadata.serialized_size)

    # Show sample rows
    table = pf.read(nrows=5)
    print(table.to_pandas())

@app.command()
def overwrite_delta(run_id):
    """
    Overwrite Delta table with compaction-nize data.
    """
    from src.deltalake.deltalake_service import DeltaLakeService
    overwrite_delta(run_id)

if __name__ == "__main__":
    app()