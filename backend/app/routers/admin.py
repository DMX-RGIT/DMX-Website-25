"""Admin CRUD endpoints — all require JWT authentication."""

from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, delete, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import Event, Project, TeamMember, GalleryImage, Sponsor, JoinRequest, SiteContent
from app.schemas import (
    EventBase, EventResponse,
    ProjectBase, ProjectResponse,
    TeamMemberBase, TeamMemberResponse, TeamReorderRequest, TeamBulkActionRequest,
    GalleryImageBase, GalleryImageResponse,
    SponsorBase, SponsorResponse,
    JoinRequestResponse, JoinRequestUpdate,
    SiteContentBase, SiteContentResponse
)
from app.routers.auth import get_current_admin, require_events_or_super_admin
from sqlalchemy.orm import selectinload

router = APIRouter(prefix="/admin", tags=["admin"])


# ─── Events CRUD ───

@router.post("/events", response_model=EventResponse)
async def create_event(event: EventBase, db: AsyncSession = Depends(get_db), _: str = Depends(require_events_or_super_admin)):
    data = event.model_dump(exclude={"sponsor_ids"})
    db_event = Event(**data)
    db.add(db_event)
    await db.flush()  # get the ID before linking sponsors

    if event.sponsor_ids:
        sponsors = (await db.execute(select(Sponsor).where(Sponsor.id.in_(event.sponsor_ids)))).scalars().all()
        db_event.sponsors = list(sponsors)

    await db.commit()
    result = await db.execute(select(Event).options(selectinload(Event.sponsors)).where(Event.id == db_event.id))
    return result.scalar_one()


@router.put("/events/{event_id}", response_model=EventResponse)
async def update_event(event_id: UUID, event: EventBase, db: AsyncSession = Depends(get_db), _: str = Depends(require_events_or_super_admin)):
    result = await db.execute(select(Event).options(selectinload(Event.sponsors)).where(Event.id == event_id))
    db_event = result.scalar_one_or_none()
    if not db_event:
        raise HTTPException(status_code=404, detail="Event not found")

    data = event.model_dump(exclude={"sponsor_ids"})
    for key, value in data.items():
        setattr(db_event, key, value)

    # Update sponsors — replace the whole list
    if event.sponsor_ids is not None:
        sponsors = (await db.execute(select(Sponsor).where(Sponsor.id.in_(event.sponsor_ids)))).scalars().all()
        db_event.sponsors = list(sponsors)
    # If sponsor_ids is None (not sent), leave existing sponsors intact

    await db.commit()
    result = await db.execute(select(Event).options(selectinload(Event.sponsors)).where(Event.id == event_id))
    return result.scalar_one()


@router.delete("/events/{event_id}")
async def delete_event(event_id: UUID, db: AsyncSession = Depends(get_db), _: str = Depends(get_current_admin)):
    result = await db.execute(select(Event).where(Event.id == event_id))
    db_event = result.scalar_one_or_none()
    if not db_event:
        raise HTTPException(status_code=404, detail="Event not found")
    await db.delete(db_event)
    await db.commit()
    return {"detail": "Deleted"}


# ─── Projects CRUD ───

@router.post("/projects", response_model=ProjectResponse)
async def create_project(project: ProjectBase, db: AsyncSession = Depends(get_db), _: str = Depends(get_current_admin)):
    db_project = Project(**project.model_dump())
    db.add(db_project)
    await db.commit()
    await db.refresh(db_project)
    return db_project


@router.put("/projects/{project_id}", response_model=ProjectResponse)
async def update_project(project_id: UUID, project: ProjectBase, db: AsyncSession = Depends(get_db), _: str = Depends(get_current_admin)):
    result = await db.execute(select(Project).where(Project.id == project_id))
    db_project = result.scalar_one_or_none()
    if not db_project:
        raise HTTPException(status_code=404, detail="Project not found")
    for key, value in project.model_dump().items():
        setattr(db_project, key, value)
    await db.commit()
    await db.refresh(db_project)
    return db_project


@router.delete("/projects/{project_id}")
async def delete_project(project_id: UUID, db: AsyncSession = Depends(get_db), _: str = Depends(get_current_admin)):
    result = await db.execute(select(Project).where(Project.id == project_id))
    db_project = result.scalar_one_or_none()
    if not db_project:
        raise HTTPException(status_code=404, detail="Project not found")
    await db.delete(db_project)
    await db.commit()
    return {"detail": "Deleted"}


