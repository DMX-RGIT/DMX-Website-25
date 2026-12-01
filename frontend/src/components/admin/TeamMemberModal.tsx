"use client";

import Image from "next/image";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Loader2, Plus, Trash2, Upload, X } from "lucide-react";
import { FaGithub, FaLinkedin } from "react-icons/fa6";
import type { TeamMember, TeamTier } from "@/types";
import {
  ACADEMIC_YEAR_OPTIONS,
  DEPARTMENT_OPTIONS,
  ROLE_OPTIONS_BY_TIER,
  TIER_META,
  TIER_ORDER_LIST,
  getBatchYears,
  getCanonicalRolePriority,
  normalizeSocialUrl,
  normalizeTierValue,
  validateLinkedInInput,
} from "@/lib/team";
import { teamAdminApi, type TeamMemberPayload } from "@/lib/adminApi";
import { CustomSelect } from "@/components/shared/CustomSelect";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

const OTHER_OPTION = "__other__";

interface ExtraLink {
  id: string;
  key: string;
  value: string;
}

interface TeamMemberModalProps {
  isOpen: boolean;
  editing: TeamMember | null;
  defaultTier?: TeamTier;
  defaultIsAlumni?: boolean;
  defaultBatchYear?: string;
  onClose: () => void;
  onSaved: () => void;
}

const CORE_RANK_LABELS: Record<number, string> = {
  0: "Priority #1 (Highest in Core Team)",
  1: "Priority #2 (Below President)",
  2: "Priority #3 (Below Vice President)",
  3: "Priority #4 (Below General Secretary)",
};

const FACULTY_RANK_LABELS: Record<number, string> = {
  0: "Top Position #1 (HOD)",
  1: "Top Position #2 (DMX Convenor)",
};

function makeLinkId(): string {
  return typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `link-${Math.random().toString(36).slice(2, 10)}`;
}

