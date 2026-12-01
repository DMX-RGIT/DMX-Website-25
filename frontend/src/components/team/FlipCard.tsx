"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Globe, Maximize2, RotateCw } from "lucide-react";
import { FaGithub, FaLinkedin, FaXTwitter } from "react-icons/fa6";
import type { TeamMember } from "@/types";
import {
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

  const photoSrc = getOptimizedTeamPhotoUrl(member.photo_url);
  const bypassImageOptimizer =
    photoSrc.includes("res.cloudinary.com") || photoSrc.startsWith("http://");

  const visibleSocials = member.social_links
    ? Object.entries(member.social_links)
        .filter(([, url]) => typeof url === "string" && url.trim() !== "")
        .map(([key, url]) => [key, normalizeSocialUrl(url)] as const)
    : [];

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

  const frontTabIndex = isFlipped ? -1 : 0;
  const backTabIndex = isFlipped ? 0 : -1;

  return (
    <motion.div
      className={cn(
        "relative w-full select-none cursor-pointer",
        isFeatured ? "h-[390px] sm:h-[420px]" : "h-[380px] sm:h-[400px]"
      )}
      style={{ perspective: "1000px" }}
      initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.45, delay: (index % 4) * 0.08 }}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") {
          setIsFlipped(true);
        }
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") setIsFlipped(false);
      }}
      onClick={() => setIsFlipped((prev) => !prev)}
    >
      <div
        className={cn(
          "w-full h-full relative [transform-style:preserve-3d]",
          prefersReducedMotion ? "transition-none" : "transition-transform duration-700"
        )}
        style={{ transform: isFlipped ? "rotateY(180deg)" : "none" }}
      >
        {/* ── Front ── */}
        <div
          aria-hidden={isFlipped}
          {...(isFlipped ? { inert: true } : {})}
          className={cn(
            "absolute inset-0 w-full h-full [backface-visibility:hidden] bg-bg-secondary rounded-xl overflow-hidden border transition-colors duration-300",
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

          {/* Top-right flip tip */}
          <button
            type="button"
            tabIndex={frontTabIndex}
            onClick={(e) => {
              e.stopPropagation();
              setIsFlipped(true);
            }}
            onMouseDown={(e) => e.stopPropagation()}
            aria-label={`Flip card for ${member.name}`}
            className="absolute top-3 right-3 z-20 inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-medium bg-black/50 hover:bg-black/70 text-white/85 border border-white/15 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
          >
            <RotateCw className="w-3 h-3" />
            <span className="md:hidden">Tap</span>
            <span className="hidden md:inline">Flip</span>
          </button>

          {/* Gradient Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-transparent pointer-events-none" />

          {/* Name & Role */}
          <div className="absolute inset-x-0 bottom-0 p-6 pb-8 flex flex-col items-center text-center z-10 pointer-events-none">
            <h3 className="text-xl sm:text-2xl font-bold text-white mb-1 tracking-wide leading-tight">
              {member.name}
            </h3>
            <p className="text-brand-teal-light text-sm font-semibold">{member.role}</p>

            {isFaculty && member.department?.trim() && (
              <p className="text-xs text-white/80 mt-1">{member.department.trim()}</p>
            )}

            {!isFaculty && member.is_alumni && member.batch_year && (
              <p className="text-xs text-white/75 mt-1">
                Batch {member.batch_year}
              </p>
            )}
          </div>
        </div>

        {/* ── Back ── */}
        <div
          aria-hidden={!isFlipped}
          {...(!isFlipped ? { inert: true } : {})}
          className={cn(
            "absolute inset-0 w-full h-full [backface-visibility:hidden] [transform:rotateY(180deg)] flex flex-col items-center text-center border rounded-xl bg-bg-secondary shadow-[0_14px_32px_-8px_rgba(0,0,0,0.5)] overflow-hidden transition-colors duration-300",
            isFeatured ? "border-brand-teal/45" : "border-border-default",
            isFlipped ? "pointer-events-auto" : "pointer-events-none"
          )}
          style={{ WebkitBackfaceVisibility: "hidden" }}
        >
          <div className="flex-1 flex flex-col items-center justify-center w-full p-6 overflow-hidden">
            <h3 className="text-lg sm:text-xl font-bold text-text-primary mb-1">{member.name}</h3>
            <p className="text-brand-teal-light text-sm font-semibold mb-3">{member.role}</p>

            {metadataLine && (
              <p className="text-xs text-text-muted uppercase tracking-wider border-b border-border-subtle pb-3 mb-4 w-full">
                {metadataLine}
              </p>
            )}

            {member.fun_fact ? (
              <p className="text-sm text-text-secondary italic line-clamp-5 leading-relaxed px-2">
                &ldquo;{member.fun_fact}&rdquo;
              </p>
            ) : (
              <p className="text-sm text-text-muted italic mb-2 mt-1">
                {isFaculty ? "DMX Faculty Leadership" : "No fun fact provided."}
              </p>
            )}
          </div>

          {/* Bottom bar: socials + fullscreen photo */}
          <div className="w-full border-t border-border-subtle px-5 py-3.5 flex items-center justify-between gap-2">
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
          </div>
        </div>
      </div>
    </motion.div>
  );
}