# ─── Team CRUD ───

@router.post("/team", response_model=TeamMemberResponse)
async def create_member(member: TeamMemberBase, db: AsyncSession = Depends(get_db), _: str = Depends(get_current_admin)):
    data = member.model_dump()
    if data.get("display_order") is None:
        max_order_result = await db.execute(
            select(func.max(TeamMember.display_order)).where(
                TeamMember.tier == member.tier,
                TeamMember.is_alumni == member.is_alumni,
            )
        )
        max_order = max_order_result.scalar_one_or_none()
        data["display_order"] = (max_order + 1) if max_order is not None else 0

    db_member = TeamMember(**data)
    db.add(db_member)
    await db.commit()
    await db.refresh(db_member)
    return db_member


@router.put("/team/reorder")
async def reorder_members(payload: TeamReorderRequest, db: AsyncSession = Depends(get_db), _: str = Depends(get_current_admin)):
    if not payload.ordered_ids:
        return {"updated": 0}

    result = await db.execute(select(TeamMember).where(TeamMember.id.in_(payload.ordered_ids)))
    member_map = {m.id: m for m in result.scalars().all()}

    updated = 0
    for index, member_id in enumerate(payload.ordered_ids):
        db_member = member_map.get(member_id)
        if db_member is not None:
            db_member.display_order = index
            updated += 1

    await db.commit()
    return {"updated": updated}


@router.post("/team/bulk")
async def bulk_team_action(payload: TeamBulkActionRequest, db: AsyncSession = Depends(get_db), _: str = Depends(get_current_admin)):
    result = await db.execute(select(TeamMember).where(TeamMember.id.in_(payload.member_ids)))
    members = list(result.scalars().all())
    if not members:
        raise HTTPException(status_code=404, detail="No matching team members found")

    if payload.action == "graduate":
        if any(m.tier == "faculty" for m in members):
            raise HTTPException(status_code=400, detail="Faculty Leadership members cannot be moved to Alumni")
        for m in members:
            m.is_alumni = True
            m.batch_year = payload.batch_year
    elif payload.action == "restore":
        for m in members:
            m.is_alumni = False
            m.batch_year = None
    elif payload.action == "set_tier":
        if payload.tier == "faculty" and any(m.is_alumni for m in members):
            raise HTTPException(status_code=400, detail="Alumni members cannot be placed in Faculty Leadership")
        for m in members:
            m.tier = payload.tier
            if payload.tier == "faculty":
                m.year = None
                m.batch_year = None
    elif payload.action == "delete":
        await db.execute(delete(TeamMember).where(TeamMember.id.in_(payload.member_ids)))

    await db.commit()
    return {"updated": len(members)}


@router.put("/team/{member_id}", response_model=TeamMemberResponse)
async def update_member(member_id: UUID, member: TeamMemberBase, db: AsyncSession = Depends(get_db), _: str = Depends(get_current_admin)):
    result = await db.execute(select(TeamMember).where(TeamMember.id == member_id))
    db_member = result.scalar_one_or_none()
    if not db_member:
        raise HTTPException(status_code=404, detail="Member not found")
    data = member.model_dump()
    if data.get("display_order") is None:
        data.pop("display_order", None)
    for key, value in data.items():
        setattr(db_member, key, value)
    await db.commit()
    await db.refresh(db_member)
    return db_member


@router.delete("/team/{member_id}")
async def delete_member(member_id: UUID, db: AsyncSession = Depends(get_db), _: str = Depends(get_current_admin)):
    result = await db.execute(select(TeamMember).where(TeamMember.id == member_id))
    db_member = result.scalar_one_or_none()
    if not db_member:
        raise HTTPException(status_code=404, detail="Member not found")
    await db.delete(db_member)
    await db.commit()
    return {"detail": "Deleted"}


# ─── Gallery CRUD ───

@router.post("/gallery", response_model=GalleryImageResponse)
async def create_gallery_image(image: GalleryImageBase, db: AsyncSession = Depends(get_db), _: str = Depends(require_events_or_super_admin)):
    db_image = GalleryImage(**image.model_dump())
    if db_image.date is None and db_image.event_id:
        result = await db.execute(select(Event).where(Event.id == db_image.event_id))
        event = result.scalar_one_or_none()
        if event and event.date:
            db_image.date = event.date
    db.add(db_image)
    await db.commit()
    await db.refresh(db_image)
    return db_image


