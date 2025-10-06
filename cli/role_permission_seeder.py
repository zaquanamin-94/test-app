import typer
from src.utils.db import get_session
from src.role.role_model import Role
from src.role.role_service import get_role_by_name
from src.permission.permission_model import Permission
from src.permission.permission_service import get_permission_by_name
import sqlalchemy as sa
import uuid
import fnmatch

app = typer.Typer()

# Master allowed list for each role
ROLE_ALLOWED = {
    "Admin": ["*"],
    "Ops Manager": ["*"],
    "QA Lead": ["*"],
    "Annotator": [
        "annotation.status.not_started.access",
        "annotation.status.in_progress.access",
        "annotation.status.annotation_complete.access",
        "system.menu.dashboard.access",
        "system.menu.dataset.access",
        "dataset.annotation.add",
        "dataset.view",

    ],
    "QA": [
        "annotation.status.unassigned.access",
        "annotation.status.not_started.access",
        "annotation.status.in_progress.access",
        "annotation.status.annotation_complete.access",
        "annotation.status.ready_for_qa.access"
        "annotation.status.rework.access",
        "annotation.status.qa_approved.access",
        "system.menu.dashboard.access",
        "system.menu.dataset.access",
        "dataset.annotation.add",
        "dataset.annotation.qa.review",
        "dataset.annotators.qaassignee.edit",
        "dataset.content.view.all",
        "dataset.details.annotatorsprogress.view",
        "dataset.details.packages.view",
        "dataset.view",
    ],
}

# Master not allowed list for each role (overrides allowed permissions)
ROLE_NOT_ALLOWED = {
    "Admin": [
        "system.menu.dataset.access",
    ],
    "Ops Manager": [
        "system.menu.dataset.access",
    ], 
    "QA Lead": [
        "system.menu.dataset.access",
    ],
    "Annotator": [],
    "QA": [],
}

