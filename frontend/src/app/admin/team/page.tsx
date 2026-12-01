"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  GraduationCap,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Undo2,
  Users,
  X,
} from "lucide-react";
import type { TeamMember, TeamTier } from "@/types";
import {
  STUDENT_TIERS,
  TIER_META,
  TIER_ORDER_LIST,
  getBatchYears,
  getCanonicalRolePriority,
  getLinkedInUrl,
  normalizeTierValue,
  sortTeamMembers,
} from "@/lib/team";
import { teamAdminApi } from "@/lib/adminApi";
import { TeamMemberModal } from "@/components/admin/TeamMemberModal";
import { TeamMemberRow } from "@/components/admin/TeamMemberRow";
import { CustomSelect } from "@/components/shared/CustomSelect";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type AdminTab = "current" | "alumni";

export default function AdminTeamPage() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingAction, setSavingAction] = useState(false);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const [tab, setTab] = useState<AdminTab>("current");
  const [tierFilter, setTierFilter] = useState<"all" | TeamTier>("all");
  const [batchFilter, setBatchFilter] = useState<string>("all");
  const [missingLinkedInOnly, setMissingLinkedInOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkTierTarget, setBulkTierTarget] = useState<string>("");

  // Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [modalDefaultTier, setModalDefaultTier] = useState<TeamTier>("core");

  // Graduate & Delete modal states
  const [graduateTargets, setGraduateTargets] = useState<TeamMember[] | null>(null);
  const [graduateBatchYear, setGraduateBatchYear] = useState<string>(getBatchYears()[0] || "2026");
  const [deleteTargets, setDeleteTargets] = useState<TeamMember[] | null>(null);

  // Drag & drop state
  const [dragState, setDragState] = useState<{
    id: string;
    tier: TeamTier;
    rolePriority: number;
  } | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const fetchMembers = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await teamAdminApi.list();
      const normalized = data.map((m) => ({
        ...m,
        tier: normalizeTierValue(m.tier),
      }));
      setMembers(sortTeamMembers(normalized));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load team members");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  // Escape dismisses Graduate / Delete confirmation modals cleanly
  useEffect(() => {
    if (!graduateTargets && !deleteTargets) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !savingAction) {
        setGraduateTargets(null);
        setDeleteTargets(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [graduateTargets, deleteTargets, savingAction]);

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? "" : prev));
    }, 3200);
  };

  const currentMembers = useMemo(() => members.filter((m) => !m.is_alumni), [members]);
  const alumniMembers = useMemo(() => members.filter((m) => m.is_alumni), [members]);
  const missingLinkedInCount = useMemo(
    () => currentMembers.filter((m) => !getLinkedInUrl(m)).length,
    [currentMembers]
  );

  const alumniBatchYears = useMemo(
    () =>
      [...new Set(alumniMembers.map((m) => m.batch_year).filter(Boolean))]
        .sort()
        .reverse() as string[],
    [alumniMembers]
  );

  const activePool = useMemo(() => {
    const base = tab === "current" ? currentMembers : alumniMembers;
    if (tab === "alumni" && batchFilter !== "all") {
      return base.filter((m) => m.batch_year === batchFilter);
    }
    return base;
  }, [tab, currentMembers, alumniMembers, batchFilter]);

  const availableTiers = tab === "current" ? TIER_ORDER_LIST : STUDENT_TIERS;
  const effectiveTierFilter: "all" | TeamTier =
    tierFilter === "all" || availableTiers.includes(tierFilter) ? tierFilter : "all";

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activePool.filter((m) => {
      if (effectiveTierFilter !== "all" && normalizeTierValue(m.tier) !== effectiveTierFilter) {
        return false;
      }
      if (tab === "current" && missingLinkedInOnly && getLinkedInUrl(m)) {
        return false;
      }
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        (m.department || "").toLowerCase().includes(q) ||
        (m.batch_year || "").toLowerCase().includes(q)
      );
    });
  }, [activePool, effectiveTierFilter, tab, missingLinkedInOnly, search]);

  // Keep selections scoped strictly to currently visible rows to prevent hidden bulk mutations
  useEffect(() => {
    const visibleSet = new Set(filteredMembers.map((m) => m.id));
    setSelectedIds((prev) => {
      const next = prev.filter((id) => visibleSet.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [filteredMembers]);

  const tiersToDisplay =
    effectiveTierFilter === "all" ? availableTiers : [effectiveTierFilter];

  const canReorderInView =
    search.trim() === "" &&
    !missingLinkedInOnly &&
    (tab === "current" || batchFilter !== "all" || alumniBatchYears.length <= 1);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectGroup = (group: TeamMember[]) => {
    const groupIds = group.map((m) => m.id);
    const allSelected = groupIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !groupIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...groupIds])));
    }
  };

  const handleOpenCreate = (presetTier?: TeamTier) => {
    setEditingMember(null);
    const fallbackTier = presetTier || (effectiveTierFilter !== "all" ? effectiveTierFilter : "core");
    setModalDefaultTier(tab === "alumni" && fallbackTier === "faculty" ? "core" : fallbackTier);
    setModalOpen(true);
  };

  const handleOpenEdit = (member: TeamMember) => {
    setEditingMember(member);
    setModalOpen(true);
  };

  const persistGroupOrder = async (reorderedGroup: TeamMember[]) => {
    const orderedIds = reorderedGroup.map((m) => m.id);
    const orderById = new Map<string, number>();
    orderedIds.forEach((id, idx) => orderById.set(id, idx));

    setMembers((prev) =>
      sortTeamMembers(
        prev.map((m) => (orderById.has(m.id) ? { ...m, display_order: orderById.get(m.id)! } : m))
      )
    );

    setSavingAction(true);
    setError("");
    try {
      await teamAdminApi.reorder(orderedIds);
      showToast("Order saved");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save new order");
      await fetchMembers();
    } finally {
      setSavingAction(false);
    }
  };

  const handleMoveMember = async (group: TeamMember[], index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= group.length) return;

    const current = group[index];
    const neighbor = group[targetIndex];
    if (
      getCanonicalRolePriority(current.tier, current.role) !==
      getCanonicalRolePriority(neighbor.tier, neighbor.role)
    ) {
      return;
    }

    const next = [...group];
    [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
    await persistGroupOrder(next);
  };

  const handleDropOnMember = async (group: TeamMember[], targetMember: TeamMember) => {
    if (!dragState) return;
    const sourceIndex = group.findIndex((m) => m.id === dragState.id);
    const targetIndex = group.findIndex((m) => m.id === targetMember.id);
    setDragState(null);
    setDropTargetId(null);

    if (sourceIndex === -1 || targetIndex === -1 || sourceIndex === targetIndex) return;
    if (
      dragState.tier !== normalizeTierValue(targetMember.tier) ||
      dragState.rolePriority !== getCanonicalRolePriority(targetMember.tier, targetMember.role)
    ) {
      return;
    }

    const next = [...group];
    const [moved] = next.splice(sourceIndex, 1);
    next.splice(targetIndex, 0, moved);
    await persistGroupOrder(next);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTargets || deleteTargets.length === 0) return;
    setSavingAction(true);
    setError("");
    try {
      if (deleteTargets.length === 1) {
        await teamAdminApi.remove(deleteTargets[0].id);
      } else {
        await teamAdminApi.bulk({
          member_ids: deleteTargets.map((m) => m.id),
          action: "delete",
        });
      }
      const deletedCount = deleteTargets.length;
      const singleName = deleteTargets[0].name;
      setSelectedIds([]);
      setDeleteTargets(null);
      await fetchMembers();
      showToast(deletedCount === 1 ? `Removed ${singleName}` : `Removed ${deletedCount} members`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to remove member(s)");
    } finally {
      setSavingAction(false);
    }
  };

  const handleRestoreSingle = async (member: TeamMember) => {
    setSavingAction(true);
    setError("");
    try {
      await teamAdminApi.bulk({ member_ids: [member.id], action: "restore" });
      setSelectedIds((prev) => prev.filter((id) => id !== member.id));
      await fetchMembers();
      showToast(`Restored ${member.name} to Current Year`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to restore member");
    } finally {
      setSavingAction(false);
    }
  };

  const handleConfirmGraduate = async () => {
    if (!graduateTargets || graduateTargets.length === 0) return;
    const validTargets = graduateTargets.filter((m) => normalizeTierValue(m.tier) !== "faculty");
    if (validTargets.length === 0) {
      setError("Faculty Leadership members cannot be moved to Alumni.");
      setGraduateTargets(null);
      return;
    }

    setSavingAction(true);
    setError("");
    try {
      await teamAdminApi.bulk({
        member_ids: validTargets.map((m) => m.id),
        action: "graduate",
        batch_year: graduateBatchYear,
      });
      setSelectedIds([]);
      setGraduateTargets(null);
      await fetchMembers();
      showToast(
        `Moved ${validTargets.length} member${validTargets.length > 1 ? "s" : ""} to Alumni '${graduateBatchYear}`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to move to Alumni");
    } finally {
      setSavingAction(false);
    }
  };

  const selectedMembers = useMemo(
    () => members.filter((m) => selectedIds.includes(m.id)),
    [members, selectedIds]
  );
  const selectedIncludesFaculty = selectedMembers.some(
    (m) => normalizeTierValue(m.tier) === "faculty"
  );

  const handleBulkAction = async (action: "restore" | "set_tier", targetTier?: TeamTier) => {
    if (selectedIds.length === 0) return;
    if (action === "set_tier" && !targetTier) return;
    if (action === "set_tier" && targetTier === "faculty" && tab === "alumni") {
      setError("Alumni members cannot be placed in Faculty Leadership.");
      return;
    }

    setSavingAction(true);
    setError("");
    try {
      await teamAdminApi.bulk({
        member_ids: selectedIds,
        action,
        tier: targetTier,
      });
      setSelectedIds([]);
      setBulkTierTarget("");
      await fetchMembers();
      showToast(
        action === "restore"
          ? "Restored selected members"
          : `Moved selected to ${TIER_META[targetTier!].shortLabel}`
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Bulk action failed");
    } finally {
      setSavingAction(false);
    }
  };

  const bulkTierOptions = useMemo(() => {
    const tiers = tab === "current" ? TIER_ORDER_LIST : STUDENT_TIERS;
    return tiers.map((t) => ({
      label: `Move → ${TIER_META[t].shortLabel}`,
      value: t,
    }));
  }, [tab]);

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-text-primary flex items-center gap-2.5">
            <Users className="w-6 h-6 sm:w-7 sm:h-7 text-brand-teal shrink-0" />
            Team Manager
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            Organize Faculty Leadership, Core Team, Secretaries, Heads, Members, and Alumni.
          </p>
        </div>

        <button
          type="button"
          onClick={() => handleOpenCreate()}
          className="inline-flex items-center justify-center gap-2 min-h-[42px] px-4 py-2.5 rounded-xl text-sm font-semibold text-bg-primary transition-opacity hover:opacity-90 shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
          style={{ background: "var(--gradient-teal)" }}
        >
          <Plus className="w-4 h-4" />
          Add Member
        </button>
      </div>

      {/* Summary & Actionable Hygiene Filter */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="px-3 py-1.5 rounded-full bg-bg-secondary border border-border-default text-text-secondary">
          Current: <strong className="text-text-primary">{currentMembers.length}</strong>
        </span>
        <span className="px-3 py-1.5 rounded-full bg-bg-secondary border border-border-default text-text-secondary">
          Alumni: <strong className="text-text-primary">{alumniMembers.length}</strong>
        </span>
        {missingLinkedInCount > 0 && (
          <button
            type="button"
            aria-pressed={missingLinkedInOnly}
            onClick={() => {
              if (tab !== "current") setTab("current");
              setMissingLinkedInOnly((prev) => !prev);
            }}
            className={cn(
              "px-3 py-1.5 rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal",
              missingLinkedInOnly && tab === "current"
                ? "bg-amber-500/20 border-amber-400 text-amber-300 font-semibold"
                : "bg-amber-500/10 border-amber-500/25 text-amber-400 hover:bg-amber-500/20"
            )}
          >
            {missingLinkedInOnly && tab === "current"
              ? `Showing ${missingLinkedInCount} missing LinkedIn (click to clear)`
              : `${missingLinkedInCount} missing LinkedIn — Filter`}
          </button>
        )}
      </div>

      {/* Tabs + Search + Tier Filter */}
      <div className="p-4 rounded-2xl bg-bg-secondary border border-border-default space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Current / Alumni Switcher */}
          <div className="inline-flex p-1 rounded-xl bg-bg-primary border border-border-default self-start">
            <button
              type="button"
              aria-pressed={tab === "current"}
              onClick={() => {
                setTab("current");
                setSelectedIds([]);
                setBulkTierTarget("");
              }}
              className={cn(
                "px-4 py-1.5 rounded-lg text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal",
                tab === "current"
                  ? "bg-brand-navy/25 text-brand-teal border border-brand-navy-light/40"
                  : "text-text-secondary hover:text-text-primary"
              )}
            >
              Current Year ({currentMembers.length})
            </button>
            <button
              type="button"
              aria-pressed={tab === "alumni"}
              onClick={() => {
                setTab("alumni");
                setSelectedIds([]);
                setBulkTierTarget("");
                setMissingLinkedInOnly(false);
                if (tierFilter === "faculty") setTierFilter("all");
              }}
              className={cn(
                "px-4 py-1.5 rounded-lg text-sm font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal",
                tab === "alumni"
                  ? "bg-brand-navy/25 text-brand-teal border border-brand-navy-light/40"
                  : "text-text-secondary hover:text-text-primary"
              )}
            >
              Alumni ({alumniMembers.length})
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1 md:max-w-lg">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <Input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, role, or department..."
                aria-label="Search team members"
                className="pl-9 pr-8 h-9"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-text-muted hover:text-text-primary"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {tab === "alumni" && alumniBatchYears.length > 0 && (
              <div className="w-full sm:w-40 shrink-0">
                <CustomSelect
                  value={batchFilter}
                  onChange={setBatchFilter}
                  ariaLabel="Filter alumni by batch year"
                  size="sm"
                  options={[
                    { label: "All Batches", value: "all" },
                    ...alumniBatchYears.map((y) => ({ label: `Batch ${y}`, value: y })),
                  ]}
                />
              </div>
            )}
          </div>
        </div>

        {/* Tier Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={effectiveTierFilter === "all"}
            onClick={() => setTierFilter("all")}
            className={cn(
              "min-h-[34px] px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal",
              effectiveTierFilter === "all"
                ? "border-brand-teal bg-brand-teal/15 text-brand-teal"
                : "border-border-default bg-bg-primary text-text-secondary hover:text-text-primary"
            )}
          >
            All Tiers ({activePool.length})
          </button>

          {availableTiers.map((tier) => {
            const count = activePool.filter((m) => normalizeTierValue(m.tier) === tier).length;
            const selected = effectiveTierFilter === tier;
            return (
              <button
                key={tier}
                type="button"
                aria-pressed={selected}
                onClick={() => setTierFilter(tier)}
                className={cn(
                  "min-h-[34px] px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal",
                  selected
                    ? "border-brand-teal bg-brand-teal/15 text-brand-teal"
                    : "border-border-default bg-bg-primary text-text-secondary hover:text-text-primary"
                )}
              >
                {TIER_META[tier].shortLabel} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="sticky top-2 z-30 p-3.5 rounded-xl bg-bg-elevated border border-brand-teal/40 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-text-primary">
              {selectedIds.length} visible selected
            </span>
            <button
              type="button"
              onClick={() => {
                setSelectedIds([]);
                setBulkTierTarget("");
              }}
              className="text-xs text-text-secondary hover:text-text-primary underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal rounded"
            >
              Clear selection
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {tab === "current" ? (
              <button
                type="button"
                disabled={selectedIncludesFaculty || savingAction}
                onClick={() => setGraduateTargets(selectedMembers)}
                title={
                  selectedIncludesFaculty
                    ? "Deselect Faculty Leadership to move students to Alumni"
                    : "Move selected to Alumni"
                }
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-yellow-500/15 text-yellow-400 border border-yellow-500/30 hover:bg-yellow-500/25 disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                Move to Alumni
              </button>
            ) : (
              <button
                type="button"
                disabled={savingAction}
                onClick={() => handleBulkAction("restore")}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-green-500/15 text-green-400 border border-green-500/30 hover:bg-green-500/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Restore to Current
              </button>
            )}

            <div className="flex items-center gap-1.5">
              <div className="w-40">
                <CustomSelect
                  value={bulkTierTarget}
                  onChange={setBulkTierTarget}
                  placeholder="Change Tier..."
                  ariaLabel="Choose target tier for selected members"
                  size="sm"
                  options={bulkTierOptions}
                />
              </div>
              {bulkTierTarget && (
                <button
                  type="button"
                  disabled={savingAction}
                  onClick={() => handleBulkAction("set_tier", bulkTierTarget as TeamTier)}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-brand-teal text-bg-primary hover:opacity-90 disabled:opacity-50 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                >
                  Apply
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={savingAction}
              onClick={() => setDeleteTargets(selectedMembers)}
              className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete ({selectedIds.length})
            </button>
          </div>
        </div>
      )}

      {/* Tier Sections / Error / Empty States */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-bg-surface animate-pulse" />
          ))}
        </div>
      ) : error && members.length === 0 ? (
        <div
          role="alert"
          className="rounded-2xl border border-red-500/30 bg-red-500/10 p-8 text-center space-y-3"
        >
          <h3 className="text-lg font-bold text-red-300">Could not load team directory</h3>
          <p className="text-sm text-red-200/80 max-w-md mx-auto">{error}</p>
          <button
            type="button"
            onClick={fetchMembers}
            className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-lg text-sm font-semibold bg-red-500/20 text-red-200 border border-red-500/35 hover:bg-red-500/30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
          >
            <RefreshCw className="w-4 h-4" />
            Retry
          </button>
        </div>
      ) : filteredMembers.length === 0 ? (
        <div className="rounded-2xl border border-border-default bg-bg-secondary p-10 text-center space-y-3">
          <h3 className="text-lg font-bold text-text-primary">No team members match this view</h3>
          <p className="text-sm text-text-secondary max-w-md mx-auto">
            {search || missingLinkedInOnly
              ? "Try clearing your active search or filters."
              : tab === "alumni"
              ? "Graduated student members will appear here grouped by batch year."
              : "Click Add Member to populate this tier."}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            {(search || missingLinkedInOnly || effectiveTierFilter !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setMissingLinkedInOnly(false);
                  setTierFilter("all");
                }}
                className="min-h-[38px] px-4 py-2 rounded-lg text-sm font-semibold border border-border-default text-text-primary hover:border-brand-teal transition-colors"
              >
                Reset Filters
              </button>
            )}
            {!search && !missingLinkedInOnly && (
              <button
                type="button"
                onClick={() => handleOpenCreate()}
                className="inline-flex items-center gap-2 min-h-[38px] px-4 py-2 rounded-lg text-sm font-semibold text-bg-primary"
                style={{ background: "var(--gradient-teal)" }}
              >
                <Plus className="w-4 h-4" />
                Add Member
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {tiersToDisplay.map((tier) => {
            const group = filteredMembers.filter((m) => normalizeTierValue(m.tier) === tier);
            if (group.length === 0 && effectiveTierFilter === "all") {
              return null;
            }

            const meta = TIER_META[tier];
            const allSelected = group.length > 0 && group.every((m) => selectedIds.includes(m.id));
            const isPriorityTier = tier === "faculty" || tier === "core";

            return (
              <section key={tier} className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h2 className="text-lg font-display font-bold text-text-primary">
                        {meta.label}
                      </h2>
                      <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-bg-secondary border border-border-default text-text-secondary">
                        {group.length}
                      </span>
                    </div>
                    <p className="text-xs text-text-muted">
                      {isPriorityTier
                        ? "Official ranks auto-order first; equal ranks can be reordered."
                        : canReorderInView
                        ? "Use drag or ↑↓ arrows to set display order."
                        : "Clear search/filters or select one batch to reorder."}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {group.length > 0 && (
                      <button
                        type="button"
                        onClick={() => toggleSelectGroup(group)}
                        className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium text-text-secondary hover:text-text-primary bg-bg-secondary border border-border-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                      >
                        <CheckSquare className="w-3.5 h-3.5" />
                        {allSelected ? "Deselect all" : "Select all"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleOpenCreate(tier)}
                      className="inline-flex items-center gap-1 min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-semibold text-brand-teal bg-brand-teal/10 border border-brand-teal/25 hover:bg-brand-teal/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add to {meta.shortLabel}
                    </button>
                  </div>
                </div>

                {group.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border-default p-6 text-center text-sm text-text-muted">
                    No members in {meta.label} yet.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {group.map((member, idx) => {
                      const rolePriority = getCanonicalRolePriority(tier, member.role);
                      const prevSameRank =
                        idx > 0 &&
                        getCanonicalRolePriority(tier, group[idx - 1].role) === rolePriority;
                      const nextSameRank =
                        idx < group.length - 1 &&
                        getCanonicalRolePriority(tier, group[idx + 1].role) === rolePriority;

                      const canMoveUp = canReorderInView && prevSameRank;
                      const canMoveDown = canReorderInView && nextSameRank;
                      const canDrag = canReorderInView && (prevSameRank || nextSameRank);

                      return (
                        <TeamMemberRow
                          key={member.id}
                          member={member}
                          selected={selectedIds.includes(member.id)}
                          canMoveUp={canMoveUp}
                          canMoveDown={canMoveDown}
                          canDrag={canDrag}
                          isDragging={dragState?.id === member.id}
                          isDropTarget={
                            dropTargetId === member.id &&
                            dragState !== null &&
                            dragState.id !== member.id &&
                            dragState.tier === tier &&
                            dragState.rolePriority === rolePriority
                          }
                          onToggleSelect={toggleSelect}
                          onMove={(dir) => handleMoveMember(group, idx, dir)}
                          onEdit={handleOpenEdit}
                          onGraduate={(m) => setGraduateTargets([m])}
                          onRestore={handleRestoreSingle}
                          onDelete={(m) => setDeleteTargets([m])}
                          onDragStart={() =>
                            setDragState({ id: member.id, tier, rolePriority })
                          }
                          onDragOver={(e) => {
                            if (
                              dragState &&
                              dragState.tier === tier &&
                              dragState.rolePriority === rolePriority
                            ) {
                              e.preventDefault();
                              setDropTargetId(member.id);
                            }
                          }}
                          onDrop={() => handleDropOnMember(group, member)}
                          onDragEnd={() => {
                            setDragState(null);
                            setDropTargetId(null);
                          }}
                        />
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      <TeamMemberModal
        isOpen={modalOpen}
        editing={editingMember}
        defaultTier={modalDefaultTier}
        defaultIsAlumni={tab === "alumni"}
        defaultBatchYear={batchFilter !== "all" ? batchFilter : undefined}
        onClose={() => setModalOpen(false)}
        onSaved={() => {
          fetchMembers();
          showToast(editingMember ? "Member updated" : "Member added");
        }}
      />

      {/* Graduate to Alumni Modal */}
      {graduateTargets && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="graduate-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingAction) setGraduateTargets(null);
          }}
        >
          <div className="w-full max-w-md bg-bg-secondary border border-border-default rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3
                id="graduate-modal-title"
                className="text-lg font-bold text-text-primary flex items-center gap-2"
              >
                <GraduationCap className="w-5 h-5 text-yellow-400" />
                Move to Alumni
              </h3>
              <button
                type="button"
                onClick={() => setGraduateTargets(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-text-secondary">
              Select the graduation <strong>Batch Year</strong> for{" "}
              {graduateTargets.length === 1
                ? graduateTargets[0].name
                : `${graduateTargets.length} selected members`}
              .
            </p>

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-text-secondary block">Batch Year</span>
              <CustomSelect
                value={graduateBatchYear}
                onChange={setGraduateBatchYear}
                ariaLabel="Select graduation batch year"
                options={getBatchYears().map((y) => ({ label: `Batch ${y}`, value: y }))}
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setGraduateTargets(null)}
                className="min-h-[38px] px-4 py-2 rounded-lg text-sm font-semibold text-text-secondary border border-border-default hover:text-text-primary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingAction}
                onClick={handleConfirmGraduate}
                className="min-h-[38px] px-4 py-2 rounded-lg text-sm font-semibold bg-yellow-500 text-black hover:bg-yellow-400 disabled:opacity-50"
              >
                {savingAction ? "Moving..." : "Move to Alumni"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTargets && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingAction) setDeleteTargets(null);
          }}
        >
          <div className="w-full max-w-md bg-bg-secondary border border-red-500/30 rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3
                id="delete-modal-title"
                className="text-lg font-bold text-text-primary flex items-center gap-2"
              >
                <AlertTriangle className="w-5 h-5 text-red-400" />
                {deleteTargets.length === 1
                  ? `Delete ${deleteTargets[0].name}?`
                  : `Delete ${deleteTargets.length} Members?`}
              </h3>
              <button
                type="button"
                onClick={() => setDeleteTargets(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-text-secondary hover:text-text-primary"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-text-secondary">
              {deleteTargets.length === 1
                ? `This will permanently remove ${deleteTargets[0].name} (${deleteTargets[0].role}) from the team directory.`
                : `This will permanently remove ${deleteTargets.map((m) => m.name).slice(0, 3).join(", ")}${
                    deleteTargets.length > 3 ? ` and ${deleteTargets.length - 3} more` : ""
                  } from the team directory.`}
            </p>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTargets(null)}
                className="min-h-[38px] px-4 py-2 rounded-lg text-sm font-semibold text-text-secondary border border-border-default hover:text-text-primary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingAction}
                onClick={handleConfirmDelete}
                className="min-h-[38px] px-4 py-2 rounded-lg text-sm font-semibold bg-red-500 text-white hover:bg-red-400 disabled:opacity-50"
              >
                {savingAction
                  ? "Deleting..."
                  : deleteTargets.length === 1
                  ? "Delete Member"
                  : `Delete ${deleteTargets.length} Members`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fixed Viewport Status / Error Toast */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2 max-w-sm pointer-events-none"
      >
        {savingAction && (
          <div className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-bg-elevated border border-brand-teal/40 text-brand-teal text-xs font-semibold shadow-2xl">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Saving changes...
          </div>
        )}
        {statusMessage && !savingAction && (
          <div className="pointer-events-auto inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-bg-elevated border border-green-500/40 text-green-300 text-xs font-semibold shadow-2xl">
            <CheckCircle2 className="w-4 h-4 text-green-400 shrink-0" />
            {statusMessage}
          </div>
        )}
        {error && members.length > 0 && (
          <div
            role="alert"
            className="pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-bg-elevated border border-red-500/40 text-red-300 text-xs font-medium shadow-2xl"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Dismiss error"
              className="p-0.5 hover:text-red-100 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