export function TeamMemberModal({
  isOpen,
  editing,
  defaultTier = "core",
  defaultIsAlumni = false,
  defaultBatchYear,
  onClose,
  onSaved,
}: TeamMemberModalProps) {
  const batchYears = getBatchYears();
  const titleId = useId();
  const [name, setName] = useState("");
  const [tier, setTier] = useState<TeamTier>(defaultTier);
  const [roleChoice, setRoleChoice] = useState("");
  const [customRole, setCustomRole] = useState("");
  const [deptChoice, setDeptChoice] = useState("");
  const [customDept, setCustomDept] = useState("");
  const [year, setYear] = useState("");
  const [funFact, setFunFact] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [extraLinks, setExtraLinks] = useState<ExtraLink[]>([]);
  const [isAlumni, setIsAlumni] = useState(false);
  const [batchYear, setBatchYear] = useState(batchYears[0] || "2026");

  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [roleError, setRoleError] = useState("");
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const initialSnapshotRef = useRef<string>("");

  const buildSnapshot = useCallback(
    (fields: {
      name: string;
      tier: TeamTier;
      roleChoice: string;
      customRole: string;
      deptChoice: string;
      customDept: string;
      year: string;
      funFact: string;
      photoUrl: string;
      linkedinUrl: string;
      githubUrl: string;
      extraLinks: ExtraLink[];
      isAlumni: boolean;
      batchYear: string;
    }) =>
      JSON.stringify({
        ...fields,
        extraLinks: fields.extraLinks.map(({ key, value }) => ({ key, value })),
      }),
    []
  );

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    setRoleError("");
    setUploading(false);
    setConfirmDiscard(false);
    const fallbackBatchYear = defaultBatchYear || getBatchYears()[0] || "2026";

    if (editing) {
      const normalizedTier = normalizeTierValue(editing.tier);
      const tierRoles = ROLE_OPTIONS_BY_TIER[normalizedTier] || [];
      const existingRole = (editing.role || "").trim();
      const matchedRole = tierRoles.find((opt) => opt.toLowerCase() === existingRole.toLowerCase());

      const existingDept = (editing.department || "").trim();
      const matchedDept = DEPARTMENT_OPTIONS.find(
        (opt) => opt.toLowerCase() === existingDept.toLowerCase()
      );

      const socials = editing.social_links || {};
      const others: ExtraLink[] = Object.entries(socials)
        .filter(([k, v]) => k.toLowerCase() !== "linkedin" && k.toLowerCase() !== "github" && v)
        .map(([k, v]) => ({ id: makeLinkId(), key: k, value: v }));

      const nextState = {
        name: editing.name || "",
        tier: normalizedTier,
        roleChoice: matchedRole || (existingRole ? OTHER_OPTION : ""),
        customRole: matchedRole ? "" : existingRole,
        deptChoice: matchedDept || (existingDept ? OTHER_OPTION : ""),
        customDept: matchedDept ? "" : existingDept,
        year: editing.year || "",
        funFact: editing.fun_fact || "",
        photoUrl: editing.photo_url || "",
        linkedinUrl: socials.linkedin || "",
        githubUrl: socials.github || "",
        extraLinks: others,
        isAlumni: normalizedTier === "faculty" ? false : Boolean(editing.is_alumni),
        batchYear: editing.batch_year || fallbackBatchYear,
      };

      setName(nextState.name);
      setTier(nextState.tier);
      setRoleChoice(nextState.roleChoice);
      setCustomRole(nextState.customRole);
      setDeptChoice(nextState.deptChoice);
      setCustomDept(nextState.customDept);
      setYear(nextState.year);
      setFunFact(nextState.funFact);
      setPhotoUrl(nextState.photoUrl);
      setLinkedinUrl(nextState.linkedinUrl);
      setGithubUrl(nextState.githubUrl);
      setExtraLinks(nextState.extraLinks);
      setIsAlumni(nextState.isAlumni);
      setBatchYear(nextState.batchYear);
      initialSnapshotRef.current = buildSnapshot(nextState);
    } else {
      const initialTier = defaultIsAlumni && defaultTier === "faculty" ? "core" : defaultTier;
      const nextState = {
        name: "",
        tier: initialTier,
        roleChoice: "",
        customRole: "",
        deptChoice: "",
        customDept: "",
        year: "",
        funFact: "",
        photoUrl: "",
        linkedinUrl: "",
        githubUrl: "",
        extraLinks: [] as ExtraLink[],
        isAlumni: initialTier === "faculty" ? false : defaultIsAlumni,
        batchYear: fallbackBatchYear,
      };

      setName(nextState.name);
      setTier(nextState.tier);
      setRoleChoice(nextState.roleChoice);
      setCustomRole(nextState.customRole);
      setDeptChoice(nextState.deptChoice);
      setCustomDept(nextState.customDept);
      setYear(nextState.year);
      setFunFact(nextState.funFact);
      setPhotoUrl(nextState.photoUrl);
      setLinkedinUrl(nextState.linkedinUrl);
      setGithubUrl(nextState.githubUrl);
      setExtraLinks(nextState.extraLinks);
      setIsAlumni(nextState.isAlumni);
      setBatchYear(nextState.batchYear);
      initialSnapshotRef.current = buildSnapshot(nextState);
    }
  }, [isOpen, editing, defaultTier, defaultIsAlumni, defaultBatchYear, buildSnapshot]);

  const currentSnapshot = buildSnapshot({
    name,
    tier,
    roleChoice,
    customRole,
    deptChoice,
    customDept,
    year,
    funFact,
    photoUrl,
    linkedinUrl,
    githubUrl,
    extraLinks,
    isAlumni,
    batchYear,
  });
  const isDirty = isOpen && currentSnapshot !== initialSnapshotRef.current;

  const attemptClose = useCallback(() => {
    if (saving || uploading) return;
    if (isDirty && !confirmDiscard) {
      setConfirmDiscard(true);
      return;
    }
    onClose();
  }, [saving, uploading, isDirty, confirmDiscard, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        attemptClose();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, attemptClose]);

  if (!isOpen) return null;

  const isFaculty = tier === "faculty";
  const tierRoleList = ROLE_OPTIONS_BY_TIER[tier] || [];
  const effectiveRole = roleChoice === OTHER_OPTION ? customRole.trim() : roleChoice;
  const effectiveDepartment = deptChoice === OTHER_OPTION ? customDept.trim() : deptChoice;

  const rank = getCanonicalRolePriority(tier, effectiveRole);
  const priorityHint = effectiveRole
    ? isFaculty
      ? FACULTY_RANK_LABELS[rank]
      : tier === "core"
      ? CORE_RANK_LABELS[rank]
      : undefined
    : undefined;

  const linkedInValidation = validateLinkedInInput(linkedinUrl);
  const inlineLinkedInError =
    linkedinUrl.trim() !== "" && !linkedInValidation.valid ? linkedInValidation.error : "";

  const roleSelectOptions = [
    ...tierRoleList.map((r) => ({ label: r, value: r })),
    { label: "Other (type custom)", value: OTHER_OPTION },
  ];

  const departmentSelectOptions = [
    { label: "Not specified", value: "" },
    ...DEPARTMENT_OPTIONS.map((d) => ({ label: d, value: d })),
    { label: "Other (type custom)", value: OTHER_OPTION },
  ];

  const handleTierSelect = (nextTier: TeamTier) => {
    const prevEffectiveRole = effectiveRole;
    setTier(nextTier);
    setRoleError("");

    const nextRoles = ROLE_OPTIONS_BY_TIER[nextTier] || [];
    if (!editing && !prevEffectiveRole) {
      setRoleChoice("");
      setCustomRole("");
    } else if (prevEffectiveRole) {
      const matched = nextRoles.find(
        (opt) => opt.toLowerCase() === prevEffectiveRole.toLowerCase()
      );
      if (matched) {
        setRoleChoice(matched);
        setCustomRole("");
      } else {
        setRoleChoice(OTHER_OPTION);
        setCustomRole(prevEffectiveRole);
      }
    }

    if (nextTier === "faculty") {
      setIsAlumni(false);
    }
  };

  const handleImageUpload = async (file: File) => {
    setUploading(true);
    setError("");
    try {
      const url = await teamAdminApi.uploadPhoto(file);
      setPhotoUrl(url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to upload photo");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setRoleError("");
    setConfirmDiscard(false);

    if (!name.trim()) {
      setError("Full name is required.");
      return;
    }
    if (!effectiveRole) {
      setRoleError("Select a role or enter a custom title.");
      return;
    }

    if (!linkedInValidation.valid) {
      setError(linkedInValidation.error || "Invalid LinkedIn URL");
      return;
    }

    const socialLinks: Record<string, string> = {};
    if (linkedInValidation.normalized) {
      socialLinks.linkedin = linkedInValidation.normalized;
    }
    if (githubUrl.trim()) {
      socialLinks.github = normalizeSocialUrl(githubUrl);
    }
    for (const extra of extraLinks) {
      const k = extra.key.trim().toLowerCase();
      const v = extra.value.trim();
      if (k && v) {
        if (k === "linkedin") {
          const check = validateLinkedInInput(v);
          if (!check.valid) {
            setError(check.error || "Invalid LinkedIn URL");
            return;
          }
          socialLinks.linkedin = check.normalized;
        } else {
          socialLinks[k] = normalizeSocialUrl(v);
        }
      }
    }

    const payload: TeamMemberPayload = {
      name: name.trim(),
      role: effectiveRole,
      department: effectiveDepartment || null,
      tier,
      year: isFaculty ? null : year.trim() || null,
      photo_url: photoUrl.trim() || null,
      fun_fact: funFact.trim() || null,
      social_links: socialLinks,
      display_order: editing ? editing.display_order : null,
      is_alumni: isFaculty ? false : isAlumni,
      batch_year: !isFaculty && isAlumni ? batchYear : null,
    };

    setSaving(true);
    try {
      if (editing) {
        await teamAdminApi.update(editing.id, payload);
      } else {
        await teamAdminApi.create(payload);
      }
      onSaved();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save member");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/70 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) attemptClose();
      }}
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] sm:max-h-[88vh] overflow-y-auto bg-bg-secondary border border-border-default rounded-t-2xl sm:rounded-2xl p-5 sm:p-7 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 id={titleId} className="text-xl font-bold text-text-primary">
              {editing ? "Edit Team Member" : "Add Team Member"}
            </h2>
            <p className="text-xs text-text-secondary mt-0.5">{TIER_META[tier].description}</p>
          </div>
          <button
            type="button"
            onClick={attemptClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-surface transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {confirmDiscard && (
          <div className="mb-4 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span className="text-xs sm:text-sm text-amber-300 font-medium">
              Discard unsaved changes to this member?
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmDiscard(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-border-default text-text-primary hover:bg-bg-surface"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-red-500/20 text-red-300 border border-red-500/30 hover:bg-red-500/30"
              >
                Discard Draft
              </button>
            </div>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/25 text-red-400 text-sm"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* 1. Photo & Tier */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              1. Photo &amp; Tier
            </h3>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-bg-primary/60 border border-border-subtle">
              <div className="w-20 h-20 rounded-xl overflow-hidden bg-bg-surface border border-border-default shrink-0 flex items-center justify-center mx-auto sm:mx-0">
                {photoUrl ? (
                  <Image
                    src={photoUrl}
                    alt={name || "Preview"}
                    width={80}
                    height={80}
                    className="w-full h-full object-cover object-[center_15%]"
                    unoptimized
                  />
                ) : (
                  <span className="text-2xl font-display font-bold text-brand-teal/50">
                    {name ? name.charAt(0).toUpperCase() : "?"}
                  </span>
                )}
              </div>

              <div className="flex-1 space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-2 min-h-[38px] px-3.5 py-2 rounded-lg border border-dashed border-border-default hover:border-brand-teal text-xs font-medium text-text-primary cursor-pointer transition-colors bg-bg-secondary">
                    {uploading ? (
                      <Loader2 className="w-4 h-4 animate-spin text-brand-teal" />
                    ) : (
                      <Upload className="w-4 h-4 text-brand-teal" />
                    )}
                    {uploading ? "Uploading..." : photoUrl ? "Change Photo" : "Upload Photo"}
                    <input
                      type="file"
                      accept="image/*"
                      disabled={uploading}
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (file) handleImageUpload(file);
                      }}
                    />
                  </label>

                  {photoUrl && (
                    <button
                      type="button"
                      onClick={() => setPhotoUrl("")}
                      className="inline-flex items-center gap-1 min-h-[38px] px-2.5 py-2 rounded-lg text-xs text-text-secondary hover:text-red-400 hover:bg-red-500/10 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Remove
                    </button>
                  )}
                </div>

                <Input
                  type="url"
                  value={photoUrl}
                  onChange={(e) => setPhotoUrl(e.target.value)}
                  placeholder="Or paste image URL (https://...)"
                  className="h-9 text-xs"
                />
                <p className="text-[11px] text-text-muted">
                  Portrait headshots crop best with the face near the top third (JPG, PNG, WEBP, HEIC).
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-text-secondary block">Tier</label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {TIER_ORDER_LIST.map((t) => {
                  const disabled = isAlumni && t === "faculty";
                  const active = tier === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      disabled={disabled}
                      aria-pressed={active}
                      onClick={() => handleTierSelect(t)}
                      className={cn(
                        "min-h-[38px] px-3 py-2 rounded-lg text-xs font-semibold border transition-all text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal",
                        active
                          ? "border-brand-teal bg-brand-teal/15 text-brand-teal"
                          : "border-border-default bg-bg-primary text-text-secondary hover:text-text-primary hover:border-brand-navy-light",
                        disabled && "opacity-40 cursor-not-allowed"
                      )}
                    >
                      {TIER_META[t].shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 2. Role & Academic Info */}
          <div className="space-y-4 pt-2 border-t border-border-subtle">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              2. Role &amp; Academic Details
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <div className="space-y-1.5">
                <label htmlFor="member-full-name" className="text-sm font-medium text-text-secondary block">
                  Full Name *
                </label>
                <Input
                  id="member-full-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isFaculty ? "e.g. Dr. Priya Sharma" : "e.g. Aarav Patel"}
                  required
                  className="h-12"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-text-secondary block">
                    {isFaculty ? "Designation / Role *" : "Role / Title *"}
                  </span>
                  {priorityHint && (
                    <span className="text-[11px] font-medium text-brand-teal">{priorityHint}</span>
                  )}
                </div>

                <CustomSelect
                  value={roleChoice}
                  onChange={(val) => {
                    setRoleChoice(val);
                    setRoleError("");
                    if (val !== OTHER_OPTION) setCustomRole("");
                  }}
                  options={roleSelectOptions}
                  placeholder="Select role..."
                  ariaLabel="Select team role"
                  invalid={Boolean(roleError)}
                  required
                />

                {roleChoice === OTHER_OPTION && (
                  <Input
                    type="text"
                    value={customRole}
                    onChange={(e) => {
                      setCustomRole(e.target.value);
                      setRoleError("");
                    }}
                    placeholder="Type custom role..."
                    aria-label="Custom role title"
                    required
                    className="h-10"
                  />
                )}

                {roleError && <p className="text-xs text-red-400">{roleError}</p>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
              <div className="space-y-2">
                <span className="text-sm font-medium text-text-secondary block">Department</span>
                <CustomSelect
                  value={deptChoice}
                  onChange={(val) => {
                    setDeptChoice(val);
                    if (val !== OTHER_OPTION) setCustomDept("");
                  }}
                  options={departmentSelectOptions}
                  placeholder="Select department..."
                  ariaLabel="Select department"
                />
                {deptChoice === OTHER_OPTION && (
                  <Input
                    type="text"
                    value={customDept}
                    onChange={(e) => setCustomDept(e.target.value)}
                    placeholder="Type department (e.g. COMPS)"
                    aria-label="Custom department"
                    className="h-10"
                  />
                )}
              </div>

              {!isFaculty && (
                <div className="space-y-2">
                  <span className="text-sm font-medium text-text-secondary block">
                    Academic Year {isAlumni ? "(Optional)" : ""}
                  </span>
                  <CustomSelect
                    value={year}
                    onChange={setYear}
                    options={[{ label: "Not specified", value: "" }, ...ACADEMIC_YEAR_OPTIONS]}
                    placeholder="Select year (FE / SE / TE / BE)"
                    ariaLabel="Select academic year"
                  />
                </div>
              )}
            </div>

            {!isFaculty && (
              <div className="p-3.5 rounded-xl bg-bg-primary/60 border border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <label className="flex items-center gap-3 cursor-pointer">
                  <Checkbox
                    checked={isAlumni}
                    onCheckedChange={(checked) => setIsAlumni(Boolean(checked))}
                  />
                  <div>
                    <span className="text-sm font-medium text-text-primary block">
                      Alumni / Passed Out
                    </span>
                    <span className="text-xs text-text-muted">
                      Moves member to the public Alumni tab grouped by Batch Year
                    </span>
                  </div>
                </label>

                {isAlumni && (
                  <div className="w-full sm:w-44 shrink-0">
                    <CustomSelect
                      value={batchYear}
                      onChange={setBatchYear}
                      ariaLabel="Select graduation batch year"
                      options={batchYears.map((y) => ({ label: `Batch ${y}`, value: y }))}
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. Bio & Social Links */}
          <div className="space-y-4 pt-2 border-t border-border-subtle">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              3. Bio &amp; Social Profiles
            </h3>

            <div className="space-y-1.5">
              <label htmlFor="member-fun-fact" className="text-sm font-medium text-text-secondary block">
                {isFaculty ? "Message / Quote (Optional)" : "Fun Fact (Optional)"}
              </label>
              <Textarea
                id="member-fun-fact"
                value={funFact}
                onChange={(e) => setFunFact(e.target.value)}
                rows={2}
                placeholder={
                  isFaculty
                    ? "Optional welcome message or quote displayed on card details..."
                    : "Something fun or memorable about this member..."
                }
              />
            </div>

            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="member-linkedin"
                    className="text-xs text-text-muted flex items-center gap-1.5"
                  >
                    <FaLinkedin className="w-3.5 h-3.5 text-[#0A66C2]" />
                    LinkedIn Profile (shown on card front)
                  </label>
                  <Input
                    id="member-linkedin"
                    type="text"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    placeholder="https://linkedin.com/in/username"
                    aria-invalid={Boolean(inlineLinkedInError)}
                  />
                  {inlineLinkedInError && (
                    <p className="text-xs text-red-400">{inlineLinkedInError}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="member-github"
                    className="text-xs text-text-muted flex items-center gap-1.5"
                  >
                    <FaGithub className="w-3.5 h-3.5" />
                    GitHub URL (Optional)
                  </label>
                  <Input
                    id="member-github"
                    type="text"
                    value={githubUrl}
                    onChange={(e) => setGithubUrl(e.target.value)}
                    placeholder="https://github.com/username"
                  />
                </div>
              </div>

              {extraLinks.length > 0 && (
                <div className="space-y-2 pt-1">
                  {extraLinks.map((item) => (
                    <div key={item.id} className="flex items-center gap-2">
                      <Input
                        type="text"
                        value={item.key}
                        onChange={(e) =>
                          setExtraLinks((prev) =>
                            prev.map((row) =>
                              row.id === item.id ? { ...row, key: e.target.value } : row
                            )
                          )
                        }
                        placeholder="Platform (x, website)"
                        aria-label="Social link platform"
                        className="w-1/3"
                      />
                      <Input
                        type="text"
                        value={item.value}
                        onChange={(e) =>
                          setExtraLinks((prev) =>
                            prev.map((row) =>
                              row.id === item.id ? { ...row, value: e.target.value } : row
                            )
                          )
                        }
                        placeholder="https://..."
                        aria-label="Social link URL"
                        className="flex-1"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setExtraLinks((prev) => prev.filter((row) => row.id !== item.id))
                        }
                        className="min-h-[36px] min-w-[36px] flex items-center justify-center text-text-muted hover:text-red-400 transition-colors"
                        aria-label="Remove link"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setExtraLinks((prev) => [...prev, { id: makeLinkId(), key: "", value: "" }])
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-teal hover:text-brand-teal-light transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Website / Other Link
                </button>
                <span className="text-[11px] text-text-muted">
                  Keys like <code>x</code>, <code>twitter</code>, or <code>website</code> get matching icons.
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-4 border-t border-border-default">
            <button
              type="button"
              onClick={attemptClose}
              className="min-h-[42px] px-5 py-2.5 rounded-lg text-sm font-semibold text-text-secondary border border-border-default hover:text-text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="min-h-[42px] px-5 py-2.5 rounded-lg text-sm font-semibold text-bg-primary transition-opacity hover:opacity-90 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
              style={{ background: "var(--gradient-teal)" }}
            >
              {saving ? "Saving..." : editing ? "Save Changes" : "Add Member"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
