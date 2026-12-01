"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { motion } from "framer-motion";
import { Award, Globe, Maximize2, RotateCw } from "lucide-react";
import { FaGithub, FaLinkedin, FaXTwitter } from "react-icons/fa6";
import type { TeamMember } from "@/types";
import { getLinkedInUrl, normalizeSocialUrl, normalizeTierValue } from "@/lib/team";
import { cn } from "@/lib/utils";

interface MemberCardProps {
  member: TeamMember;
  index: number;
  variant?: "default" | "featured" | "faculty";
  onImageClick?: () => void;
}

export function FlipCard({ member, index, variant = "default", onImageClick }: MemberCardProps) {
  const [isFlipped, setIsFlipped] = useState(false);

  const tier = normalizeTierValue(member.tier);
  const isFaculty = variant === "faculty" || tier === "faculty";
  const isFeatured = variant === "featured";

  const linkedInUrl = getLinkedInUrl(member);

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
    : [member.year ? `${member.year} Year` : "", member.department?.trim() || ""]
        .filter(Boolean)
        .join(" · ");

  const handleToggleFlip = () => {
    if (!canFlip) return;
    setIsFlipped((prev) => !prev);
  };

  return (
    <motion.div
      className={cn(
        "relative w-full select-none",
        isFeatured ? "h-[390px] sm:h-[420px]" : "h-[360px] sm:h-[390px]"
      )}
      style={{ perspective: "1000px" }}
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ duration: 0.45, delay: (index % 4) * 0.08 }}
      onPointerEnter={(e) => {
        if (
          canFlip &&
          e.pointerType === "mouse" &&
          !(e.target as HTMLElement).closest("a, button")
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
        className="w-full h-full relative transition-transform duration-700 [transform-style:preserve-3d]"
        style={{ transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)" }}
      >
        {/* ── Front ── */}
        <div
          className={cn(
            "absolute inset-0 w-full h-full [backface-visibility:hidden] glass-card transition-all duration-300 rounded-xl overflow-hidden shadow-lg border",
            isFeatured
              ? "border-brand-teal/50 shadow-[0_0_28px_rgba(52,217,166,0.16)]"
              : isFaculty
              ? "border-brand-navy-light/40 shadow-[0_0_24px_rgba(30,58,138,0.18)]"
              : "border-border-default",
            isFlipped ? "pointer-events-none" : "pointer-events-auto"
          )}
          style={{ WebkitBackfaceVisibility: "hidden" }}
        >
          {member.photo_url ? (
            <Image
              src={member.photo_url}
              alt={member.name}
              fill
              unoptimized={member.photo_url.startsWith("http://")}
              className="absolute inset-0 w-full h-full object-cover object-[center_15%] pointer-events-none"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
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

          {/* Top badges / accessible flip button */}
          <div className="absolute top-3 inset-x-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
            {isFeatured ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-bg-primary/80 backdrop-blur-md text-brand-teal border border-brand-teal/40">
                <Award className="w-3 h-3" />
                President
              </span>
            ) : isFaculty ? (
              <span className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold bg-bg-primary/80 backdrop-blur-md text-brand-teal-light border border-brand-navy-light/40">
                Faculty
              </span>
            ) : (
              <span />
            )}

            {canFlip && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsFlipped(true);
                }}
                onMouseDown={(e) => e.stopPropagation()}
                aria-label={`View details for ${member.name}`}
                className="pointer-events-auto inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-medium bg-black/50 backdrop-blur-md text-white/85 border border-white/15 md:opacity-0 md:focus-visible:opacity-100 transition-opacity"
              >
                <RotateCw className="w-3 h-3" />
                <span className="md:sr-only">Tap</span>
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
              <p className="text-xs text-white/75 mt-1 pointer-events-none">{member.department.trim()}</p>
            )}

            {(linkedInUrl || (!canFlip && member.photo_url && onImageClick)) && (
              <div className="mt-3.5 flex items-center justify-center gap-2">
                {linkedInUrl && (
                  <Link
                    href={linkedInUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    onPointerEnter={(e) => e.stopPropagation()}
                    aria-label={`${member.name} on LinkedIn`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-white/10 hover:bg-[#0A66C2] text-white backdrop-blur-md border border-white/20 hover:border-[#0A66C2] transition-all"
                  >
                    <FaLinkedin className="w-3.5 h-3.5" />
                    <span>LinkedIn</span>
                  </Link>
                )}

                {!canFlip && member.photo_url && onImageClick && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onImageClick();
                    }}
                    onMouseDown={(e) => e.stopPropagation()}
                    className="p-2 rounded-full bg-white/10 hover:bg-brand-teal/25 text-white backdrop-blur-md border border-white/20 transition-all"
                    aria-label="View full image"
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
            className={cn(
              "absolute inset-0 w-full h-full [backface-visibility:hidden] [transform:rotateY(180deg)] glass-card flex flex-col items-center text-center border transition-all duration-300 rounded-xl bg-bg-secondary/95 backdrop-blur-xl shadow-lg overflow-hidden",
              isFeatured ? "border-brand-teal/40" : "border-border-default",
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
                <div className="mb-2 relative w-full px-4">
                  <span className="text-brand-teal/20 absolute -top-4 left-0 text-4xl font-serif select-none">&ldquo;</span>
                  <p className="text-sm text-text-secondary italic line-clamp-5 relative z-10 leading-relaxed">
                    {member.fun_fact}
                  </p>
                  <span className="text-brand-teal/20 absolute -bottom-6 right-0 text-4xl font-serif select-none">&rdquo;</span>
                </div>
              ) : (
                <p className="text-sm text-text-muted italic mb-2 mt-1">
                  {isFaculty ? "DMX Faculty Leadership" : "No fun fact provided."}
                </p>
              )}
            </div>

            {/* Bottom bar: socials + full image + mobile flip back */}
            <div className="w-full border-t border-border-subtle px-5 py-3.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                {visibleSocials.map(([key, url]) => (
                  <Link
                    key={key}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    onMouseDown={(e) => e.stopPropagation()}
                    aria-label={`${member.name} ${key}`}
                    className="p-2.5 bg-bg-surface hover:bg-brand-navy hover:text-brand-teal rounded-full text-text-secondary transition-all hover:scale-110 border border-border-subtle"
                  >
                    {getSocialIcon(key, url)}
                  </Link>
                ))}
              </div>

              <div className="flex items-center gap-2">
                {member.photo_url && onImageClick && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onImageClick();
                    }}
                    onMouseDown={(e) => e.stopPropagation()}
                    className="p-2.5 bg-bg-surface hover:bg-brand-teal/20 hover:text-brand-teal rounded-full text-text-secondary transition-all hover:scale-110 border border-border-subtle"
                    aria-label="View full image"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsFlipped(false);
                  }}
                  onMouseDown={(e) => e.stopPropagation()}
                  className="p-2.5 bg-bg-surface hover:bg-bg-elevated rounded-full text-text-secondary border border-border-subtle md:opacity-0 md:focus-visible:opacity-100 transition-opacity"
                  aria-label="Flip card back"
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
