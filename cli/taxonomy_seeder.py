import typer
from src.utils.db import get_session
import sqlalchemy as sa
from src.user.user_service import UserService
from src.taxonomy.taxonomy_service import TaxonomyService
from src.taxonomy.taxonomy_schema import TaxonomyCreate, TaxonomyCategoryCreate
import json
import random

app = typer.Typer()

@app.command()
def default():
    """
    Seed taxonomies and categories from resources/seeds/taxonomy.json.
    """
    session_gen = get_session()
    session = next(session_gen)
    try:
        service = TaxonomyService(session)
        typer.echo("Seeding taxonomies and categories...")
        
        # Load mock data
        with open("resources/seeds/taxonomy.json", "r") as f:
            data = json.load(f)
        
        # Dictionary to store taxonomy name to UUID mapping
        taxonomy_map = {}
        
        # get random user
        user_service = UserService(session)
        users = user_service.get_users()
        random_user = random.choice(users)
        typer.echo(f"Random user: {random_user}")
        
        # Seed taxonomies
        for tax in data["taxonomies"]:
            taxonomy_data = TaxonomyCreate(
                name=tax["name"],
                description=tax["description"],
                modality=tax["modality"],
                created_by=str(random_user.id)
            )
            db_taxonomy = service.create_taxonomy(taxonomy_data)
            taxonomy_map[tax["name"]] = db_taxonomy.id
            typer.echo(f"Taxonomy created: {db_taxonomy}")
        
        # Dictionary to store category name to UUID mapping
        category_map = {}
        
        # First pass: Create categories without parents
        for cat in data["categories"]:
            if cat["parent"] is None:
                taxonomy_id = taxonomy_map[cat["taxonomy"]]
                
                category_data = TaxonomyCategoryCreate(
                    taxonomy_id=taxonomy_id,
                    parent_id=None,
                    name=cat["name"],
                    description=cat["description"],
                    prompt=cat["prompt"],
                    weightage=cat["weightage"],
                    created_by=str(random_user.id)
                )
                db_category = service.create_category(taxonomy_id, category_data)
                category_map[cat["name"]] = db_category.id
                typer.echo(f"Root category created: {db_category}")
        
        # Second pass: Create categories with parents
        print("Second pass: Create categories with parents")
        for cat in data["categories"]:
            if cat["parent"] is not None:
                taxonomy_id = taxonomy_map[cat["taxonomy"]]
                parent_id = category_map[cat["parent"]]
                category_data = TaxonomyCategoryCreate(
                    taxonomy_id=taxonomy_id,
                    parent_id=parent_id,
                    name=cat["name"],
                    description=cat["description"],
                    prompt=cat["prompt"],
                    weightage=cat["weightage"],
                    created_by=str(random_user.id)
                )
                db_category = service.create_category(taxonomy_id, category_data)
                category_map[cat["name"]] = db_category.id
                typer.echo(f"Child category created: {db_category}")
        
        typer.echo("Taxonomies and categories seeded.")
        typer.echo("\nTaxonomy mapping:")
        for name, id in taxonomy_map.items():
            typer.echo(f"{name}: {id}")
    finally:
        session.close()
        try:
            next(session_gen)
        except StopIteration:
            pass

@app.command()
def truncate():
    """
    Truncate taxonomy data.
    """
    session_gen = get_session()
    session = next(session_gen)
    try:
        session.exec(sa.text('DELETE FROM taxonomy_category'))
        session.exec(sa.text('DELETE FROM taxonomy'))
        session.commit()
        typer.echo("Taxonomy data truncated.")
    finally:
        session.close()
        try:
            next(session_gen)
        except StopIteration:
            pass

if __name__ == "__main__":
    app() 