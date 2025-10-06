import typer
from src.utils.db import get_session
from faker import Faker
import sqlalchemy as sa

from src.user.user_service import UserService
from src.user.user_model import UserCreate
from . import annotation_template_seeder
from . import pipeline_run_seeder
from . import pipeline_run_data_seeder
from . import role_permission_seeder
from . import user_seeder
from src.role.role_model import Role
from . import taxonomy_seeder

app = typer.Typer()
fake = Faker()

@app.command()
def truncate_all():
    """
    Truncate all data.
    """
    role_permission_seeder.truncate()
    user_seeder.truncate()
    annotation_template_seeder.truncate()
    pipeline_run_data_seeder.truncate()
    pipeline_run_seeder.truncate()
    taxonomy_seeder.truncate()
    typer.echo(f"All data truncated.")

@app.command()
def default():
    """
    Seed default data.
    """
    typer.echo(f"Seeding default roles and permissions...")
    role_permission_seeder.truncate()
    role_permission_seeder.default()
    typer.echo(f"Default roles and permissions seeded.")

    # Retrieve a session instance from the generator
    session_gen = get_session()
    session = next(session_gen)
    try:
        typer.echo(f"Seeding default users...")
        user_seeder.truncate()
        user_seeder.default()

        typer.echo(f"Default users seeded.")
    finally:
        session.close()
        try:
            next(session_gen)
        except StopIteration:
            pass

    typer.echo(f"Seeding default annotation templates...")
    annotation_template_seeder.truncate()
    annotation_template_seeder.default()
    typer.echo(f"Default annotation templates seeded.")

    typer.echo(f"Seeding default pipeline runs...")
    pipeline_run_seeder.truncate()
    pipeline_run_seeder.default(1)
    typer.echo(f"Default pipeline runs seeded.")
    
    typer.echo(f"Seeding default pipeline run data...")
    pipeline_run_data_seeder.truncate()
    pipeline_run_data_seeder.default(100)
    typer.echo(f"Default pipeline run data seeded.")

@app.command()
def users(count: int = typer.Option(1, help="Number of users to create")):
    """
    Seed user data.
    """
    user_seeder.default(count=count)

@app.command()
def taxonomy(reset: bool = False):
    """
    Seed taxonomies and categories from mock_data.json.
    """
    if reset is True:
        taxonomy_seeder.truncate()
    taxonomy_seeder.default()

@app.command()
def annotation_template(reset: bool = False):
    """
    Seed annotation templates.
    """
    if reset is True:
        annotation_template_seeder.truncate()
    annotation_template_seeder.default()

@app.command()
def pipeline_run(reset: bool = False):
    """
    Seed pipeline_run data.
    """
    if reset is True:
        pipeline_run_seeder.truncate()
    pipeline_run_seeder.default()

@app.command()
def pipeline_run_data(reset: bool = False, count_per_run: int = 5):
    """
    Seed pipeline_run_data records.
    """
    if reset is True:
        pipeline_run_data_seeder.truncate()
    pipeline_run_data_seeder.default(count_per_run=count_per_run)

@app.command()
def role_permission(reset: bool = False):
    """
    Seed roles and permissions, and their associations.
    """
    if reset is True:
        role_permission_seeder.truncate()
    role_permission_seeder.default()

if __name__ == "__main__":
    app()