@app.command()
def default():
    """
    Seed roles and permissions, and their associations.
    """
    session_gen = get_session()
    session = next(session_gen)
    try:
        # Define initial roles
        roles = [
            {"name": "Ops Manager"},
            {"name": "QA"},
            {"name": "QA Lead"},
            {"name": "Annotator"},
            {"name": "Admin"},
        ]
        # Define initial permissions
        permissions = [
            {"name": "system.menu.taxonomy.access", "description": "Access the Taxonomy Management menu."},
            {"name": "system.menu.dashboard.access", "description": "Access the Dashboard menu."},
            {"name": "system.menu.taxonomycombine.access", "description": "Access the Taxonomy Combination menu."},
            {"name": "system.menu.dataset.access", "description": "Access the Training Dataset menu."},
            {"name": "system.menu.packages.access", "description": "Access the Packages menu."},
            {"name": "system.menu.project.access", "description": "Access to Projects menu."},
            {"name": "system.menu.audittrail.access", "description": "Access the Audit Trail menu."},
            {"name": "system.menu.usermanagement.access", "description": "Access the User Management menu."},
            {"name": "system.menu.annotationtemplate.access", "description": "Access the Annotation Templates menu."},
            {"name": "system.menu.settings.access", "description": "Access the Settings menu."},
            {"name": "system.menu.rolepermission.access", "description": "Manage roles and its permissions"},

            {"name": "dataset.name.edit", "description": "Edit the name of a dataset."},
            {"name": "dataset.delete", "description": "Delete dataset."},
            {"name": "dataset.new.upload", "description": "Upload a dataset manually."},
            {"name": "dataset.content.view.all", "description": "Allow viewing all dataset content. Filtered for non-super users."},
            {"name": "dataset.annotation.template.edit", "description": "Edit the annotation template for a dataset."},
            {"name": "dataset.annotators.assign", "description": "Assign annotators to a dataset."},
            {"name": "dataset.annotators.bulkassign", "description": "Bulk Update Assignee for the selected questions from a dataset."},
            {"name": "dataset.annotators.qaassignee.edit", "description": "Update assigned annotator."},
            {"name": "dataset.annotation.start", "description": "Start the annotation process."},
            {"name": "dataset.annotation.stop", "description": "Stop the annotation process."},
            {"name": "dataset.annotation.qa.review", "description": "Review dataset annotations for QA purposes."},
            {"name": "dataset.download.access", "description": "Download dataset files."},
            {"name": "dataset.annotation.add", "description": "Add new annotations to a dataset."},
            {"name": "dataset.details.annotatorsprogress.view", "description": "Allow view for the Annotators Progress tab"},
            {"name": "dataset.details.packages.view", "description": "Allow view the Packages tab"},
            {"name": "dataset.view", "description": "Allow user to view the Dataset"},

            {"name": "package.file.delete", "description": "Delete the packaged file."},

            {"name": "annotation.status.unassigned.access", "description": "Set or view dataset status as Unassigned."},
            {"name": "annotation.status.not_started.access", "description": "Set or view dataset status as Not Started."},
            {"name": "annotation.status.in_progress.access", "description": "Set or view dataset status as In Progress."},
            {"name": "annotation.status.annotation_complete.access", "description": "Set or view dataset status as Annotation Complete."},
            {"name": "annotation.status.ready_for_qa.access", "description": "Set or view dataset status as Ready for QA."},
            {"name": "annotation.status.rework.access", "description": "Set or view dataset status as Rework."},
            {"name": "annotation.status.qa_approved.access", "description": "Set or view dataset status as QA Approved."},

            {"name": "project.create", "description": "Allow project creation and assigning datasets to project."},
        ]

        # Insert roles
        role_objs = []
        for r in roles:
            role_obj = get_role_by_name(r["name"], session)
            if not role_obj:
                role_obj = Role(**r)
                session.add(role_obj)
                session.commit()
                session.refresh(role_obj)
                typer.echo(f"Role created: {role_obj.name}")
            else:
                typer.echo(f"Role exists: {role_obj.name}")
            role_objs.append(role_obj)

        # Insert permissions
        permission_objs = []
        for p in permissions:
            perm_obj = get_permission_by_name(p["name"], session)
            if not perm_obj:
                perm_obj = Permission(**p)
                session.add(perm_obj)
                session.commit()
                session.refresh(perm_obj)
                typer.echo(f"Permission created: {perm_obj.name}")
            else:
                typer.echo(f"Permission exists: {perm_obj.name}")
            permission_objs.append(perm_obj)

        # Associate permissions to roles based on allowed list
        from sqlalchemy import insert
        role_permission_table = sa.table(
            'role_permission',
            sa.column('id', sa.Uuid),
            sa.column('role_id', sa.Uuid),
            sa.column('permission_id', sa.Uuid),
        )
        for role in role_objs:
            allowed_patterns = ROLE_ALLOWED.get(role.name, [])
            not_allowed_patterns = ROLE_NOT_ALLOWED.get(role.name, [])
            for perm in permission_objs:
                assign = False
                # Check if permission is explicitly not allowed
                is_not_allowed = False
                for pattern in not_allowed_patterns:
                    if fnmatch.fnmatch(perm.name, pattern):
                        is_not_allowed = True
                        break
                
                # If not explicitly denied, check if it's allowed
                if not is_not_allowed:
                    if allowed_patterns == ["*"]:
                        assign = True
                    elif allowed_patterns:
                        for pattern in allowed_patterns:
                            if fnmatch.fnmatch(perm.name, pattern):
                                assign = True
                                break
                # If allowed_patterns is empty or permission is not allowed, assign remains False
                if assign:
                    exists = session.exec(
                        sa.select(sa.text('1')).select_from(role_permission_table)
                        .where(role_permission_table.c.role_id == role.id)
                        .where(role_permission_table.c.permission_id == perm.id)
                    ).first()
                    if not exists:
                        session.execute(
                            insert(role_permission_table).values(
                                id=uuid.uuid4(),
                                role_id=role.id,
                                permission_id=perm.id
                            )
                        )
                        typer.echo(f"Associated permission {perm.name} to role {role.name}")
        session.commit()
        typer.echo("Roles and permissions seeded.")
    finally:
        session.close()
        try:
            next(session_gen)
        except StopIteration:
            pass

@app.command()
def truncate():
    """
    Truncate roles and permissions.
    """
    session_gen = get_session()
    session = next(session_gen)
    try:
        # For MySQL, we need to handle foreign key constraints differently
        # First delete from child tables, then parent tables
        session.exec(sa.text('DELETE FROM user_role'))
        session.exec(sa.text('DELETE FROM role_permission'))
        session.exec(sa.text('DELETE FROM role'))
        session.exec(sa.text('DELETE FROM permission'))
        session.commit()
        typer.echo("Roles and permissions truncated.")
    finally:
        session.close()
        try:
            next(session_gen)
        except StopIteration:
            pass

if __name__ == "__main__":
    app() 