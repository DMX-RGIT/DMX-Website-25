"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  GraduationCap,
  GripVertical,
  Lock,
  MoreVertical,
  Pencil,
  Trash2,
  Undo2,
} from "lucide-react";
import { FaGithub, FaLinkedin } from "react-icons/fa6";
import type { TeamMember } from "@/types";
import {
  getLinkedInUrl,
  getOptimizedTeamPhotoUrl,
  hasLockedRolePriority,
  normalizeSocialUrl,
  normalizeTierValue,
} from "@/lib/team";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

interface TeamMemberRowProps {
  member: TeamMember;
  selected: boolean;
  canMoveUp: boolean;
  canMoveDown: boolean;
  isDragging: boolean;
  isDropTarget: boolean;
  canDrag: boolean;
  onToggleSelect: (id: string) => void;
  onMove: (direction: -1 | 1) => void;
  onEdit: (member: TeamMember) => void;
  onGraduate: (member: TeamMember) => void;
  onRestore: (member: TeamMember) => void;
  onDelete: (member: TeamMember) => void;
  onDragStart: () => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: () => void;
  onDragEnd: () => void;
}

export function TeamMemberRow({
  member,
  selected,
  canMoveUp,
  canMoveDown,
  isDragging,
  isDropTarget,
  canDrag,
  onToggleSelect,
  onMove,
  onEdit,
  onGraduate,
  onRestore,
  onDelete,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
}: TeamMemberRowProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const tier = normalizeTierValue(member.tier);
  const isFaculty = tier === "faculty";
  const linkedInUrl = getLinkedInUrl(member);
  const githubUrl = member.social_links?.github
    ? normalizeSocialUrl(member.social_links.github)
    : null;
  const fixedPriority = hasLockedRolePriority(member) && !canMoveUp && !canMoveDown;
  const photoSrc = getOptimizedTeamPhotoUrl(member.photo_url);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [menuOpen]);

  return (
    <div
      draggable={canDrag}
      onDragStart={canDrag ? onDragStart : undefined}
      onDragOver={canDrag ? onDragOver : undefined}
      onDrop={canDrag ? onDrop : undefined}
      onDragEnd={canDrag ? onDragEnd : undefined}
      className={cn(
        "rounded-xl border bg-bg-secondary p-3.5 sm:p-4 transition-colors",
        selected
          ? "border-brand-teal/60 bg-brand-teal/5"
          : "border-border-default hover:border-brand-navy-light/50",
        isDragging && "opacity-50 scale-[0.99]",
        isDropTarget && "border-brand-teal ring-1 ring-brand-teal/40"
      )}
    >
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
        {/* Left: Checkbox + Reorder Handle + Avatar + Details */}
        <div className="flex items-start sm:items-center gap-3 flex-1 min-w-0">
          <div className="pt-1 sm:pt-0">
            <Checkbox
              checked={selected}
              onCheckedChange={() => onToggleSelect(member.id)}
              aria-label={`Select ${member.name}`}
            />
          </div>

          <div
            className={cn(
              "hidden sm:flex items-center justify-center w-6 h-8 shrink-0 text-text-muted",
              canDrag ? "cursor-grab active:cursor-grabbing hover:text-text-primary" : "opacity-50"
            )}
            title={
              fixedPriority
                ? "Auto-ranked by official committee precedence"
                : canDrag
                ? "Drag to reorder"
                : "Order within rank"
            }
          >
            {fixedPriority ? <Lock className="w-3.5 h-3.5" /> : <GripVertical className="w-4 h-4" />}
          </div>

          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl overflow-hidden bg-bg-surface border border-border-default shrink-0 flex items-center justify-center">
            {photoSrc ? (
              <Image
                src={photoSrc}
                alt={member.name}
                width={48}
                height={48}
                className="w-full h-full object-cover object-[center_15%]"
                unoptimized
              />
            ) : (
              <span className="text-base font-display font-bold text-brand-teal/60">
                {member.name.charAt(0).toUpperCase()}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-text-primary truncate">
                {member.name}
              </h3>
              {fixedPriority && (
                <span
                  title="Position automatically sorted by official committee precedence"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-brand-navy/20 text-brand-teal-light border border-brand-navy-light/30"
                >
                  <Lock className="w-2.5 h-2.5" />
                  Auto-ranked
                </span>
              )}
            </div>

            <p className="text-xs sm:text-sm font-medium text-brand-teal-light truncate">
              {member.role}
            </p>

            <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
              {member.department && (
                <span className="px-2 py-0.5 rounded-md text-[11px] bg-bg-surface border border-border-subtle text-text-secondary">
                  {member.department}
                </span>
              )}
              {!isFaculty && member.year && (
                <span className="px-2 py-0.5 rounded-md text-[11px] bg-bg-surface border border-border-subtle text-text-secondary">
                  {member.year}
                </span>
              )}
              {member.is_alumni && (
                <span className="px-2 py-0.5 rounded-md text-[11px] bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 font-medium">
                  Batch {member.batch_year || "Unset"}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: LinkedIn Status + Reorder Arrows + Edit + Overflow Menu */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 pt-2 sm:pt-0 border-t sm:border-t-0 border-border-subtle">
          <div className="flex items-center gap-1.5">
            {linkedInUrl ? (
              <Link
                href={linkedInUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1 rounded-full text-xs font-medium bg-[#0A66C2]/15 text-[#60A5FA] border border-[#0A66C2]/30 hover:bg-[#0A66C2]/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
              >
                <FaLinkedin className="w-3.5 h-3.5" />
                <span>LinkedIn</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => onEdit(member)}
                className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1 rounded-full text-xs font-medium bg-amber-500/10 text-amber-400 border border-amber-500/25 hover:bg-amber-500/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
              >
                <FaLinkedin className="w-3 h-3" />
                <span>+ LinkedIn</span>
              </button>
            )}

            {githubUrl && (
              <Link
                href={githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full bg-bg-surface border border-border-subtle text-text-secondary hover:text-text-primary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                title="Open GitHub"
                aria-label={`${member.name} GitHub`}
              >
                <FaGithub className="w-3.5 h-3.5" />
              </Link>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {(canMoveUp || canMoveDown) && (
              <div className="flex items-center gap-0.5 bg-bg-primary rounded-lg border border-border-subtle p-0.5">
                <button
                  type="button"
                  disabled={!canMoveUp}
                  onClick={() => onMove(-1)}
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md text-text-secondary hover:text-brand-teal hover:bg-bg-surface disabled:opacity-30 disabled:pointer-events-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                  title="Move up"
                  aria-label={`Move ${member.name} up`}
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={!canMoveDown}
                  onClick={() => onMove(1)}
                  className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-md text-text-secondary hover:text-brand-teal hover:bg-bg-surface disabled:opacity-30 disabled:pointer-events-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                  title="Move down"
                  aria-label={`Move ${member.name} down`}
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => onEdit(member)}
              className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium text-text-secondary hover:text-brand-teal bg-bg-surface/70 hover:bg-brand-teal/10 border border-border-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
              aria-label={`Edit ${member.name}`}
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>

            <div className="relative" ref={menuRef}>
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={`More actions for ${member.name}`}
                onClick={() => setMenuOpen((prev) => !prev)}
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-text-secondary hover:text-text-primary bg-bg-surface/70 hover:bg-bg-surface border border-border-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
              >
                <MoreVertical className="w-4 h-4" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-1.5 w-48 rounded-xl border border-border-default bg-bg-secondary p-1.5 shadow-2xl z-30"
                >
                  {!isFaculty && !member.is_alumni && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onGraduate(member);
                      }}
                      className="flex w-full items-center gap-2.5 min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium text-text-primary hover:bg-yellow-500/10 hover:text-yellow-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                    >
                      <GraduationCap className="w-4 h-4" />
                      Move to Alumni
                    </button>
                  )}

                  {member.is_alumni && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false);
                        onRestore(member);
                      }}
                      className="flex w-full items-center gap-2.5 min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium text-text-primary hover:bg-green-500/10 hover:text-green-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                    >
                      <Undo2 className="w-4 h-4" />
                      Restore to Current
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      onDelete(member);
                    }}
                    className="flex w-full items-center gap-2.5 min-h-[40px] px-3 py-2 rounded-lg text-xs font-medium text-red-400 hover:bg-red-500/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete Member
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
