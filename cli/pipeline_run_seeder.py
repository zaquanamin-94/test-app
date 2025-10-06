import typer
from src.utils.db import get_session
from src.data_v2.data_v2_model import PipelineRun
from src.annotationTemplate.annotationTemplate_service import get_default_template_by_modality
from src.user.user_service import UserService
from datetime import datetime, timezone
import uuid
import sqlalchemy as sa
import csv
import os

app = typer.Typer()

@app.command()
def default(count: int = 3):
    """
    Seed default pipeline_run data with generated UUIDs.
    """
    session_gen = get_session()
    session = next(session_gen)
    try:
        typer.echo(f"Seeding {count} default pipeline_run records...")
        modality = "text"
        # Get default template for text modality
        default_template = get_default_template_by_modality(session, modality)
        
        if not default_template:
            typer.echo(f"Warning: No default template found for {modality} modality. Pipeline runs will be created without template_id.")
            template_id = None
        else:
            template_id = default_template.id
            typer.echo(f"Using default template for {modality} modality: {template_id}")

        # Create pipeline_run records with generated UUIDs
        for i in range(count):
            
            pipeline_run = PipelineRun(
                id=uuid.uuid4(),
                run_id=f"run-{i+1}",
                run_name=f"Run {i+1}",
                modality=modality,
                template_id=template_id,
                download_link=f"https://example.com/run-{i+1}.zip",
                created_by="seeder",
                created_at=datetime.now(timezone.utc),
                updated_by="seeder",
                updated_at=datetime.now(timezone.utc)
            )
            session.add(pipeline_run)
            
            template_info = f" (template: {template_id})" if template_id else " (no template)"
            typer.echo(f"Pipeline run created: {pipeline_run}{template_info}")

        session.commit()
        typer.echo(f"{count} default pipeline_run records seeded.")
    finally:
        session.close()
        try:
            next(session_gen)
        except StopIteration:
            pass

@app.command()
def truncate():
    """
    Truncate pipeline_run data.
    """
    session_gen = get_session()
    session = next(session_gen)
    try:
        session.exec(sa.text('DELETE FROM pipeline_run_annotator'))
        session.exec(sa.text('DELETE FROM pipeline_run_qa'))
        session.exec(sa.text('DELETE FROM package'))
        session.exec(sa.text('DELETE FROM pipeline_run'))
        session.commit()
        typer.echo("Pipeline run data truncated.")
    finally:
        session.close()
        try:
            next(session_gen)
        except StopIteration:
            pass

@app.command()
def import_csv():
    """
    Import pipeline_run data from CSV file.
    """
    session_gen = get_session()
    session = next(session_gen)
    try:
        typer.echo("Importing pipeline_run data from CSV...")
        
        # Path to the CSV file
        csv_path = "resources/seeds/pipeline_run.csv"
        
        if not os.path.exists(csv_path):
            typer.echo(f"Error: CSV file not found at {csv_path}")
            return
        
        # Get admin user using UserService
        user_service = UserService(session)
        admin_user = user_service.get_user_by_username("admin")
        
        if not admin_user:
            typer.echo("Error: Admin user not found. Please ensure a user with username 'admin' exists.")
            return
        
        admin_user_id = admin_user.id
        typer.echo(f"Found admin user with ID: {admin_user_id}")
        
        # Read CSV and process each row
        with open(csv_path, 'r', newline='', encoding='utf-8') as csvfile:
            reader = csv.DictReader(csvfile)
            
            for row in reader:
                run_id = row['run_id']
                modality = row['modality']
                data_type = row['data_type']
                
                # Get default template for the modality
                template = get_default_template_by_modality(session, modality)
                
                if not template:
                    typer.echo(f"Warning: No default template found for modality '{modality}'. Skipping row with run_id: {run_id}")
                    continue
                
                template_id = template.id

                # Create pipeline_run record
                pipeline_run = PipelineRun(
                    id=uuid.uuid4(),
                    run_id=run_id,
                    run_name=run_id,  # Using run_id as run_name
                    modality=modality,
                    data_type=data_type,
                    template_id=template_id,
                    download_link=f"s3://deltalake/data/{data_type}/{run_id}",
                    created_by=admin_user_id,
                    created_at=datetime.now(timezone.utc),
                    updated_by=admin_user_id,
                    updated_at=datetime.now(timezone.utc)
                )
                
                session.add(pipeline_run)
                typer.echo(f"Added pipeline_run: {run_id} (modality: {modality}, template: {template_id})")
        
        session.commit()
        typer.echo("CSV import completed successfully.")
        
    except Exception as e:
        session.rollback()
        typer.echo(f"Error during import: {str(e)}")
        raise
    finally:
        session.close()
        try:
            next(session_gen)
        except StopIteration:
            pass

if __name__ == "__main__":
    app() 