"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckSquare,
  GraduationCap,
  Loader2,
  Plus,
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
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modal states
  const [modalOpen, setModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [modalDefaultTier, setModalDefaultTier] = useState<TeamTier>("core");

  // Graduate modal state (for single or bulk move to Alumni)
  const [graduateTargets, setGraduateTargets] = useState<TeamMember[] | null>(null);
  const [graduateBatchYear, setGraduateBatchYear] = useState<string>(getBatchYears()[0] || "2026");

  // Drag & drop state
  const [dragState, setDragState] = useState<{ id: string; tier: TeamTier; rolePriority: number } | null>(null);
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

  const showToast = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? "" : prev));
    }, 3000);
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
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        (m.department || "").toLowerCase().includes(q) ||
        (m.batch_year || "").toLowerCase().includes(q)
      );
    });
  }, [activePool, effectiveTierFilter, search]);

  const tiersToDisplay =
    effectiveTierFilter === "all" ? availableTiers : [effectiveTierFilter];

  const canReorderInView =
    search.trim() === "" &&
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

    // Optimistic update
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

  const handleDeleteSingle = async (member: TeamMember) => {
    if (!confirm(`Remove ${member.name} (${member.role}) from the team directory?`)) return;
    setSavingAction(true);
    setError("");
    try {
      await teamAdminApi.remove(member.id);
      setSelectedIds((prev) => prev.filter((id) => id !== member.id));
      await fetchMembers();
      showToast(`Removed ${member.name}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete member");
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
      showToast(`Restored ${member.name} to Current Team`);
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
      showToast(`Moved ${validTargets.length} member${validTargets.length > 1 ? "s" : ""} to Alumni '${graduateBatchYear}`);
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

  const handleBulkAction = async (
    action: "restore" | "set_tier" | "delete",
    targetTier?: TeamTier
  ) => {
    if (selectedIds.length === 0) return;
    if (action === "delete" && !confirm(`Delete ${selectedIds.length} selected team member(s)?`)) {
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
      await fetchMembers();
      showToast("Bulk update applied");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Bulk action failed");
    } finally {
      setSavingAction(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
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
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-bg-primary transition-all hover:opacity-90 shrink-0"
          style={{ background: "var(--gradient-teal)" }}
        >
          <Plus className="w-4 h-4" />
          Add Member
        </button>
      </div>

      {/* Summary Badges */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="px-3 py-1.5 rounded-full bg-bg-secondary border border-border-default text-text-secondary">
          Current: <strong className="text-text-primary">{currentMembers.length}</strong>
        </span>
        <span className="px-3 py-1.5 rounded-full bg-bg-secondary border border-border-default text-text-secondary">
          Alumni: <strong className="text-text-primary">{alumniMembers.length}</strong>
        </span>
        {missingLinkedInCount > 0 && (
          <span className="px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/25 text-amber-400">
            {missingLinkedInCount} active member{missingLinkedInCount > 1 ? "s" : ""} missing LinkedIn
          </span>
        )}
        {savingAction && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-brand-teal/10 text-brand-teal">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Saving...
          </span>
        )}
        {statusMessage && !savingAction && (
          <span className="px-3 py-1.5 rounded-full bg-green-500/10 border border-green-500/25 text-green-400">
            {statusMessage}
          </span>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/25 text-red-400 text-sm flex items-center justify-between gap-3">
          <span>{error}</span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={fetchMembers}
              className="px-2.5 py-1 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-xs font-semibold transition-colors"
            >
              Retry
            </button>
            <button type="button" onClick={() => setError("")} className="p-1 hover:text-red-300">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Tabs + Search + Tier Filter */}
      <div className="p-4 rounded-2xl bg-bg-secondary border border-border-default space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Current / Alumni Switcher */}
          <div className="inline-flex p-1 rounded-xl bg-bg-primary border border-border-default self-start">
            <button
              type="button"
              onClick={() => {
                setTab("current");
                setSelectedIds([]);
              }}
              className={cn(
                "px-4 py-1.5 rounded-lg text-sm font-semibold transition-all",
                tab === "current"
                  ? "bg-brand-navy/25 text-brand-teal border border-brand-navy-light/40"
                  : "text-text-secondary hover:text-text-primary"
              )}
            >
              Current Year ({currentMembers.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("alumni");
                setSelectedIds([]);
                if (tierFilter === "faculty") setTierFilter("all");
              }}
              className={cn(
                "px-4 py-1.5 rounded-lg text-sm font-semibold transition-all",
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
                className="pl-9 h-10"
              />
            </div>

            {tab === "alumni" && alumniBatchYears.length > 0 && (
              <div className="w-full sm:w-40 shrink-0">
                <CustomSelect
                  value={batchFilter}
                  onChange={setBatchFilter}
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
            onClick={() => setTierFilter("all")}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors",
              effectiveTierFilter === "all"
                ? "border-brand-teal bg-brand-teal/15 text-brand-teal"
                : "border-border-default bg-bg-primary text-text-secondary hover:text-text-primary"
            )}
          >
            All Tiers ({activePool.length})
          </button>

          {availableTiers.map((tier) => {
            const count = activePool.filter((m) => normalizeTierValue(m.tier) === tier).length;
            return (
              <button
                key={tier}
                type="button"
                onClick={() => setTierFilter(tier)}
                className={cn(
                  "px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors",
                  effectiveTierFilter === tier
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
        <div className="sticky top-2 z-30 p-3.5 rounded-xl bg-bg-elevated border border-brand-teal/40 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="text-sm font-semibold text-text-primary">
              {selectedIds.length} selected
            </span>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-xs text-text-secondary hover:text-text-primary underline"
            >
              Clear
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
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-yellow-500/15 text-yellow-400 border border-yellow-500/30 hover:bg-yellow-500/25 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                Move to Alumni
              </button>
            ) : (
              <button
                type="button"
                disabled={savingAction}
                onClick={() => handleBulkAction("restore")}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-green-500/15 text-green-400 border border-green-500/30 hover:bg-green-500/25 transition-colors"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Restore to Current
              </button>
            )}

            <div className="w-44">
              <CustomSelect
                value=""
                onChange={(val) => {
                  if (val) handleBulkAction("set_tier", val as TeamTier);
                }}
                placeholder="Change Tier..."
                options={(tab === "current" ? TIER_ORDER_LIST : STUDENT_TIERS).map((t) => ({
                  label: `Move → ${TIER_META[t].shortLabel}`,
                  value: t,
                }))}
                className="text-xs"
              />
            </div>

            <button
              type="button"
              disabled={savingAction}
              onClick={() => handleBulkAction("delete")}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          </div>
        </div>
      )}

      {/* Tier Sections */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-bg-surface animate-pulse" />
          ))}
        </div>
      ) : filteredMembers.length === 0 ? (
        <div className="rounded-2xl border border-border-default bg-bg-secondary p-10 text-center space-y-3">
          <h3 className="text-lg font-bold text-text-primary">No team members match this view</h3>
          <p className="text-sm text-text-secondary max-w-md mx-auto">
            {search
              ? "Try clearing your search query or switching tiers."
              : tab === "alumni"
              ? "Graduated student members will show up here grouped by batch year."
              : "Click Add Member to start populating this tier."}
          </p>
          {!search && (
            <button
              type="button"
              onClick={() => handleOpenCreate()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-bg-primary"
              style={{ background: "var(--gradient-teal)" }}
            >
              <Plus className="w-4 h-4" />
              Add Member
            </button>
          )}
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
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h2 className="text-lg font-display font-bold text-text-primary">{meta.label}</h2>
                    <span className="px-2 py-0.5 rounded-full text-xs font-mono bg-bg-secondary border border-border-default text-text-secondary">
                      {group.length}
                    </span>
                    <span className="text-xs text-text-muted hidden sm:inline">
                      {isPriorityTier
                        ? "Official ranks auto-order first; equal ranks can be reordered."
                        : canReorderInView
                        ? "Drag cards or use arrows to reorder."
                        : "Clear search or select a batch to reorder."}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {group.length > 0 && (
                      <button
                        type="button"
                        onClick={() => toggleSelectGroup(group)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium text-text-secondary hover:text-text-primary bg-bg-secondary border border-border-default"
                      >
                        <CheckSquare className="w-3.5 h-3.5" />
                        {allSelected ? "Deselect all" : "Select all"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleOpenCreate(tier)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold text-brand-teal bg-brand-teal/10 border border-brand-teal/25 hover:bg-brand-teal/20 transition-colors"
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
                          onDelete={handleDeleteSingle}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div className="w-full max-w-md bg-bg-secondary border border-border-default rounded-2xl p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-text-primary flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-yellow-400" />
                Move to Alumni
              </h3>
              <button
                type="button"
                onClick={() => setGraduateTargets(null)}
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
              <label className="text-xs font-medium text-text-secondary block">Batch Year</label>
              <CustomSelect
                value={graduateBatchYear}
                onChange={setGraduateBatchYear}
                options={getBatchYears().map((y) => ({ label: `Batch ${y}`, value: y }))}
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setGraduateTargets(null)}
                className="px-4 py-2 rounded-lg text-sm font-semibold text-text-secondary border border-border-default hover:text-text-primary"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingAction}
                onClick={handleConfirmGraduate}
                className="px-4 py-2 rounded-lg text-sm font-semibold bg-yellow-500 text-black hover:bg-yellow-400 disabled:opacity-50"
              >
                {savingAction ? "Moving..." : "Confirm Move"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
