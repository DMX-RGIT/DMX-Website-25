"""Idempotent database migration helpers for the team_members table."""

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncConnection


async def ensure_team_schema(conn: AsyncConnection) -> None:
    """Ensure team_members supports the 5-tier schema cleanly on existing Neon/Postgres DBs."""
    await conn.execute(
        text("ALTER TABLE team_members ADD COLUMN IF NOT EXISTS department VARCHAR(255) DEFAULT NULL")
    )

    col_type_result = await conn.execute(
        text(
            """
            SELECT data_type
            FROM information_schema.columns
            WHERE table_schema = current_schema()
              AND table_name = 'team_members'
              AND column_name = 'tier'
            """
        )
    )
    data_type = col_type_result.scalar_one_or_none()

    if data_type == "USER-DEFINED":
        await conn.execute(
            text("ALTER TABLE team_members ALTER COLUMN tier TYPE VARCHAR(50) USING tier::text")
        )
        await conn.execute(text("DROP TYPE IF EXISTS teamtier"))

    await conn.execute(text("UPDATE team_members SET tier = 'head' WHERE tier = 'lead'"))
