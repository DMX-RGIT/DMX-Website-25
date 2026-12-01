from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, field_validator, model_validator

from app.services.team_hierarchy import normalize_social_links, normalize_tier


# --- Event Schemas ---

class EventBase(BaseModel):
    title: str
    description: str
    category: str
    date: datetime
    end_date: datetime | None = None
    venue: str
    registration_url: str | None = None
    image_url: str | None = None
    poster_url: str | None = None
    is_flagship: bool = False
    is_upcoming: bool = True  # Kept for admin form; overridden in response
    sponsor_ids: list[UUID] | None = None  # IDs of sponsors linked to this event


class EventResponse(EventBase):
    id: UUID
    interest_count: int
    created_at: datetime
    updated_at: datetime | None = None
    sponsors: list["SponsorResponse"] = []  # Sponsors linked to this event

    model_config = ConfigDict(from_attributes=True)

    @model_validator(mode="after")
    def compute_upcoming(self) -> "EventResponse":
        """Override the stored is_upcoming with a date-based computation."""
        self.is_upcoming = self.date.replace(tzinfo=timezone.utc) >= datetime.now(timezone.utc) if self.date.tzinfo is None else self.date >= datetime.now(timezone.utc)
        return self


# --- Project Schemas ---

class ProjectBase(BaseModel):
    title: str
    description: str
    long_description: str | None = None
    domain: str
    tech_stack: list[str] = []
    github_url: str | None = None
    demo_url: str | None = None
    image_url: str | None = None
    contributors: list[dict] = []
    is_featured: bool = False
    level: str | None = None
    level_color: str | None = "#34D9A6"
    level_emoji: str | None = None
    show_sidebar: bool = True


class ProjectResponse(ProjectBase):
    id: UUID
    created_at: datetime
    updated_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


# --- Team Member Schemas ---

class TeamMemberBase(BaseModel):
    name: str
    role: str
    department: str | None = None
    tier: str
    year: str | None = None
    photo_url: str | None = None
    fun_fact: str | None = None
    social_links: dict = {}
    display_order: int | None = None
    is_alumni: bool = False
    batch_year: str | None = None

    @field_validator("name", "role")
    @classmethod
    def strip_required_text(cls, v: str) -> str:
        cleaned = (v or "").strip()
        if not cleaned:
            raise ValueError("Field cannot be blank")
        return cleaned

    @field_validator("department", "year", "photo_url", "fun_fact", "batch_year", mode="before")
    @classmethod
    def blank_to_none(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = str(v).strip()
        return cleaned or None

    @field_validator("photo_url")
    @classmethod
    def normalize_photo_url(cls, v: str | None) -> str | None:
        if v is None:
            return None
        if v.lower().startswith("http://res.cloudinary.com/"):
            return "https://" + v[len("http://"):]
        return v

    @field_validator("tier")
    @classmethod
    def validate_tier(cls, v: str) -> str:
        return normalize_tier(v)

    @field_validator("social_links")
    @classmethod
    def validate_social_links(cls, v: dict | None) -> dict[str, str]:
        return normalize_social_links(v)

    @model_validator(mode="after")
    def validate_faculty_and_alumni_rules(self) -> "TeamMemberBase":
        if self.tier == "faculty":
            if self.is_alumni:
                raise ValueError("Faculty Leadership members cannot be marked as alumni")
            self.year = None
            self.batch_year = None
        if not self.is_alumni:
            self.batch_year = None
        return self


class TeamMemberResponse(TeamMemberBase):
    id: UUID
    display_order: int = 0
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class TeamReorderRequest(BaseModel):
    ordered_ids: list[UUID]


class TeamBulkActionRequest(BaseModel):
    member_ids: list[UUID]
    action: Literal["graduate", "restore", "set_tier", "delete"]
    batch_year: str | None = None
    tier: str | None = None

    @field_validator("member_ids")
    @classmethod
    def non_empty_ids(cls, v: list[UUID]) -> list[UUID]:
        if not v:
            raise ValueError("Select at least one team member")
        return v

    @field_validator("batch_year", mode="before")
    @classmethod
    def clean_batch_year(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = str(v).strip()
        return cleaned or None

    @model_validator(mode="after")
    def validate_action_params(self) -> "TeamBulkActionRequest":
        if self.action == "graduate" and not self.batch_year:
            raise ValueError("Batch year is required when moving members to alumni")
        if self.action == "set_tier":
            if not self.tier:
                raise ValueError("Target tier is required")
            self.tier = normalize_tier(self.tier)
        return self


# --- Gallery Image Schemas ---

class GalleryImageBase(BaseModel):
    image_url: str
    caption: str | None = None
    category: str
    event_id: UUID | None = None
    date: datetime | None = None


class GalleryImageResponse(GalleryImageBase):
    id: UUID
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# --- Sponsor Schemas ---

class SponsorBase(BaseModel):
    name: str
    logo_url: str
    website_url: str | None = None
    tier: str
    display_order: int = 0
    is_active: bool = True


class SponsorResponse(SponsorBase):
    id: UUID

    model_config = ConfigDict(from_attributes=True)


# --- Join Request Schemas ---

class JoinRequestBase(BaseModel):
    first_name: str
    last_name: str
    email: EmailStr
    mobile_number: str
    role_interest: str
    github_url: str | None = None
    reason: str


class JoinRequestCreate(JoinRequestBase):
    pass


class JoinRequestResponse(JoinRequestBase):
    id: UUID
    status: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class JoinRequestUpdate(JoinRequestBase):
    status: str


# --- Site Content Schemas ---

class SiteContentBase(BaseModel):
    stats: dict = {"members": 0, "projects": 0, "events": 0, "papers": 0}
    about_text: str | None = None
    terminal_code: str | None = None
    testimonials: list[dict] = []
    team_photo_url: str | None = None
    show_timeline: bool = False


class SiteContentResponse(SiteContentBase):
    id: int
    updated_at: datetime | None = None

    model_config = ConfigDict(from_attributes=True)


# --- Game Score Schemas ---

class GameScoreBase(BaseModel):
    name: str
    score: int
    level: int


class GameScoreCreate(GameScoreBase):
    pass


class GameScoreResponse(GameScoreBase):
    id: UUID
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)
