"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import { GalleryImage } from "@/types";
import { useCallback, useEffect, useState } from "react";

interface LightboxProps {
  images?: GalleryImage[];
  initialIndex?: number;
  isOpen: boolean;
  onClose: () => void;
}

export function Lightbox({ images = [], initialIndex = 0, isOpen, onClose }: LightboxProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);

  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(initialIndex >= 0 ? initialIndex : 0);
    }
  }, [isOpen, initialIndex]);

  const handleNext = useCallback(() => {
    if (images.length > 0) {
      setCurrentIndex((prev) => (prev + 1) % images.length);
    }
  }, [images.length]);

  const handlePrev = useCallback(() => {
    if (images.length > 0) {
      setCurrentIndex((prev) => (prev - 1 + images.length) % images.length);
    }
  }, [images.length]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") handlePrev();
      if (e.key === "ArrowRight") handleNext();
    };
    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, handleNext, handlePrev, onClose]);

  const active = isOpen && images.length > 0 && currentIndex >= 0 && currentIndex < images.length;
  const image = active ? images[currentIndex] : null;

  return (
    <AnimatePresence>
      {active && image && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={image.caption || "Image viewer"}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/90 backdrop-blur-sm cursor-pointer"
          />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close image viewer"
            className="absolute top-5 right-5 z-10 min-h-[44px] min-w-[44px] flex items-center justify-center text-white/80 hover:text-white transition-colors bg-black/40 hover:bg-black/60 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
          >
            <X className="w-6 h-6" />
          </button>

          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handlePrev();
                }}
                aria-label="Previous image"
                className="absolute left-3 md:left-8 z-10 min-h-[44px] min-w-[44px] flex items-center justify-center text-white/80 hover:text-white transition-colors bg-black/40 hover:bg-black/60 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
              >
                <ChevronLeft className="w-7 h-7" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleNext();
                }}
                aria-label="Next image"
                className="absolute right-3 md:right-8 z-10 min-h-[44px] min-w-[44px] flex items-center justify-center text-white/80 hover:text-white transition-colors bg-black/40 hover:bg-black/60 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-teal"
              >
                <ChevronRight className="w-7 h-7" />
              </button>
            </>
          )}

          <motion.div
            key={image.id}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 w-full max-w-5xl max-h-[85vh] flex flex-col items-center"
          >
            <img
              src={image.image_url}
              alt={image.caption || "Gallery image"}
              className="w-full h-full object-contain max-h-[78vh] rounded-lg shadow-2xl select-none"
            />
            <div className="mt-4 flex items-center gap-3 flex-wrap justify-center">
              {image.caption && (
                <div className="text-white/95 text-center text-sm max-w-2xl bg-black/60 px-4 py-1.5 rounded-full border border-white/10">
                  {image.caption}
                </div>
              )}
              {images.length > 1 && (
                <span className="text-xs font-mono text-white/75 bg-black/60 px-3 py-1.5 rounded-full border border-white/10">
                  {currentIndex + 1} / {images.length}
                </span>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
