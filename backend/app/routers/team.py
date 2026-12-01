from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import TeamMember
from app.schemas import TeamMemberResponse
from app.services.team_hierarchy import member_sort_key

router = APIRouter(prefix="/team", tags=["team"])


@router.get("", response_model=list[TeamMemberResponse])
async def list_team(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(TeamMember))
    members = result.scalars().all()
    return sorted(members, key=member_sort_key)
