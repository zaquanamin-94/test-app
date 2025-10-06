import typer
import os

app = typer.Typer()

base_dir = os.path.join(os.path.dirname(__file__), '..', 'src')
base_dir = os.path.abspath(base_dir)

@app.command()
def package(name: str):
    """
    Create a new package for a new app domain.
    """
    pkg_path = os.path.join(base_dir, name)

    typer.echo(f"Creating `{pkg_path}` package...")

    # Create the package directory
    os.makedirs(pkg_path, exist_ok=True)

    # Create the following files in the package directory:
    modules = [
        "__init__",
        f"{name}_model",
        f"{name}_route",
        f"{name}_schema",
        f"{name}_service"
    ]

    # Create the files in the package directory
    for module in modules:
        if module == f"{name}_route":
            __populate_crud_routes(name, module)
        else:
            module_path = os.path.join(pkg_path, module)
            with open(f"{module_path}.py", "w") as f:
                f.write(f"# This is the {module} module for the package")
        typer.echo(f"Created module: {module}")

    typer.echo(f"Package `{pkg_path}` created.")


@app.command()
def seeder(seeder_name: str):
    """
    WIP: Create a new seeder for a model.
    """

def __populate_crud_routes(pkg_name: str, module: str):
    """
    Populate the CRUD routes for the new app domain.
    """
    pkg_path = os.path.join(base_dir, pkg_name)
    module_path = os.path.join(pkg_path, module)
    with open(f"{module_path}.py", "w") as file:
        file.write(f"# This is the {module} module for the package")
        file.write(f"# This is the {module} module for the package\n")
        file.write(f"from fastapi import APIRouter, Depends, Body\n")
        file.write(f"from sqlmodel import Session\n")
        file.write(f"from src.utils.db import get_session\n")
        file.write(f"\n")
        file.write(f"v1_router = APIRouter(prefix=\"/{pkg_name}\", tags=[\"{pkg_name[0].upper() + pkg_name[1:]}\"])\n")
        file.write(f"\n")
        file.write(f"@v1_router.get(\"\")\n")
        file.write(f"def get_all(session: Session = Depends(get_session)):\n")
        file.write(f"    return None\n")
        file.write(f"\n")
        file.write(f"@v1_router.get(\"/{{id}}\")\n")
        file.write(f"def get_by_id(id: str, session: Session = Depends(get_session)):\n")
        file.write(f"    return None\n")
        file.write(f"\n")
        file.write(f"@v1_router.post(\"\")\n")
        file.write(f"def create(\n")
        file.write(f"    {pkg_name}: str = Body(..., embed=True),\n")
        file.write(f"    session: Session = Depends(get_session)\n")
        file.write(f"):\n")
        file.write(f"    return None\n")
        file.write(f"\n")
        file.write(f"@v1_router.put(\"/{{id}}\")\n")
        file.write(f"def update(\n")
        file.write(f"    id: str,\n")
        file.write(f"    {pkg_name}: str = Body(..., embed=True),\n")
        file.write(f"    session: Session = Depends(get_session)\n")
        file.write(f"):\n")
        file.write(f"    return None\n")
        file.write(f"\n")
        file.write(f"@v1_router.delete(\"/{{id}}\")\n")
        file.write(f"def delete(id: str, session: Session = Depends(get_session)):\n")
        file.write(f"    return True\n")
        file.write(f"\n")
    # Append the new route module to the main.py file
    __append_route_to_main(pkg_name, module)

def __append_route_to_main(pkg_name: str, module: str):
    """
    Append the new route module to the route_modules list in main.py.
    """
    main_path = os.path.join(base_dir, "main.py")
    with open(main_path, "r") as file:
        lines = file.readlines()

    with open(main_path, "w") as file:
        for line in lines:
            if line.strip() == "api_route_modules = [":
                file.write(line)
                file.write(f"    \"src.{pkg_name}.{module}\",\n")  # Append the new route
            else:
                file.write(line)

if __name__ == "__main__":
    app()