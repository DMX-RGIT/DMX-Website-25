"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Maximize2, RefreshCw } from "lucide-react";
import type { GalleryImage, TeamMember, TeamTier } from "@/types";
import { api } from "@/lib/api";
import { FlipCard } from "@/components/team/FlipCard";
import { SectionDivider } from "@/components/shared/SectionDivider";
import { FilterPills } from "@/components/shared/FilterPills";
import { Lightbox } from "@/components/gallery/Lightbox";
import { CustomSelect } from "@/components/shared/CustomSelect";
import {
  TIER_META,
  TIER_ORDER_LIST,
  STUDENT_TIERS,
  getOptimizedTeamPhotoUrl,
  isPresidentMember,
  normalizeTierValue,
  sortTeamMembers,
} from "@/lib/team";
import { cn } from "@/lib/utils";

type TeamFilter = "all" | TeamTier;
type TeamTab = "current" | "alumni";

const STANDARD_CARD_ITEM_CLASS =
  "w-full max-w-[320px] sm:max-w-none sm:w-[calc(50%-0.75rem)] md:w-[calc((100%-3rem)/3)] lg:w-[calc((100%-4.5rem)/4)]";
const SPOTLIGHT_CARD_ITEM_CLASS = "w-full max-w-[320px] sm:w-[340px]";

function cardItemClass(kind: "standard" | "spotlight" | "faculty", count: number): string {
  if (kind === "spotlight") return SPOTLIGHT_CARD_ITEM_CLASS;
  if (kind === "faculty" && count <= 3) return SPOTLIGHT_CARD_ITEM_CLASS;
  return STANDARD_CARD_ITEM_CLASS;
}

