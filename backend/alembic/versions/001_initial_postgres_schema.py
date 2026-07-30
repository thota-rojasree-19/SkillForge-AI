"""Initial PostgreSQL schema revision

Revision ID: 001_initial_postgres_schema
Revises: 
Create Date: 2026-07-30 00:00:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision: str = '001_initial_postgres_schema'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. Users
    op.create_table(
        'users',
        sa.Column('id', sa.String(), nullable=False, primary_key=True),
        sa.Column('email', sa.String(), nullable=False),
        sa.Column('password_hash', sa.String(), nullable=False),
        sa.Column('full_name', sa.String(), nullable=True),
        sa.Column('role', sa.String(), nullable=False, server_default='developer'),
        sa.Column('is_active', sa.Boolean(), server_default='true'),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True)
    )
    op.create_index(op.f('ix_users_email'), 'users', ['email'], unique=True)

    # 2. Skills
    op.create_table(
        'skills',
        sa.Column('id', sa.String(), nullable=False, primary_key=True),
        sa.Column('name', sa.String(), nullable=False),
        sa.Column('description', sa.Text(), nullable=True),
        sa.Column('category', sa.String(), server_default='General'),
        sa.Column('status', sa.String(), server_default='Draft'),
        sa.Column('created_by', sa.String(), sa.ForeignKey('users.id'), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('updated_at', sa.DateTime(), nullable=True)
    )
    op.create_index(op.f('ix_skills_name'), 'skills', ['name'], unique=True)

    # 3. Skill Versions
    op.create_table(
        'skill_versions',
        sa.Column('id', sa.String(), nullable=False, primary_key=True),
        sa.Column('skill_id', sa.String(), sa.ForeignKey('skills.id'), nullable=False),
        sa.Column('version', sa.String(), nullable=False),
        sa.Column('code', sa.Text(), nullable=False),
        sa.Column('input_schema', sa.Text(), nullable=False),
        sa.Column('output_schema', sa.Text(), nullable=False),
        sa.Column('instructions', sa.Text(), nullable=True, server_default=''),
        sa.Column('examples', sa.Text(), nullable=True, server_default='[]'),
        sa.Column('allowed_tools', sa.Text(), nullable=True, server_default='["Calculator"]'),
        sa.Column('max_execution_steps', sa.Integer(), nullable=True, server_default='5'),
        sa.Column('created_by', sa.String(), sa.ForeignKey('users.id'), nullable=True),
        sa.Column('created_at', sa.DateTime(), nullable=True)
    )

    # 4. Published Skills
    op.create_table(
        'published_skills',
        sa.Column('skill_id', sa.String(), sa.ForeignKey('skills.id'), primary_key=True),
        sa.Column('published_version_id', sa.String(), sa.ForeignKey('skill_versions.id'), nullable=False),
        sa.Column('published_at', sa.DateTime(), nullable=True),
        sa.Column('published_by', sa.String(), sa.ForeignKey('users.id'), nullable=True)
    )

    # 5. Draft Skills
    op.create_table(
        'draft_skills',
        sa.Column('skill_id', sa.String(), sa.ForeignKey('skills.id'), primary_key=True),
        sa.Column('draft_version_id', sa.String(), sa.ForeignKey('skill_versions.id'), nullable=False),
        sa.Column('updated_at', sa.DateTime(), nullable=True)
    )

    # 6. Approvals
    op.create_table(
        'approvals',
        sa.Column('id', sa.String(), nullable=False, primary_key=True),
        sa.Column('skill_version_id', sa.String(), sa.ForeignKey('skill_versions.id'), nullable=False),
        sa.Column('reviewer_id', sa.String(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('status', sa.String(), nullable=False),
        sa.Column('comments', sa.Text(), nullable=True),
        sa.Column('reviewed_at', sa.DateTime(), nullable=True)
    )

    # 7. Execution History
    op.create_table(
        'execution_history',
        sa.Column('id', sa.String(), nullable=False, primary_key=True),
        sa.Column('skill_version_id', sa.String(), sa.ForeignKey('skill_versions.id'), nullable=False),
        sa.Column('initiated_by', sa.String(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('status', sa.String(), nullable=False),
        sa.Column('execution_time_ms', sa.Float(), server_default='0.0'),
        sa.Column('cost', sa.Numeric(10, 6), server_default='0.0'),
        sa.Column('inputs', sa.Text(), nullable=True),
        sa.Column('outputs', sa.Text(), nullable=True),
        sa.Column('timestamp', sa.DateTime(), nullable=True)
    )

    # 8. Execution Steps
    op.create_table(
        'execution_steps',
        sa.Column('id', sa.String(), nullable=False, primary_key=True),
        sa.Column('execution_id', sa.String(), sa.ForeignKey('execution_history.id'), nullable=False),
        sa.Column('step_name', sa.String(), nullable=False),
        sa.Column('status', sa.String(), nullable=False),
        sa.Column('duration_ms', sa.Float(), nullable=True),
        sa.Column('order_index', sa.Integer(), nullable=False),
        sa.Column('timestamp', sa.DateTime(), nullable=True)
    )

    # 9. Tool Calls
    op.create_table(
        'tool_calls',
        sa.Column('id', sa.String(), nullable=False, primary_key=True),
        sa.Column('execution_id', sa.String(), sa.ForeignKey('execution_history.id'), nullable=False),
        sa.Column('tool_name', sa.String(), nullable=False),
        sa.Column('inputs', sa.Text(), nullable=True),
        sa.Column('outputs', sa.Text(), nullable=True),
        sa.Column('status', sa.String(), nullable=False),
        sa.Column('duration_ms', sa.Float(), nullable=True)
    )

    # 10. Logs
    op.create_table(
        'logs',
        sa.Column('id', sa.String(), nullable=False, primary_key=True),
        sa.Column('execution_id', sa.String(), sa.ForeignKey('execution_history.id'), nullable=False),
        sa.Column('log_level', sa.String(), server_default='INFO'),
        sa.Column('message', sa.Text(), nullable=False),
        sa.Column('traceback', sa.Text(), nullable=True),
        sa.Column('timestamp', sa.DateTime(), nullable=True)
    )

    # 11. Runtime Approvals
    op.create_table(
        'runtime_approvals',
        sa.Column('id', sa.String(), nullable=False, primary_key=True),
        sa.Column('execution_id', sa.String(), nullable=True),
        sa.Column('action_type', sa.String(), nullable=False),
        sa.Column('arguments', sa.Text(), nullable=False),
        sa.Column('status', sa.String(), nullable=False, server_default='pending'),
        sa.Column('created_at', sa.DateTime(), nullable=True),
        sa.Column('reviewed_at', sa.DateTime(), nullable=True),
        sa.Column('reviewed_by', sa.String(), nullable=True)
    )


def downgrade() -> None:
    op.drop_table('runtime_approvals')
    op.drop_table('logs')
    op.drop_table('tool_calls')
    op.drop_table('execution_steps')
    op.drop_table('execution_history')
    op.drop_table('approvals')
    op.drop_table('draft_skills')
    op.drop_table('published_skills')
    op.drop_table('skill_versions')
    op.drop_index(op.f('ix_skills_name'), table_name='skills')
    op.drop_table('skills')
    op.drop_index(op.f('ix_users_email'), table_name='users')
    op.drop_table('users')
