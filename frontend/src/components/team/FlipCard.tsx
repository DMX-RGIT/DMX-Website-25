"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Globe, Maximize2, RotateCw } from "lucide-react";
import { FaGithub, FaLinkedin, FaXTwitter } from "react-icons/fa6";
import type { TeamMember } from "@/types";
import {
  getLinkedInUrl,
  getOptimizedTeamPhotoUrl,
  normalizeSocialUrl,
  normalizeTierValue,
} from "@/lib/team";
import { cn } from "@/lib/utils";

interface MemberCardProps {
  member: TeamMember;
  index: number;
  variant?: "default" | "featured" | "faculty";
  onImageClick?: () => void;
}

export function FlipCard({ member, index, variant = "default", onImageClick }: MemberCardProps) {
  const [isFlipped, setIsFlipped] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  const tier = normalizeTierValue(member.tier);
  const isFaculty = variant === "faculty" || tier === "faculty";
  const isFeatured = variant === "featured";

  const linkedInUrl = getLinkedInUrl(member);
  const photoSrc = getOptimizedTeamPhotoUrl(member.photo_url);
  const bypassImageOptimizer =
    photoSrc.includes("res.cloudinary.com") || photoSrc.startsWith("http://");

  const visibleSocials = member.social_links
    ? Object.entries(member.social_links)
        .filter(([, url]) => typeof url === "string" && url.trim() !== "")
        .map(([key, url]) => [key, normalizeSocialUrl(url)] as const)
    : [];

  const nonLinkedInSocials = visibleSocials.filter(([key]) => key.toLowerCase() !== "linkedin");
  const hasMessageOrFact = Boolean(member.fun_fact && member.fun_fact.trim() !== "");
  const canFlip = !isFaculty || hasMessageOrFact || nonLinkedInSocials.length > 0;

  const getSocialIcon = (key: string, url: string) => {
    const k = key.toLowerCase();
    const u = url.toLowerCase();
    if (k === "github" || u.includes("github.com")) return <FaGithub className="w-4 h-4" />;
    if (k === "linkedin" || u.includes("linkedin.com")) return <FaLinkedin className="w-4 h-4" />;
    if (k === "twitter" || k === "x" || u.includes("twitter.com") || u.includes("x.com")) {
      return <FaXTwitter className="w-4 h-4" />;
    }
    return <Globe className="w-4 h-4" />;
  };

  const metadataLine = isFaculty
    ? member.department?.trim() || ""
    : [
        member.year?.trim() || "",
        member.department?.trim() || "",
        member.is_alumni && member.batch_year ? `Batch ${member.batch_year}` : "",
      ]
        .filter(Boolean)
        .join(" · ");

  const handleToggleFlip = () => {
    if (!canFlip) return;
    setIsFlipped((prev) => !prev);
  };

  const frontTabIndex = isFlipped ? -1 : 0;
  const backTabIndex = isFlipped ? 0 : -1;

  return (
    <motion.div
      className={cn(
        "relative w-full select-none",
        isFeatured ? "h-[390px] sm:h-[420px]" : "h-[380px] sm:h-[400px]"
      )}
      style={{ perspective: "1000px" }}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.4, delay: (index % 4) * 0.06 }}
      onPointerEnter={(e) => {
        if (
          canFlip &&
          e.pointerType === "mouse" &&
          !(e.target as HTMLElement).closest("[data-card-actions], a, button")
        ) {
          setIsFlipped(true);
        }
      }}
      onPointerLeave={(e) => {
        if (canFlip && e.pointerType === "mouse") setIsFlipped(false);
      }}
      onClick={handleToggleFlip}
    >
      <div
        className={cn(
          "w-full h-full relative [transform-style:preserve-3d]",
          prefersReducedMotion ? "transition-none" : "transition-transform duration-700"
        )}
        style={isFlipped ? { transform: "rotateY(180deg)" } : undefined}
      >
        {/* ── Front ── */}
        <div
          aria-hidden={isFlipped}
          {...(isFlipped ? { inert: true } : {})}
          className={cn(
            "absolute inset-0 w-full h-full [backface-visibility:hidden] bg-bg-secondary transition-colors duration-300 rounded-xl overflow-hidden border",
            isFeatured
              ? "border-brand-teal/55 shadow-[0_14px_34px_-8px_rgba(52,217,166,0.22)]"
              : isFaculty
              ? "border-brand-navy-light/50 shadow-[0_12px_30px_-8px_rgba(30,58,138,0.28)]"
              : "border-border-default shadow-[0_12px_28px_-10px_rgba(0,0,0,0.45)] hover:border-brand-navy-light/50",
            isFlipped ? "pointer-events-none" : "pointer-events-auto"
          )}
          style={{ WebkitBackfaceVisibility: "hidden" }}
        >
          {photoSrc ? (
            <Image
              src={photoSrc}
              alt={`${member.name} — ${member.role}`}
              fill
              unoptimized={bypassImageOptimizer}
              className="absolute inset-0 w-full h-full object-cover object-[center_15%] pointer-events-none"
              sizes="(max-width: 640px) 640px, (max-width: 1024px) 512px, 480px"
              draggable={false}
            />
          ) : (
            <div className="absolute inset-0 bg-brand-navy/15 flex items-center justify-center text-6xl font-display font-bold text-brand-teal/40">
              {member.name.charAt(0).toUpperCase()}
            </div>
          )}

          {/* Top accent bar for featured / faculty cards */}
          {(isFeatured || isFaculty) && (
            <div
              className="absolute top-0 inset-x-0 h-1 z-20 pointer-events-none"
              style={{ background: isFeatured ? "var(--gradient-teal)" : "var(--gradient-brand)" }}
            />
          )}

          {/* Top badge & accessible flip toggle */}
          <div className="absolute top-3 inset-x-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
            {isFaculty ? (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-bg-primary/85 text-brand-teal-light border border-brand-navy-light/40">
                Faculty
              </span>
            ) : (
              <span />
            )}

            {canFlip && (
              <button
                type="button"
                tabIndex={frontTabIndex}
                onClick={(e) => {
                  e.stopPropagation();
                  setIsFlipped(true);
                }}
                onMouseDown={(e) => e.stopPropagation()}
                aria-label={`Show details for ${member.name}`}
                className="pointer-events-auto relative inline-flex items-center gap-1.5 min-h-[32px] px-2.5 py-1 rounded-full text-[11px] font-medium bg-black/60 hover:bg-black/80 text-white/90 border border-white/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal after:absolute after:-inset-1.5"
              >
                <RotateCw className="w-3 h-3" />
                <span>Details</span>
              </button>
            )}
          </div>

          {/* Gradient Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-transparent pointer-events-none" />

          {/* Name, Role & Front Action Bar */}
          <div className="absolute inset-x-0 bottom-0 p-5 flex flex-col items-center text-center z-10">
            <h3 className="text-xl sm:text-2xl font-bold text-white mb-1 tracking-wide leading-tight pointer-events-none">
              {member.name}
            </h3>
            <p className="text-brand-teal-light text-sm font-semibold pointer-events-none">{member.role}</p>

            {isFaculty && member.department?.trim() && (
              <p className="text-xs text-white/80 mt-1 pointer-events-none">{member.department.trim()}</p>
            )}

            {!isFaculty && member.is_alumni && member.batch_year && (
              <p className="text-xs text-white/75 mt-1 pointer-events-none">
                Batch {member.batch_year}
              </p>
            )}

            {(linkedInUrl || (!canFlip && member.photo_url && onImageClick)) && (
              <div
                data-card-actions="true"
                className="mt-3.5 flex items-center justify-center gap-2"
              >
                {linkedInUrl && (
                  <Link
                    href={linkedInUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    tabIndex={frontTabIndex}
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    aria-label={`${member.name} on LinkedIn`}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-medium bg-white/15 hover:bg-[#0A66C2] text-white border border-white/25 hover:border-[#0A66C2] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                  >
                    <FaLinkedin className="w-3.5 h-3.5" />
                    <span>LinkedIn</span>
                  </Link>
                )}

                {!canFlip && member.photo_url && onImageClick && (
                  <button
                    type="button"
                    tabIndex={frontTabIndex}
                    onClick={(e) => {
                      e.stopPropagation();
                      onImageClick();
                    }}
                    onMouseDown={(e) => e.stopPropagation()}
                    className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-full bg-white/15 hover:bg-brand-teal/25 text-white border border-white/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                    aria-label={`View full photo of ${member.name}`}
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* ── Back ── */}
        {canFlip && (
          <div
            aria-hidden={!isFlipped}
            {...(!isFlipped ? { inert: true } : {})}
            className={cn(
              "absolute inset-0 w-full h-full [backface-visibility:hidden] [transform:rotateY(180deg)] flex flex-col items-center text-center border transition-colors duration-300 rounded-xl bg-bg-secondary shadow-[0_14px_32px_-8px_rgba(0,0,0,0.5)] overflow-hidden",
              isFeatured ? "border-brand-teal/45" : "border-border-default",
              isFlipped ? "pointer-events-auto" : "pointer-events-none"
            )}
            style={{ WebkitBackfaceVisibility: "hidden" }}
          >
            <div className="flex-1 flex flex-col items-center justify-center w-full p-5 sm:p-6 overflow-hidden">
              <h3 className="text-lg sm:text-xl font-bold text-text-primary mb-1">{member.name}</h3>
              <p className="text-brand-teal-light text-sm font-semibold mb-3">{member.role}</p>

              {metadataLine && (
                <p className="text-xs text-text-muted uppercase tracking-wider border-b border-border-subtle pb-3 mb-4 w-full">
                  {metadataLine}
                </p>
              )}

              {hasMessageOrFact ? (
                <p className="text-sm text-text-secondary line-clamp-5 leading-relaxed px-2">
                  {member.fun_fact}
                </p>
              ) : (
                <p className="text-sm text-text-muted mb-2 mt-1">
                  {isFaculty ? "DMX Faculty Leadership" : "Member of the DMX committee."}
                </p>
              )}
            </div>

            {/* Bottom bar: socials + full image + flip back */}
            <div className="w-full border-t border-border-subtle px-4 py-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                {visibleSocials.map(([key, url]) => (
                  <Link
                    key={key}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    tabIndex={backTabIndex}
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    aria-label={`${member.name} on ${key}`}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center bg-bg-surface hover:bg-brand-navy hover:text-brand-teal rounded-full text-text-secondary transition-colors border border-border-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                  >
                    {getSocialIcon(key, url)}
                  </Link>
                ))}
              </div>

              <div className="flex items-center gap-2">
                {member.photo_url && onImageClick && (
                  <button
                    type="button"
                    tabIndex={backTabIndex}
                    onClick={(e) => {
                      e.stopPropagation();
                      onImageClick();
                    }}
                    onMouseDown={(e) => e.stopPropagation()}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center bg-bg-surface hover:bg-brand-teal/20 hover:text-brand-teal rounded-full text-text-secondary transition-colors border border-border-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                    aria-label={`View full photo of ${member.name}`}
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  tabIndex={backTabIndex}
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsFlipped(false);
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center bg-bg-surface hover:bg-bg-elevated rounded-full text-text-secondary border border-border-subtle transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
                  aria-label={`Flip ${member.name} card back`}
                >
                  <RotateCw className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}
