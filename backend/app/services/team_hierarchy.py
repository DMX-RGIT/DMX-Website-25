"""Canonical hierarchy ordering and social URL normalization for team members."""

import re
from urllib.parse import urlparse

VALID_TIERS: tuple[str, ...] = ("faculty", "core", "secretary", "head", "member")

TIER_ORDER: dict[str, int] = {
    "faculty": 0,
    "core": 1,
    "secretary": 2,
    "head": 3,
    "member": 4,
    # Fallback for any pre-migration DB rows prior to running migrate.py
    "lead": 3,
}


def normalize_tier(tier: str) -> str:
    """Validate and normalize a team tier identifier."""
    cleaned = (tier or "").strip().lower()
    if cleaned not in VALID_TIERS:
        allowed = ", ".join(VALID_TIERS)
        raise ValueError(f"Invalid tier '{tier}'. Must be one of: {allowed}")
    return cleaned


def canonical_role_priority(tier: str, role: str) -> int:
    """Return canonical precedence rank inside a tier (lower comes first).

    Faculty Leadership: HOD (0) -> DMX Convenor (1) -> others (2).
    Core Team: President (0) -> Vice President (1) -> General Secretary (2) -> Treasurer (3) -> others (4).
    Other tiers sort solely by display_order (returning 0 here).
    """
    role_norm = re.sub(r"[^a-z0-9]+", " ", (role or "").lower()).strip()

    if tier == "faculty":
        if (
            role_norm == "hod"
            or role_norm.startswith("hod ")
            or "head of department" in role_norm
            or "head of dept" in role_norm
        ):
            return 0
        if "convenor" in role_norm or "convener" in role_norm:
            return 1
        return 2

    if tier == "core":
        # Check Vice President before President so "vice president" never matches "president".
        if re.search(r"\bvice\s+p(?:res\w*|resident)\b", role_norm) or re.search(r"\bvp\b", role_norm):
            return 1
        if re.search(r"\bpres(?:ident|dent|idnet)\b", role_norm):
            return 0
        if role_norm == "gs" or re.search(
            r"\bgen(?:eral|ral)?\s+(?:sec\w*|scret\w*|s[a-z]*t[a-z]*ry)\b",
            role_norm,
        ):
            return 2
        if re.search(r"\btre[as]+ur(?:er)?\b", role_norm):
            return 3
        return 4

    return 0


def member_sort_key(member: object) -> tuple[int, int, int, float, str]:
    """Build deterministic sort tuple: (tier, canonical role priority, display_order, created_at, id)."""
    raw_tier = getattr(member, "tier", "")
    tier_val = raw_tier.value if hasattr(raw_tier, "value") else str(raw_tier).lower()
    tier_rank = TIER_ORDER.get(tier_val, 99)
    role_rank = canonical_role_priority(tier_val, getattr(member, "role", ""))
    display_order = getattr(member, "display_order", 0)
    if display_order is None:
        display_order = 0
    created_at = getattr(member, "created_at", None)
    created_ts = created_at.timestamp() if created_at is not None else 0.0
    return (tier_rank, role_rank, display_order, created_ts, str(getattr(member, "id", "")))


def normalize_social_links(social_links: dict | None) -> dict[str, str]:
    """Normalize and validate social link URLs, enforcing LinkedIn host rules."""
    if not social_links:
        return {}

    cleaned: dict[str, str] = {}
    for raw_key, raw_val in social_links.items():
        key = str(raw_key).strip().lower()
        val = str(raw_val).strip() if raw_val is not None else ""
        if not key or not val:
            continue

        if val.startswith("//"):
            val = f"https:{val}"
        elif not re.match(r"^https?://", val, re.IGNORECASE):
            val = f"https://{val}"

        parsed = urlparse(val)
        host = (parsed.hostname or "").lower()
        if parsed.scheme not in ("http", "https") or not host or ("." not in host and host != "localhost"):
            raise ValueError(f"Invalid URL for '{key}': {raw_val}")

        if key == "linkedin":
            if not (host == "linkedin.com" or host.endswith(".linkedin.com")) or not parsed.path.strip("/"):
                raise ValueError("LinkedIn URL must be a valid linkedin.com profile URL (e.g. https://linkedin.com/in/username)")
            if parsed.scheme == "http":
                val = "https://" + val[len("http://"):]

        cleaned[key] = val

    return cleaned
