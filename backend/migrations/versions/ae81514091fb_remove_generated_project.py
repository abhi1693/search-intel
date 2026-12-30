"""Remove the locally generated project and retire its flag."""

import sqlalchemy as sa
from alembic import op

revision = "ae81514091fb"
down_revision = "c77bb8d01262"


def upgrade() -> None:
    # Remove only generated observations. A real project can use the same domain.
    op.execute("""
        DELETE FROM daily_search AS d USING projects AS p
        WHERE p.id = d.project_id AND p.demo AND d.source = 'demo'
    """)
    op.execute("""
        DELETE FROM projects AS p
        WHERE p.demo AND NOT EXISTS (
            SELECT 1 FROM daily_search WHERE project_id = p.id
        )
    """)
    op.drop_constraint("projects_domain_demo_key", "projects", type_="unique")
    op.drop_column("projects", "demo")
    op.create_unique_constraint("projects_domain_key", "projects", ["domain"])


def downgrade() -> None:
    """Restore the old schema without recreating generated observations."""
    op.drop_constraint("projects_domain_key", "projects", type_="unique")
    op.add_column(
        "projects",
        sa.Column("demo", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.create_unique_constraint(
        "projects_domain_demo_key", "projects", ["domain", "demo"]
    )
