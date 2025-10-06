import typer
from src.utils.db import get_session
from src.data_v2.data_v2_model import PipelineRun, PipelineRunData
from src.user.user_service import UserService
from src.user.user_model import User
from src.annotationTemplate.annotationTemplate_service import get_template
from datetime import datetime, timezone
import uuid
import sqlalchemy as sa
import random
from faker import Faker

app = typer.Typer()
fake = Faker()

@app.command()
def default(count_per_run: int = 10):
    """
    Seed default pipeline_run_data based on existing pipeline_runs.
    """
    session_gen = get_session()
    session = next(session_gen)
    try:
        typer.echo("Seeding default pipeline_run_data records...")
        
        # Get existing pipeline runs
        pipeline_runs = session.query(PipelineRun).all()
        if not pipeline_runs:
            typer.echo("Error: No pipeline runs found. Please seed pipeline runs first.")
            return
        
        typer.echo(f"Found {len(pipeline_runs)} pipeline runs")
        
        # Get users for assignment
        user_service = UserService(session)
        users = user_service.get_users()
        
        if not users:
            typer.echo("Error: No active users found. Please seed users first.")
            return
        
        user_ids = [user.id for user in users]
        typer.echo(f"Found {len(users)} active users for assignment")
        
        # Define possible statuses
        statuses = ["not_started", "in_progress", "annotation_complete", "ready_for_qa", "qa_approve", "rework"]
        
        total_created = 0
        
        # Create pipeline_run_data records for each pipeline run
        for pipeline_run in pipeline_runs:
            typer.echo(f"\nCreating data for pipeline run: {pipeline_run.run_id}")
            
            # Get the template for this pipeline run
            template = None
            if pipeline_run.template_id:
                template = get_template(session, str(pipeline_run.template_id))
            
            for i in range(count_per_run):
                # Generate data fields based on modality
                if pipeline_run.modality == "text":
                    data_fields = {
                        "question": fake.text(max_nb_chars=100) + "?",
                        "answer": fake.text(max_nb_chars=200),
                        "task": random.choice(["classification", "extraction", "generation", "summarization"]),
                        "domain": random.choice(["medical", "legal", "finance", "general", "technical"]),
                        "reason": fake.text(max_nb_chars=150)
                    }
                elif pipeline_run.modality == "visual":
                    data_fields = {
                        "text": fake.image_url(),
                        "image": fake.url() + ".png",
                    }
                # elif pipeline_run.modality == "audio":
                #     data_fields = {
                #         "audio_url": fake.url() + ".mp3",
                #         "duration_seconds": random.randint(5, 300),
                #         "sample_rate": random.choice([44100, 48000]),
                #         "channels": random.choice([1, 2])
                #     }
                # else:
                #     # Default/other modalities
                #     data_fields = {
                #         "content": fake.text(max_nb_chars=200),
                #         "metadata": {
                #             "source": fake.url(),
                #             "timestamp": fake.date_time().isoformat()
                #         }
                #     }
                
                # Generate template fields based on the actual template
                template_fields = {}
                if template and template.fields:
                    for field in template.fields:
                        field_id = field['id']  # Use the id directly from the schema
                        field_type = field.get('type', 'text')
                        
                        if field_type == 'checkbox':
                            template_fields[field_id] = random.choice([True, False])
                        elif field_type == 'select' and field.get('options'):
                            template_fields[field_id] = random.choice(field['options'])
                        else:  # text type
                            template_fields[field_id] = fake.text(max_nb_chars=50)
                else:
                    # Default template fields if no template
                    template_fields = {
                        "annotation": fake.text(max_nb_chars=100),
                        "confidence": round(random.uniform(0.7, 1.0), 2),
                        "notes": fake.text(max_nb_chars=50)
                    }
                
                # Randomly assign users
                assignee = random.choice(user_ids)
                reviewer = random.choice([u for u in user_ids if u != assignee]) if len(user_ids) > 1 else None
                status = random.choice(statuses)
                
                # Create pipeline_run_data record
                pipeline_run_data = PipelineRunData(
                    id=uuid.uuid4(),
                    pipeline_run_id=pipeline_run.id,
                    data_fields=data_fields,
                    template_fields=template_fields,
                    assignee=assignee,
                    reviewer=reviewer if status in ["completed", "reviewed", "needs_revision"] else None,
                    status=status,
                    created_by=assignee,
                    created_at=datetime.now(timezone.utc),
                    updated_by=assignee,
                    updated_at=datetime.now(timezone.utc)
                )
                
                session.add(pipeline_run_data)
                total_created += 1
            
            typer.echo(f"  Created {count_per_run} data records")
        
        session.commit()
        typer.echo(f"\n✓ Total pipeline_run_data records created: {total_created}")
        
    except Exception as e:
        session.rollback()
        typer.echo(f"Error during seeding: {str(e)}")
        raise
    finally:
        session.close()
        try:
            next(session_gen)
        except StopIteration:
            pass