export default function TeamPage() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [filter, setFilter] = useState<TeamFilter>("all");
  const [tab, setTab] = useState<TeamTab>("current");
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [teamPhotoUrl, setTeamPhotoUrl] = useState<string>("");
  const [selectedYear, setSelectedYear] = useState<string>("");

  const fetchTeamAndContent = useCallback(async () => {
    setLoading(true);
    setFetchError(false);
    try {
      const [teamData, contentData] = await Promise.all([
        api.team.list(),
        api.stats.get().catch(() => ({})),
      ]);
      const normalized = teamData.map((m) => ({
        ...m,
        tier: normalizeTierValue(m.tier),
      }));
      setMembers(sortTeamMembers(normalized));
      if (contentData?.team_photo_url) {
        setTeamPhotoUrl(contentData.team_photo_url);
      }
    } catch (error) {
      console.error("Failed to fetch team data", error);
      setFetchError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTeamAndContent();
  }, [fetchTeamAndContent]);

  const currentMembers = useMemo(
    () => members.filter((m) => !m.is_alumni),
    [members]
  );

  // Faculty Leadership only appears on the Current Year view (excluded from Alumni cohorts).
  const alumniMembers = useMemo(
    () => members.filter((m) => m.is_alumni && normalizeTierValue(m.tier) !== "faculty"),
    [members]
  );

  const batchYears = useMemo(
    () =>
      [...new Set(alumniMembers.map((m) => m.batch_year).filter(Boolean))]
        .sort()
        .reverse() as string[],
    [alumniMembers]
  );

  const activeYear = selectedYear || (batchYears.length > 0 ? batchYears[0] : "");
  const hasAlumni = alumniMembers.length > 0;

  const activeMembers = useMemo(() => {
    if (tab === "current") return currentMembers;
    return alumniMembers.filter((m) => m.batch_year === activeYear);
  }, [tab, currentMembers, alumniMembers, activeYear]);

  const visibleTiers = useMemo(() => {
    const candidateTiers = tab === "current" ? TIER_ORDER_LIST : STUDENT_TIERS;
    return candidateTiers.filter((tier) =>
      activeMembers.some((m) => normalizeTierValue(m.tier) === tier)
    );
  }, [tab, activeMembers]);

  const filterOptions = useMemo(
    () => [
      { label: "Everyone", value: "all" as TeamFilter },
      ...visibleTiers.map((tier) => ({
        label: TIER_META[tier].label,
        value: tier as TeamFilter,
      })),
    ],
    [visibleTiers]
  );

  const effectiveFilter: TeamFilter =
    filter === "all" || visibleTiers.includes(filter) ? filter : "all";

  const filtered = useMemo(
    () =>
      effectiveFilter === "all"
        ? activeMembers
        : activeMembers.filter((m) => normalizeTierValue(m.tier) === effectiveFilter),
    [activeMembers, effectiveFilter]
  );

  const renderTierSection = (tier: TeamTier, list: TeamMember[]) => {
    if (list.length === 0) return null;
    const meta = TIER_META[tier];

    if (tier === "core") {
      const presidents = list.filter(isPresidentMember);
      const others = list.filter((m) => !isPresidentMember(m));

      return (
        <section key={tier} className="mb-12 sm:mb-14">
          <div className="text-center mb-6 sm:mb-8">
            <h2 className="text-2xl sm:text-3xl font-display font-bold text-text-primary">
              {meta.label}
            </h2>
            <p className="text-sm text-text-secondary mt-1">{meta.description}</p>
          </div>

          {presidents.length > 0 && others.length > 0 ? (
            <div className="space-y-6">
              <div className="flex flex-wrap justify-center gap-6">
                {presidents.map((member, idx) => (
                  <div key={member.id} className={cardItemClass("spotlight", presidents.length)}>
                    <FlipCard
                      member={member}
                      index={idx}
                      variant="featured"
                      onImageClick={() => setSelectedMemberId(member.id)}
                    />
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap justify-center gap-6">
                {others.map((member, idx) => (
                  <div key={member.id} className={cardItemClass("standard", others.length)}>
                    <FlipCard
                      member={member}
                      index={idx + presidents.length}
                      onImageClick={() => setSelectedMemberId(member.id)}
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-center gap-6">
              {list.map((member, idx) => (
                <div
                  key={member.id}
                  className={cardItemClass(
                    isPresidentMember(member) && list.length <= 2 ? "spotlight" : "standard",
                    list.length
                  )}
                >
                  <FlipCard
                    member={member}
                    index={idx}
                    variant={isPresidentMember(member) ? "featured" : "default"}
                    onImageClick={() => setSelectedMemberId(member.id)}
                  />
                </div>
              ))}
            </div>
          )}
        </section>
      );
    }

    return (
      <section key={tier} className="mb-12 sm:mb-14">
        <div className="text-center mb-6 sm:mb-8">
          <h2 className="text-2xl sm:text-3xl font-display font-bold text-text-primary">
            {meta.label}
          </h2>
          <p className="text-sm text-text-secondary mt-1">{meta.description}</p>
        </div>

        <div className="flex flex-wrap justify-center gap-6">
          {list.map((member, idx) => (
            <div
              key={member.id}
              className={cardItemClass(tier === "faculty" ? "faculty" : "standard", list.length)}
            >
              <FlipCard
                member={member}
                index={idx}
                variant={tier === "faculty" ? "faculty" : "default"}
                onImageClick={() => setSelectedMemberId(member.id)}
              />
            </div>
          ))}
        </div>
      </section>
    );
  };

  const tiersToRender =
    effectiveFilter === "all" ? visibleTiers : [effectiveFilter as TeamTier];

  const lightboxImages: GalleryImage[] = filtered
    .filter((m) => m.photo_url)
    .map((m) => ({
      id: m.id,
      image_url: m.photo_url as string,
      caption: `${m.name} — ${m.role}`,
      category: "social",
      event_id: null,
      created_at: m.created_at,
    }));

  if (tab === "current" && effectiveFilter === "all" && teamPhotoUrl) {
    lightboxImages.push({
      id: "team-photo",
      image_url: teamPhotoUrl,
      caption: "The DMX Team",
      category: "social",
      event_id: null,
      created_at: new Date().toISOString(),
    });
  }

  return (
    <div className="min-h-screen pt-8 sm:pt-12 pb-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl sm:text-5xl font-display font-bold tracking-tight mb-2.5 text-center">
          The Team
        </h1>
        <p className="text-sm sm:text-base text-text-secondary max-w-2xl mx-auto text-center mb-5 sm:mb-6">
          {tab === "alumni"
            ? "Explore past DMX student leaders and contributors across graduating batches."
            : "Meet the faculty mentors, executive core, secretaries, and domain heads driving DMX forward."}
        </p>

        <div className="[&_.x-divider]:py-4 sm:[&_.x-divider]:py-5">
          <SectionDivider />
        </div>

        {/* Current / Alumni Tabs */}
        {hasAlumni && (
          <div className="flex items-center justify-center mt-5 mb-4">
            <div className="flex items-center gap-1 p-1 rounded-full bg-bg-surface border border-border-default">
              <button
                type="button"
                aria-pressed={tab === "current"}
                onClick={() => {
                  setTab("current");
                  setFilter("all");
                }}
                className={cn(
                  "min-h-[36px] px-4 sm:px-5 py-1.5 rounded-full text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal",
                  tab === "current"
                    ? "bg-bg-primary text-text-primary border border-brand-navy-light shadow-[0_4px_14px_rgba(30,58,138,0.28)]"
                    : "text-text-secondary hover:text-text-primary"
                )}
              >
                Current Year
              </button>
              <button
                type="button"
                aria-pressed={tab === "alumni"}
                onClick={() => {
                  setTab("alumni");
                  setFilter("all");
                }}
                className={cn(
                  "min-h-[36px] px-4 sm:px-5 py-1.5 rounded-full text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal",
                  tab === "alumni"
                    ? "bg-bg-primary text-text-primary border border-brand-navy-light shadow-[0_4px_14px_rgba(30,58,138,0.28)]"
                    : "text-text-secondary hover:text-text-primary"
                )}
              >
                Alumni
              </button>
            </div>
          </div>
        )}

        {/* Filter Pills & Batch Year Selector */}
        {(filterOptions.length > 1 || (tab === "alumni" && batchYears.length > 0)) && (
          <div className={hasAlumni ? "mt-3 mb-8" : "mt-5 mb-8"}>
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
              {filterOptions.length > 1 ? (
                <FilterPills
                  options={filterOptions}
                  value={effectiveFilter}
                  onChange={setFilter}
                  className={cn(
                    "w-full",
                    tab === "alumni" && batchYears.length > 0 ? "sm:w-auto sm:justify-start" : ""
                  )}
                />
              ) : (
                <div />
              )}

              {tab === "alumni" && batchYears.length > 0 && (
                <div className="w-full sm:w-48 shrink-0">
                  <CustomSelect
                    value={activeYear}
                    onChange={setSelectedYear}
                    ariaLabel="Select alumni batch year"
                    size="sm"
                    options={batchYears.map((year) => ({
                      label: `Batch ${year}`,
                      value: year,
                    }))}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        <div className="mt-4">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6 w-full max-w-[320px] sm:max-w-none mx-auto">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div key={i} className="h-[380px] sm:h-[400px] rounded-xl bg-bg-surface animate-pulse" />
              ))}
            </div>
          ) : fetchError ? (
            <div className="text-center py-20 space-y-4">
              <h3 className="text-xl font-bold text-text-primary">
                Could not load team directory
              </h3>
              <p className="text-text-secondary max-w-md mx-auto text-sm">
                The server may be waking up. Try refreshing in a few seconds.
              </p>
              <button
                type="button"
                onClick={fetchTeamAndContent}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold text-bg-primary transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                style={{ background: "var(--gradient-teal)" }}
              >
                <RefreshCw className="w-4 h-4" />
                Retry
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-20 space-y-4">
              <h3 className="text-xl font-bold text-text-primary">
                {tab === "alumni"
                  ? "No alumni profiles for this batch yet"
                  : "No team members in this category"}
              </h3>
              <p className="text-text-secondary text-sm max-w-md mx-auto">
                {tab === "alumni"
                  ? "Select another batch year or return to the current committee directory."
                  : "Switch back to see all current DMX team members."}
              </p>
              {effectiveFilter !== "all" ? (
                <button
                  type="button"
                  onClick={() => setFilter("all")}
                  className="px-5 py-2 rounded-full text-sm font-semibold border border-border-default text-text-primary hover:border-brand-teal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                >
                  Show Everyone
                </button>
              ) : tab === "alumni" ? (
                <button
                  type="button"
                  onClick={() => {
                    setTab("current");
                    setFilter("all");
                  }}
                  className="px-5 py-2 rounded-full text-sm font-semibold border border-border-default text-text-primary hover:border-brand-teal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                >
                  View Current Year
                </button>
              ) : null}
            </div>
          ) : (
            <div className="space-y-4">
              {tiersToRender.map((tier) =>
                renderTierSection(
                  tier,
                  filtered.filter((m) => normalizeTierValue(m.tier) === tier)
                )
              )}

              {tab === "current" && effectiveFilter === "all" && teamPhotoUrl && (
                <div className="mt-10 text-center">
                  <h2 className="text-2xl sm:text-3xl font-display font-bold text-text-primary mb-6">
                    The DMX Team
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSelectedMemberId("team-photo")}
                    aria-label="View full DMX team group photo"
                    className="w-full block mx-auto h-[240px] sm:h-[380px] md:h-[520px] rounded-2xl overflow-hidden border border-border-default shadow-xl relative cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                  >
                    <img
                      src={getOptimizedTeamPhotoUrl(teamPhotoUrl)}
                      alt="The DMX Team"
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-bg-primary/80 via-bg-primary/15 to-transparent pointer-events-none opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-visible:opacity-100 transition-opacity duration-300 flex items-end justify-center pb-5 sm:pb-8">
                      <span className="px-5 py-2.5 bg-brand-navy/85 border border-brand-navy-light/40 rounded-full text-white text-sm font-semibold flex items-center gap-2">
                        <Maximize2 className="w-4 h-4" /> View Full Photo
                      </span>
                    </div>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <Lightbox
        images={lightboxImages}
        initialIndex={Math.max(
          0,
          lightboxImages.findIndex((img) => img.id === selectedMemberId)
        )}
        isOpen={!!selectedMemberId}
        onClose={() => setSelectedMemberId(null)}
      />
    </div>
  );
}
