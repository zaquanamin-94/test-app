import typer
from src.utils.db import get_session
from src.annotationTemplate.annotationTemplate_service import create_template
from src.annotationTemplate.annotationTemplate_schema import AnnotationTemplateCreate, AnnotationTemplateField
from src.user.user_service import UserService
from src.config import Config
import uuid
import random
import sys
import sqlalchemy as sa

app = typer.Typer()

# Common required fields for all templates
REQUIRED_FIELDS = [
    AnnotationTemplateField(
        id="not_usable",
        label="Not Usable",
        type="checkbox",
        defaultValue=False
    ),
    AnnotationTemplateField(
        id="qa_feedback",
        label="QA Feedback",
        type="text",
        defaultValue=""
    ),
    AnnotationTemplateField(
        id="qa_flag",
        label="QA Flag",
        type="select",
        options=["PASS", "FAIL"]
    )
]

def get_random_user(users):
    """Get a random user from the list of users."""
    return random.choice(users)

@app.command()
def default():
    """
    Seed default annotation templates.
    """
    # Retrieve a session instance from the generator
    session_gen = get_session()
    session = next(session_gen)
    try:
        # Get all users for random assignment
        user_service = UserService(session)
        users = user_service.get_users()
        
        if not users:
            typer.echo("Error: No users found in the database. Please create at least one user first.")
            typer.echo("You can create a user using: python -m cli.seeders user")
            sys.exit(1)
        
        typer.echo("Seeding annotation templates...")
        
        try:
            # Basic Annotation Template
            creator = get_random_user(users)
            updater = get_random_user(users)
            typer.echo(f"Creating Basic Annotation template - Created by: {creator.username}, Updated by: {updater.username}")
            
            basic_template_text = AnnotationTemplateCreate(
                name="Text Basic Annotation",
                description="Basic template for simple annotation tasks",
                fields=REQUIRED_FIELDS + [
                    AnnotationTemplateField(
                        id="corrected_question",
                        label="Question Improved",
                        type="text",
                        defaultValue=""
                    ),
                    AnnotationTemplateField(
                        id="corrected_answer",
                        label="Answer Improved",
                        type="text",
                        defaultValue=""
                    )
                ],
                modality="text",
                is_default=True,
                created_by=creator.id,
                updated_by=updater.id
            )
            create_template(session, basic_template_text)
            typer.echo("Created Basic Annotation template")
            
            # Standard Annotation Template
            creator = get_random_user(users)
            updater = get_random_user(users)
            typer.echo(f"Creating Standard Annotation template - Created by: {creator.username}, Updated by: {updater.username}")
            
            standard_template = AnnotationTemplateCreate(
                name="Text Standard Annotation",
                description="Standard template with basic quality checks",
                fields=REQUIRED_FIELDS + [
                    AnnotationTemplateField(
                        id="corrected_question",
                        label="Question Improved",
                        type="text",
                        defaultValue=""
                    ),
                    AnnotationTemplateField(
                        id="corrected_answer",
                        label="Answer Improved",
                        type="text",
                        defaultValue=""
                    ),
                    AnnotationTemplateField(
                        id="grammar",
                        label="Grammar",
                        type="checkbox",
                        defaultValue=True
                    ),
                    AnnotationTemplateField(
                        id="spelling",
                        label="Spelling",
                        type="checkbox",
                        defaultValue=True
                    ),
                    AnnotationTemplateField(
                        id="fluency",
                        label="Fluency",
                        type="checkbox",
                        defaultValue=True
                    )
                ],
                modality="text",
                is_default=False,
                created_by=creator.id,
                updated_by=updater.id
            )
            create_template(session, standard_template)
            typer.echo("Created Standard Annotation template")
            
            # Advanced Annotation Template
            creator = get_random_user(users)
            updater = get_random_user(users)
            typer.echo(f"Creating Advanced Annotation template - Created by: {creator.username}, Updated by: {updater.username}")
            
            advanced_template = AnnotationTemplateCreate(
                name="Advanced Annotation",
                description="Comprehensive template for detailed annotation tasks",
                fields=REQUIRED_FIELDS + [
                    AnnotationTemplateField(
                        id="corrected_question",
                        label="Question Improved",
                        type="text",
                        defaultValue=""
                    ),
                    AnnotationTemplateField(
                        id="corrected_answer",
                        label="Answer Improved",
                        type="text",
                        defaultValue=""
                    ),
                    AnnotationTemplateField(
                        id="question_format",
                        label="Question Format",
                        type="checkbox",
                        defaultValue=True
                    ),
                    AnnotationTemplateField(
                        id="answer_format",
                        label="Answer Format",
                        type="checkbox",
                        defaultValue=True
                    ),
                    AnnotationTemplateField(
                        id="grammar",
                        label="Grammar",
                        type="checkbox",
                        defaultValue=True
                    ),
                    AnnotationTemplateField(
                        id="spelling",
                        label="Spelling",
                        type="checkbox",
                        defaultValue=True
                    ),
                    AnnotationTemplateField(
                        id="fluency",
                        label="Fluency",
                        type="checkbox",
                        defaultValue=True
                    ),
                    AnnotationTemplateField(
                        id="is_correct_answer",
                        label="Correct Answer",
                        type="checkbox",
                        defaultValue=True
                    ),
                    AnnotationTemplateField(
                        id="is_correct_reasoning",
                        label="Correct Reasoning",
                        type="checkbox",
                        defaultValue=True
                    ),
                    AnnotationTemplateField(
                        id="question_type",
                        label="Question Type",
                        type="select",
                        options=["Factual", "Opinion", "Hypothetical", "Other"],
                        defaultValue="Factual"
                    ),
                    AnnotationTemplateField(
                        id="notes",
                        label="Notes",
                        type="text",
                        defaultValue=""
                    ),
                    AnnotationTemplateField(
                        id="qa_notes",
                        label="QA Notes",
                        type="text",
                        defaultValue=""
                    )
                ],
                modality="text",
                is_default=False,
                created_by=creator.id,
                updated_by=updater.id
            )
            create_template(session, advanced_template)
            typer.echo("Created Advanced Annotation template")

            basic_template_audio = AnnotationTemplateCreate(
                name="Audio Basic Annotation",
                description="Basic template for simple annotation tasks",
                fields=REQUIRED_FIELDS,
                modality="audio",
                is_default=True,
                created_by=creator.id,
                updated_by=updater.id
            )
            create_template(session, basic_template_audio)
            typer.echo("Created Basic Annotation template for audio")

            basic_template_visual = AnnotationTemplateCreate(
                name="Visual Basic Annotation",
                description="Basic template for simple annotation tasks",
                fields=REQUIRED_FIELDS + [
                    AnnotationTemplateField(
                        id="corrected_text",
                        label="Text Improved",
                        type="text",
                        defaultValue=""
                    ),
                ],
                modality="visual",
                is_default=True,
                created_by=creator.id,
                updated_by=updater.id
            )
            create_template(session, basic_template_visual)
            typer.echo("Created Basic Annotation template for audio")
            
            typer.echo("Annotation templates seeded successfully!")
        except Exception as e:
            typer.echo(f"Error creating templates: {str(e)}")
            sys.exit(1)
    finally:
        session.close()
        try:
            next(session_gen)
        except StopIteration:
            pass

@app.command()
def truncate():
    """
    Truncate annotation templates.
    """
    session_gen = get_session()
    session = next(session_gen)
    try:
        # For MySQL, we need to handle foreign key constraints differently
        # Delete annotation templates first since they reference users
        session.exec(sa.text('DELETE FROM annotation_template'))
        session.commit()
        typer.echo("Annotation templates truncated.")
    finally:
        session.close()
        try:
            next(session_gen)
        except StopIteration:
            pass

if __name__ == "__main__":
    app() 