@app.command()
def truncate():
    """
    Truncate pipeline_run_data table.
    """
    session_gen = get_session()
    session = next(session_gen)
    try:
        # Delete from pipeline_run_data_history first due to foreign key constraint
        session.exec(sa.text('DELETE FROM pipeline_run_data_history'))
        session.exec(sa.text('DELETE FROM pipeline_run_data'))
        session.commit()
        typer.echo("Pipeline run data truncated.")
    finally:
        session.close()
        try:
            next(session_gen)
        except StopIteration:
            pass

@app.command()
def create_specific(pipeline_run_id: str, count: int = 10):
    """
    Create pipeline_run_data for a specific pipeline run.
    """
    session_gen = get_session()
    session = next(session_gen)
    try:
        # Convert string to UUID
        run_uuid = uuid.UUID(pipeline_run_id)
        
        # Check if pipeline run exists
        pipeline_run = session.query(PipelineRun).filter(
            PipelineRun.id == run_uuid
        ).first()
        
        if not pipeline_run:
            typer.echo(f"Error: Pipeline run with ID {pipeline_run_id} not found.")
            return
        
        # Get users for assignment
        user_service = UserService(session)
        users = session.query(user_service.model).filter(
            user_service.model.is_active == 1
        ).all()
        
        if not users:
            typer.echo("Error: No active users found.")
            return
        
        user_ids = [user.id for user in users]
        statuses = ["pending", "in_progress", "completed", "reviewed", "needs_revision"]
        
        typer.echo(f"Creating {count} data records for pipeline run: {pipeline_run.run_id}")
        
        for i in range(count):
            # Get the template for this pipeline run
            template = None
            if pipeline_run.template_id:
                template = get_template(session, str(pipeline_run.template_id))
            
            # Generate data fields based on modality
            if pipeline_run.modality == "text":
                data_fields = {
                    "question": fake.text(max_nb_chars=100) + "?",
                    "answer": fake.text(max_nb_chars=200),
                    "task": random.choice(["classification", "extraction", "generation", "summarization"]),
                    "domain": random.choice(["medical", "legal", "finance", "general", "technical"]),
                    "reason": fake.text(max_nb_chars=150)
                }
            elif pipeline_run.modality == "image":
                data_fields = {
                    "image_url": fake.image_url(),
                    "dimensions": {
                        "width": random.randint(100, 4096),
                        "height": random.randint(100, 4096)
                    },
                    "format": random.choice(["jpg", "png", "webp"]),
                    "size_kb": random.randint(50, 5000)
                }
            elif pipeline_run.modality == "audio":
                data_fields = {
                    "audio_url": fake.url() + ".mp3",
                    "duration_seconds": random.randint(5, 300),
                    "sample_rate": random.choice([44100, 48000]),
                    "channels": random.choice([1, 2])
                }
            else:
                data_fields = {
                    "content": fake.text(max_nb_chars=200),
                    "metadata": {
                        "source": fake.url(),
                        "timestamp": fake.date_time().isoformat()
                    }
                }
            
            # Generate template fields based on the actual template
            template_fields = {}
            if template and template.fields:
                for field in template.fields:
                    field_id = field['id']  # Use the id directly from the schema
                    field_type = field.get('type', 'text')
                    
                    if field_type == 'checkbox':
                        template_fields[field_id] = random.choice([True, False])
                    elif field_type == 'select' and field.get('options'):
                        template_fields[field_id] = random.choice(field['options'])
                    else:  # text type
                        template_fields[field_id] = fake.text(max_nb_chars=50)
            else:
                # Default template fields if no template
                template_fields = {
                    "annotation": fake.text(max_nb_chars=100),
                    "confidence": round(random.uniform(0.7, 1.0), 2),
                    "notes": fake.text(max_nb_chars=50)
                }
            
            assignee = random.choice(user_ids)
            status = random.choice(statuses)
            
            pipeline_run_data = PipelineRunData(
                id=uuid.uuid4(),
                pipeline_run_id=pipeline_run.id,
                data_fields=data_fields,
                template_fields=template_fields,
                assignee=assignee,
                reviewer=random.choice([u for u in user_ids if u != assignee]) if status in ["completed", "reviewed"] and len(user_ids) > 1 else None,
                status=status,
                created_by=assignee,
                created_at=datetime.now(timezone.utc),
                updated_by=assignee,
                updated_at=datetime.now(timezone.utc)
            )
            
            session.add(pipeline_run_data)
        
        session.commit()
        typer.echo(f"✓ Created {count} data records for pipeline run: {pipeline_run.run_id}")
        
    except Exception as e:
        session.rollback()
        typer.echo(f"Error: {str(e)}")
        raise
    finally:
        session.close()
        try:
            next(session_gen)
        except StopIteration:
            pass

if __name__ == "__main__":
    app()