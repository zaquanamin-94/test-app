import typer
from src.utils.db import get_session
import sqlalchemy as sa
from src.user.user_service import UserService
from src.user.user_model import UserCreate
from src.role.role_model import Role
from faker import Faker
import os

app = typer.Typer()

@app.command()
def default():
    """
    Seed default user data.
    """
    fake = Faker()

    # Retrieve a session instance from the generator
    session_gen = get_session()
    session = next(session_gen)
    try:
        service = UserService(session)

        # Fetch only the 'Admin' role ID to assign to users
        from src.role.role_service import get_role_by_name
        admin_role = get_role_by_name("Admin", session)
        if not admin_role:
            typer.echo("'Admin' role not found. Please seed roles first via 'role-permission'.", err=True)
            raise typer.Exit(1)
        admin_role_id = str(admin_role.id)

        users = [
            {"username": "dot_admin", "name": "DOT Admin", "email": "dot.support@ytlailabs.com", "password": "password"},
            {"username": "service-account", "name": "Service Account", "email": fake.email(), "password": "service-password"},
        ]

        for user in users:
            # Assign only the 'Admin' role to each user
            user_data = UserCreate(
                username=user["username"],
                name=user["name"],
                email=user["email"],
                password=user["password"],
                age=fake.random_int(min=18, max=80),
                height=fake.random_int(min=150, max=200),
                weight=fake.random_int(min=50, max=150),
                role_ids=[admin_role_id]
            )
            user = service.create_user(user_data)
            typer.echo(f"Admin User created: {user}")

            
        annotator_role = get_role_by_name("Annotator", session)
        if not annotator_role:
            typer.echo("'Annotator' role not found. Please seed roles first via 'role-permission'.", err=True)
            raise typer.Exit(1)
        annotator_role_id = str(annotator_role.id)
        annotators = [
            {"username": "dot_annotator", "name": "DOT Annotator", "email": fake.email(), "password": "password"},
        ]

        for user in annotators:
            # Assign only the 'Admin' role to each user
            user_data = UserCreate(
                username=user["username"],
                name=user["name"],
                email=user["email"],
                password=user["password"],
                age=fake.random_int(min=18, max=80),
                height=fake.random_int(min=150, max=200),
                weight=fake.random_int(min=50, max=150),
                role_ids=[annotator_role_id]
            )
            user = service.create_user(user_data)
            typer.echo(f"Annotator User created: {user}")

        typer.echo(f"Default users seeded.")
    finally:
        session.close()
        try:
            next(session_gen)
        except StopIteration:
            pass

@app.command()
def truncate():
    """
    Truncate user data.
    """
    session_gen = get_session()
    session = next(session_gen)
    try:
        session.exec(sa.text('DELETE FROM annotation_template'))  # References user
        session.exec(sa.text('DELETE FROM user_role'))  # Junction table
        session.exec(sa.text('DELETE FROM user'))  # Parent table
        session.commit()
        typer.echo("User data truncated.")
    finally:
        session.close()
        try:
            next(session_gen)
        except StopIteration:
            pass

if __name__ == "__main__":
    app() 