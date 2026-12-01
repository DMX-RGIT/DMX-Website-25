"""
DMX Database Migration Script
Adds / updates:
  - is_active column on sponsors table
  - event_sponsors association table
  - date column on gallery_images table
  - department column on team_members table
  - team_members.tier migrated from PostgreSQL enum to VARCHAR(50)
  - legacy team_members tier='lead' migrated to tier='head'

Run: python migrate.py
"""
import asyncio
import os
from dotenv import load_dotenv

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "")


async def run_migration():
    import asyncpg

    ssl = "neon" in DATABASE_URL

    conn = await asyncpg.connect(
        DATABASE_URL.replace("postgresql+asyncpg://", "postgresql://"),
        ssl=ssl
    )

    print("Connected to database.")

    await conn.execute("""
        ALTER TABLE sponsors
        ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
    """)
    print("DONE: Added is_active column to sponsors table")

    await conn.execute("""
        CREATE TABLE IF NOT EXISTS event_sponsors (
            event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
            sponsor_id UUID NOT NULL REFERENCES sponsors(id) ON DELETE CASCADE,
            PRIMARY KEY (event_id, sponsor_id)
        );
    """)
    print("DONE: Created event_sponsors association table")

    await conn.execute("""
        ALTER TABLE gallery_images
        ADD COLUMN IF NOT EXISTS date TIMESTAMP WITH TIME ZONE DEFAULT NULL;
    """)
    print("DONE: Added date column to gallery_images table")

    await conn.execute("""
        UPDATE gallery_images
        SET date = events.date
        FROM events
        WHERE gallery_images.event_id = events.id AND gallery_images.date IS NULL;
    """)
    print("DONE: Backfilled existing gallery image dates from linked events")

    await conn.execute("""
        ALTER TABLE team_members
        ADD COLUMN IF NOT EXISTS department VARCHAR(255) DEFAULT NULL;
    """)
    print("DONE: Ensured department column exists on team_members table")

    await conn.execute("""
        ALTER TABLE team_members
        ALTER COLUMN tier TYPE VARCHAR(50) USING tier::text;
    """)
    print("DONE: Converted team_members.tier column to VARCHAR(50)")

    await conn.execute("""
        DROP TYPE IF EXISTS teamtier;
    """)
    print("DONE: Dropped legacy teamtier enum type if present")

    migrated_leads = await conn.execute("""
        UPDATE team_members
        SET tier = 'head'
        WHERE tier = 'lead';
    """)
    print(f"DONE: Migrated legacy lead team members to head ({migrated_leads})")

    await conn.close()
    print("Migration complete!")


asyncio.run(run_migration())
