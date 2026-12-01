import type { TeamMember, TeamTier } from "@/types";

export interface TierMeta {
  value: TeamTier;
  label: string;
  shortLabel: string;
  description: string;
}

export const TIER_ORDER_LIST: TeamTier[] = ["faculty", "core", "secretary", "head", "member"];
export const STUDENT_TIERS: TeamTier[] = ["core", "secretary", "head", "member"];

export const TIER_META: Record<TeamTier, TierMeta> = {
  faculty: {
    value: "faculty",
    label: "Faculty Leadership",
    shortLabel: "Faculty",
    description: "Head of Department & DMX Convenor guiding the committee.",
  },
  core: {
    value: "core",
    label: "Core Team",
    shortLabel: "Core Team",
    description: "Executive student leadership steering DMX.",
  },
  secretary: {
    value: "secretary",
    label: "Secretaries",
    shortLabel: "Secretaries",
    description: "Student leaders overseeing committee portfolios.",
  },
  head: {
    value: "head",
    label: "Heads",
    shortLabel: "Heads",
    description: "Domain heads driving execution across verticals.",
  },
  member: {
    value: "member",
    label: "Members",
    shortLabel: "Members",
    description: "Student contributors across DMX initiatives.",
  },
};

export const TIER_RANK: Record<string, number> = {
  faculty: 0,
  core: 1,
  secretary: 2,
  head: 3,
  member: 4,
  lead: 3, // Legacy fallback
};

export const DMX_PORTFOLIOS: string[] = [
  "Project",
  "Web Development",
  "Technical",
  "Marketing",
  "Publicity",
  "Event Management",
  "Digital Creative",
  "Social Media",
  "Content & Editorial",
  "Photography",
];

export const ROLE_OPTIONS_BY_TIER: Record<TeamTier, string[]> = {
  faculty: ["HOD (Computer Engineering)", "DMX Convenor"],
  core: ["President", "Vice President", "General Secretary", "Treasurer"],
  secretary: DMX_PORTFOLIOS.map((p) => `${p} Secretary`),
  head: [...DMX_PORTFOLIOS.map((p) => `${p} Head`), "SE Manager"],
  member: ["Member", "Research Member", "Developer"],
};

export const ACADEMIC_YEAR_OPTIONS = [
  { label: "FE (First Year)", value: "FE" },
  { label: "SE (Second Year)", value: "SE" },
  { label: "TE (Third Year)", value: "TE" },
  { label: "BE (Final Year)", value: "BE" },
];

export const DEPARTMENT_OPTIONS = ["COMPS", "IT", "AIDS", "EXTC", "MECH"];

export function getBatchYears(): string[] {
  const currentYear = new Date().getFullYear();
  const years: string[] = [];
  for (let y = currentYear; y >= 2022; y--) {
    years.push(String(y));
  }
  return years;
}

/** Normalize tier identifiers, mapping legacy 'lead' to 'head' on read. */
export function normalizeTierValue(tier: string): TeamTier {
  const lower = (tier || "").trim().toLowerCase();
  if (lower === "lead") return "head";
  if (lower in TIER_META) return lower as TeamTier;
  return "member";
}

/** Canonical role priority matching backend sorting rules (lower ranks first). */
export function getCanonicalRolePriority(tier: string, role: string): number {
  const normalizedTier = normalizeTierValue(tier);
  const roleNorm = (role || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

  if (normalizedTier === "faculty") {
    if (
      roleNorm === "hod" ||
      roleNorm.startsWith("hod ") ||
      roleNorm.includes("head of department") ||
      roleNorm.includes("head of dept")
    ) {
      return 0;
    }
    if (roleNorm.includes("convenor") || roleNorm.includes("convener")) {
      return 1;
    }
    return 2;
  }

  if (normalizedTier === "core") {
    if (/\bvice\s+p(?:res\w*|resident)\b/.test(roleNorm) || /\bvp\b/.test(roleNorm)) return 1;
    if (/\bpres(?:ident|dent|idnet)\b/.test(roleNorm)) return 0;
    if (
      roleNorm === "gs" ||
      /\bgen(?:eral|ral)?\s+(?:sec\w*|scret\w*|s[a-z]*t[a-z]*ry)\b/.test(roleNorm)
    ) {
      return 2;
    }
    if (/\btre[as]+ur(?:er)?\b/.test(roleNorm)) return 3;
    return 4;
  }

  return 0;
}

export function isPresidentMember(member: TeamMember): boolean {
  return normalizeTierValue(member.tier) === "core" && getCanonicalRolePriority("core", member.role) === 0;
}

export function hasLockedRolePriority(member: TeamMember): boolean {
  const tier = normalizeTierValue(member.tier);
  if (tier === "faculty") return getCanonicalRolePriority("faculty", member.role) < 2;
  if (tier === "core") return getCanonicalRolePriority("core", member.role) < 4;
  return false;
}

export function sortTeamMembers(members: TeamMember[]): TeamMember[] {
  return [...members].sort((a, b) => {
    const tierDiff = (TIER_RANK[a.tier] ?? 99) - (TIER_RANK[b.tier] ?? 99);
    if (tierDiff !== 0) return tierDiff;

    const roleDiff = getCanonicalRolePriority(a.tier, a.role) - getCanonicalRolePriority(b.tier, b.role);
    if (roleDiff !== 0) return roleDiff;

    const orderDiff = (a.display_order ?? 0) - (b.display_order ?? 0);
    if (orderDiff !== 0) return orderDiff;

    const aTime = a.created_at ? new Date(a.created_at).getTime() : 0;
    const bTime = b.created_at ? new Date(b.created_at).getTime() : 0;
    return aTime - bTime;
  });
}

export function getLinkedInUrl(member: TeamMember): string | null {
  const raw = member.social_links?.linkedin;
  if (!raw || !raw.trim()) return null;
  return normalizeSocialUrl(raw);
}

export function normalizeSocialUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  if (!/^https?:\/\//i.test(trimmed)) return `https://${trimmed}`;
  return trimmed;
}

/** Add sharp retina sizing + auto format to raw Cloudinary upload URLs without altering already-transformed URLs. */
export function getOptimizedTeamPhotoUrl(url: string | null | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  const httpsUrl = trimmed.startsWith("http://res.cloudinary.com/")
    ? `https://${trimmed.slice("http://".length)}`
    : trimmed;

  const uploadMarker = "/image/upload/";
  if (httpsUrl.includes("res.cloudinary.com") && httpsUrl.includes(uploadMarker)) {
    const [prefix, rest] = httpsUrl.split(uploadMarker, 2);
    if (rest && /^v\d+\//.test(rest)) {
      return `${prefix}${uploadMarker}w_1200,c_limit,q_auto:best,f_auto/${rest}`;
    }
  }
  return httpsUrl;
}

export function validateLinkedInInput(raw: string): { valid: boolean; normalized: string; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, normalized: "" };

  const normalized = normalizeSocialUrl(trimmed).replace(/^http:\/\//i, "https://");
  try {
    const url = new URL(normalized);
    const host = url.hostname.toLowerCase();
    const isLinkedInHost = host === "linkedin.com" || host.endsWith(".linkedin.com");
    if (!isLinkedInHost || url.pathname.replace(/\//g, "") === "") {
      return {
        valid: false,
        normalized,
        error: "Enter a valid linkedin.com profile URL (e.g. https://linkedin.com/in/username)",
      };
    }
    return { valid: true, normalized };
  } catch {
    return {
      valid: false,
      normalized,
      error: "Enter a valid linkedin.com profile URL (e.g. https://linkedin.com/in/username)",
    };
  }
}
