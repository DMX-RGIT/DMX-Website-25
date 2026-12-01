"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Loader2, Plus, Trash2, Upload, X } from "lucide-react";
import { FaGithub, FaLinkedin } from "react-icons/fa6";
import type { TeamMember, TeamTier } from "@/types";
import {
  ACADEMIC_YEAR_OPTIONS,
  DEPARTMENT_SUGGESTIONS,
  ROLE_SUGGESTIONS_BY_TIER,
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

interface ExtraLink {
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
  const [name, setName] = useState("");
  const [tier, setTier] = useState<TeamTier>(defaultTier);
  const [role, setRole] = useState("");
  const [department, setDepartment] = useState("");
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

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    setUploading(false);
    const fallbackBatchYear = defaultBatchYear || getBatchYears()[0] || "2026";

    if (editing) {
      const normalizedTier = normalizeTierValue(editing.tier);
      const socials = editing.social_links || {};
      const others = Object.entries(socials)
        .filter(([k, v]) => k.toLowerCase() !== "linkedin" && k.toLowerCase() !== "github" && v)
        .map(([k, v]) => ({ key: k, value: v }));

      setName(editing.name || "");
      setTier(normalizedTier);
      setRole(editing.role || "");
      setDepartment(editing.department || "");
      setYear(editing.year || "");
      setFunFact(editing.fun_fact || "");
      setPhotoUrl(editing.photo_url || "");
      setLinkedinUrl(socials.linkedin || "");
      setGithubUrl(socials.github || "");
      setExtraLinks(others);
      setIsAlumni(normalizedTier === "faculty" ? false : Boolean(editing.is_alumni));
      setBatchYear(editing.batch_year || fallbackBatchYear);
    } else {
      const initialTier = defaultIsAlumni && defaultTier === "faculty" ? "core" : defaultTier;
      setName("");
      setTier(initialTier);
      setRole("");
      setDepartment(initialTier === "faculty" ? "Computer Engineering" : "");
      setYear("");
      setFunFact("");
      setPhotoUrl("");
      setLinkedinUrl("");
      setGithubUrl("");
      setExtraLinks([]);
      setIsAlumni(initialTier === "faculty" ? false : defaultIsAlumni);
      setBatchYear(fallbackBatchYear);
    }
  }, [isOpen, editing, defaultTier, defaultIsAlumni, defaultBatchYear]);

  if (!isOpen) return null;

  const isFaculty = tier === "faculty";
  const roleSuggestions = ROLE_SUGGESTIONS_BY_TIER[tier] || [];
  const rank = getCanonicalRolePriority(tier, role);
  const priorityHint = isFaculty ? FACULTY_RANK_LABELS[rank] : tier === "core" ? CORE_RANK_LABELS[rank] : undefined;

  const handleTierSelect = (nextTier: TeamTier) => {
    setTier(nextTier);
    if (nextTier === "faculty") {
      setIsAlumni(false);
      if (!department.trim()) setDepartment("Computer Engineering");
    }
  };

  const handleRolePresetClick = (preset: string) => {
    setRole(preset);
    if (tier === "faculty" && preset.toLowerCase().includes("computer engineering") && !department.trim()) {
      setDepartment("Computer Engineering");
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

    if (!name.trim()) {
      setError("Name is required.");
      return;
    }
    if (!role.trim()) {
      setError("Role is required.");
      return;
    }

    const linkedInCheck = validateLinkedInInput(linkedinUrl);
    if (!linkedInCheck.valid) {
      setError(linkedInCheck.error || "Invalid LinkedIn URL");
      return;
    }

    const socialLinks: Record<string, string> = {};
    if (linkedInCheck.normalized) {
      socialLinks.linkedin = linkedInCheck.normalized;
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
      role: role.trim(),
      department: department.trim() || null,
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/65 backdrop-blur-sm">
      <div className="w-full sm:max-w-2xl max-h-[92vh] sm:max-h-[88vh] overflow-y-auto bg-bg-secondary border border-border-default rounded-t-2xl sm:rounded-2xl p-5 sm:p-7 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-xl font-bold text-text-primary">
              {editing ? "Edit Team Member" : "Add Team Member"}
            </h2>
            <p className="text-xs text-text-secondary mt-0.5">
              {TIER_META[tier].description}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-surface transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Photo Preview & Upload */}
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
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-dashed border-border-default hover:border-brand-teal text-xs font-medium text-text-primary cursor-pointer transition-colors bg-bg-secondary">
                  {uploading ? <Loader2 className="w-4 h-4 animate-spin text-brand-teal" /> : <Upload className="w-4 h-4 text-brand-teal" />}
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
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs text-text-secondary hover:text-red-400 hover:bg-red-500/10 transition-colors"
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
            </div>
          </div>

          {/* Tier Selection */}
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
                    onClick={() => handleTierSelect(t)}
                    className={cn(
                      "px-3 py-2 rounded-lg text-xs font-semibold border transition-all text-center",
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

          {/* Name & Role */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-text-secondary block">Full Name *</label>
              <Input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isFaculty ? "e.g. Dr. Priya Sharma" : "e.g. Aarav Patel"}
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-medium text-text-secondary block">
                {isFaculty ? "Designation / Role *" : "Role / Title *"}
              </label>
              <Input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder={roleSuggestions[0] || "Enter role"}
                required
              />
            </div>
          </div>

          {/* One-click Role Presets */}
          {roleSuggestions.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-text-muted">Quick Role Presets (or type custom above)</span>
                {priorityHint && (
                  <span className="text-[11px] font-medium text-brand-teal">{priorityHint}</span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {roleSuggestions.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleRolePresetClick(preset)}
                    className={cn(
                      "px-2.5 py-1 rounded-full text-xs border transition-colors",
                      role.toLowerCase() === preset.toLowerCase()
                        ? "border-brand-teal bg-brand-teal/15 text-brand-teal font-medium"
                        : "border-border-default bg-bg-primary text-text-secondary hover:text-text-primary"
                    )}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Tier-Aware Academic / Department Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-text-secondary block">
                Academic Department
              </label>
              <Input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. Computer Engineering"
              />
              <div className="flex flex-wrap gap-1 pt-0.5">
                {DEPARTMENT_SUGGESTIONS.slice(0, 3).map((dept) => (
                  <button
                    key={dept}
                    type="button"
                    onClick={() => setDepartment(dept)}
                    className="text-[11px] px-2 py-0.5 rounded bg-bg-primary border border-border-subtle text-text-muted hover:text-text-primary"
                  >
                    {dept}
                  </button>
                ))}
              </div>
            </div>

            {!isFaculty && (
              <div className="space-y-1.5">
                <label className="text-sm font-medium text-text-secondary block">
                  Academic Year {isAlumni ? "(Optional)" : ""}
                </label>
                <CustomSelect
                  value={year}
                  onChange={setYear}
                  options={[{ label: "Not specified", value: "" }, ...ACADEMIC_YEAR_OPTIONS]}
                  placeholder="Select year (FE / SE / TE / BE)"
                />
              </div>
            )}
          </div>

          {/* Alumni Toggle + Batch Year (Hidden for Faculty) */}
          {!isFaculty && (
            <div className="p-3.5 rounded-xl bg-bg-primary/60 border border-border-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <label className="flex items-center gap-3 cursor-pointer">
                <Checkbox
                  checked={isAlumni}
                  onCheckedChange={(checked) => setIsAlumni(Boolean(checked))}
                />
                <div>
                  <span className="text-sm font-medium text-text-primary block">Alumni / Passed Out</span>
                  <span className="text-xs text-text-muted">Moves member into the Alumni tab grouped by Batch Year</span>
                </div>
              </label>

              {isAlumni && (
                <div className="w-full sm:w-44 shrink-0">
                  <CustomSelect
                    value={batchYear}
                    onChange={setBatchYear}
                    options={batchYears.map((y) => ({ label: `Batch ${y}`, value: y }))}
                  />
                </div>
              )}
            </div>
          )}

          {/* Message / Quote (Faculty) OR Fun Fact (Student) */}
          <div className="space-y-1.5">
            <label className="text-sm font-medium text-text-secondary block">
              {isFaculty ? "Message / Quote (Optional)" : "Fun Fact (Optional)"}
            </label>
            <Textarea
              value={funFact}
              onChange={(e) => setFunFact(e.target.value)}
              rows={2}
              placeholder={
                isFaculty
                  ? "Optional welcome message or quote displayed on card flip..."
                  : "Something fun or memorable about this member..."
              }
            />
          </div>

          {/* Dedicated LinkedIn & GitHub + Extra Socials */}
          <div className="space-y-3 pt-1">
            <label className="text-sm font-medium text-text-secondary block">Profiles &amp; Social Links</label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <span className="text-xs text-text-muted flex items-center gap-1.5">
                  <FaLinkedin className="w-3.5 h-3.5 text-[#0A66C2]" />
                  LinkedIn Profile (shown on card front)
                </span>
                <Input
                  type="text"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://linkedin.com/in/username"
                />
              </div>

              <div className="space-y-1">
                <span className="text-xs text-text-muted flex items-center gap-1.5">
                  <FaGithub className="w-3.5 h-3.5" />
                  GitHub URL (Optional)
                </span>
                <Input
                  type="text"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/username"
                />
              </div>
            </div>

            {extraLinks.length > 0 && (
              <div className="space-y-2 pt-1">
                {extraLinks.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <Input
                      type="text"
                      value={item.key}
                      onChange={(e) => {
                        const updated = [...extraLinks];
                        updated[idx] = { ...updated[idx], key: e.target.value };
                        setExtraLinks(updated);
                      }}
                      placeholder="Platform (e.g. website, x)"
                      className="w-1/3"
                    />
                    <Input
                      type="text"
                      value={item.value}
                      onChange={(e) => {
                        const updated = [...extraLinks];
                        updated[idx] = { ...updated[idx], value: e.target.value };
                        setExtraLinks(updated);
                      }}
                      placeholder="https://..."
                      className="flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => setExtraLinks(extraLinks.filter((_, i) => i !== idx))}
                      className="p-2 text-text-muted hover:text-red-400 transition-colors"
                      aria-label="Remove link"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={() => setExtraLinks([...extraLinks, { key: "", value: "" }])}
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-teal hover:text-brand-teal-light transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Website / Other Link
            </button>
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-4 border-t border-border-default">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-lg text-sm font-semibold text-text-secondary border border-border-default hover:text-text-primary transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="px-5 py-2.5 rounded-lg text-sm font-semibold text-bg-primary transition-all hover:opacity-90 disabled:opacity-50"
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