@router.delete("/gallery/{image_id}")
async def delete_gallery_image(image_id: UUID, db: AsyncSession = Depends(get_db), _: str = Depends(require_events_or_super_admin)):
    result = await db.execute(select(GalleryImage).where(GalleryImage.id == image_id))
    db_image = result.scalar_one_or_none()
    if not db_image:
        raise HTTPException(status_code=404, detail="Image not found")
    await db.delete(db_image)
    await db.commit()
    return {"detail": "Deleted"}


# ─── Sponsors CRUD ───

@router.post("/sponsors", response_model=SponsorResponse)
async def create_sponsor(sponsor: SponsorBase, db: AsyncSession = Depends(get_db), _: str = Depends(get_current_admin)):
    db_sponsor = Sponsor(**sponsor.model_dump())
    db.add(db_sponsor)
    await db.commit()
    await db.refresh(db_sponsor)
    return db_sponsor


@router.put("/sponsors/{sponsor_id}", response_model=SponsorResponse)
async def update_sponsor(sponsor_id: UUID, sponsor: SponsorBase, db: AsyncSession = Depends(get_db), _: str = Depends(get_current_admin)):
    result = await db.execute(select(Sponsor).where(Sponsor.id == sponsor_id))
    db_sponsor = result.scalar_one_or_none()
    if not db_sponsor:
        raise HTTPException(status_code=404, detail="Sponsor not found")
    for key, value in sponsor.model_dump().items():
        setattr(db_sponsor, key, value)
    await db.commit()
    await db.refresh(db_sponsor)
    return db_sponsor


@router.delete("/sponsors/{sponsor_id}")
async def delete_sponsor(sponsor_id: UUID, db: AsyncSession = Depends(get_db), _: str = Depends(get_current_admin)):
    result = await db.execute(select(Sponsor).where(Sponsor.id == sponsor_id))
    db_sponsor = result.scalar_one_or_none()
    if not db_sponsor:
        raise HTTPException(status_code=404, detail="Sponsor not found")
    await db.delete(db_sponsor)
    await db.commit()
    return {"detail": "Deleted"}


# ─── Join Requests CRUD ───

@router.get("/join", response_model=list[JoinRequestResponse])
async def list_join_requests(db: AsyncSession = Depends(get_db), _: str = Depends(get_current_admin)):
    result = await db.execute(select(JoinRequest).order_by(JoinRequest.created_at.desc()))
    return list(result.scalars().all())


@router.put("/join/{request_id}", response_model=JoinRequestResponse)
async def update_join_request_status(request_id: UUID, update: JoinRequestUpdate, db: AsyncSession = Depends(get_db), _: str = Depends(get_current_admin)):
    result = await db.execute(select(JoinRequest).where(JoinRequest.id == request_id))
    db_request = result.scalar_one_or_none()
    if not db_request:
        raise HTTPException(status_code=404, detail="Join Request not found")
    for key, value in update.model_dump().items():
        setattr(db_request, key, value)
    await db.commit()
    await db.refresh(db_request)
    return db_request


@router.delete("/join/{request_id}")
async def delete_join_request(request_id: UUID, db: AsyncSession = Depends(get_db), _: str = Depends(get_current_admin)):
    result = await db.execute(select(JoinRequest).where(JoinRequest.id == request_id))
    db_request = result.scalar_one_or_none()
    if not db_request:
        raise HTTPException(status_code=404, detail="Join Request not found")
    await db.delete(db_request)
    await db.commit()
    return {"detail": "Deleted"}


# ─── Site Content CRUD ───

@router.put("/content", response_model=SiteContentResponse)
async def update_site_content(content: SiteContentBase, db: AsyncSession = Depends(get_db), _: str = Depends(require_events_or_super_admin)):
    result = await db.execute(select(SiteContent).where(SiteContent.id == 1))
    db_content = result.scalar_one_or_none()
    if not db_content:
        db_content = SiteContent(**content.model_dump(), id=1)
        db.add(db_content)
    else:
        for key, value in content.model_dump().items():
            setattr(db_content, key, value)

    await db.commit()
    await db.refresh(db_content)
    return db_content
