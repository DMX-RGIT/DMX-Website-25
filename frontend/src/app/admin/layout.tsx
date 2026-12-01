"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { DMXLogo } from "@/components/layout/DMXLogo";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { cn } from "@/lib/utils";
import {
  CalendarDays,
  FileText,
  FolderKanban,
  Handshake,
  Image,
  Inbox,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Users,
  X,
} from "lucide-react";

const ALL_LINKS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, roles: ["superadmin"] },
  { href: "/admin/join", label: "Applications", icon: Inbox, roles: ["superadmin"] },
  { href: "/admin/events", label: "Events", icon: CalendarDays, roles: ["superadmin", "events"] },
  { href: "/admin/projects", label: "Projects", icon: FolderKanban, roles: ["superadmin"] },
  { href: "/admin/team", label: "Team", icon: Users, roles: ["superadmin"] },
  { href: "/admin/gallery", label: "Gallery", icon: Image, roles: ["superadmin", "events"] },
  { href: "/admin/sponsors", label: "Sponsors", icon: Handshake, roles: ["superadmin"] },
  { href: "/admin/content", label: "Site Content", icon: FileText, roles: ["superadmin", "events"] },
];

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [authed, setAuthed] = useState(false);
  const [checking, setChecking] = useState(true);
  const [role, setRole] = useState<string>("superadmin");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [mobileMenuOpen]);

  useEffect(() => {
    if (pathname === "/admin/login") {
      setChecking(false);
      setAuthed(true);
      return;
    }

    const token = localStorage.getItem("dmx_admin_token");
    if (!token) {
      router.replace("/admin/login");
      return;
    }

    fetch(`${API_BASE}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Unauthorized");
        return res.json();
      })
      .then((data) => {
        const userRole: string = data.role || "superadmin";
        setRole(userRole);
        localStorage.setItem("dmx_admin_role", userRole);

        // Enforce route access — events admins can only visit allowed routes
        const allowedLinks = ALL_LINKS.filter((l) => l.roles.includes(userRole));
        const allowedHrefs = allowedLinks.map((l) => l.href);
        if (!allowedHrefs.some((href) => pathname === href || pathname.startsWith(href + "/"))) {
          router.replace("/admin/events");
          return;
        }

        setAuthed(true);
      })
      .catch(() => {
        localStorage.removeItem("dmx_admin_token");
        localStorage.removeItem("dmx_admin_role");
        router.replace("/admin/login");
      })
      .finally(() => setChecking(false));
  }, [pathname, router]);

  const handleLogout = () => {
    localStorage.removeItem("dmx_admin_token");
    localStorage.removeItem("dmx_admin_role");
    router.replace("/admin/login");
  };

  if (pathname === "/admin/login") return <>{children}</>;

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-bg-primary">
        <div className="w-8 h-8 border-2 border-brand-teal border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!authed) return null;

  const sidebarLinks = ALL_LINKS.filter((l) => l.roles.includes(role));
  const lockedLinks = ALL_LINKS.filter((l) => !l.roles.includes(role));
  const currentLink = ALL_LINKS.find((l) => l.href === pathname);

  const renderSidebarContent = (onNavigate?: () => void) => (
    <>
      <div className="p-5 sm:p-6 border-b border-border-default flex items-center justify-between">
        <div>
          <Link href="/" onClick={onNavigate}>
            <DMXLogo className="h-7 w-auto" />
          </Link>
          <p className="text-xs text-text-secondary mt-2 font-mono">
            {role === "events" ? "Events Admin" : "Admin Panel"}
          </p>
        </div>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            className="p-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-surface md:hidden"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
        {sidebarLinks.map((link) => {
          const isActive = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              onClick={onNavigate}
              className={cn(
                "flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors",
                isActive
                  ? "bg-brand-navy/20 text-brand-teal border border-brand-navy-light/30"
                  : "text-text-secondary hover:text-text-primary hover:bg-bg-surface"
              )}
            >
              <link.icon className="w-4 h-4" />
              {link.label}
            </Link>
          );
        })}

        {lockedLinks.length > 0 && role === "events" && (
          <>
            <div className="pt-3 pb-1 px-4">
              <p className="text-[10px] font-semibold text-text-muted uppercase tracking-wider">Restricted</p>
            </div>
            {lockedLinks.map((link) => (
              <div
                key={link.href}
                className="flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium text-text-muted opacity-40 cursor-not-allowed select-none"
                title="Super admin access required"
              >
                <link.icon className="w-4 h-4" />
                {link.label}
                <Lock className="w-3 h-3 ml-auto" />
              </div>
            ))}
          </>
        )}
      </nav>

      <div className="p-4 border-t border-border-default space-y-2">
        <div className="px-4 py-2 flex items-center justify-between text-sm text-text-secondary">
          <span>Theme</span>
          <ThemeToggle />
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-medium text-text-secondary hover:text-red-400 hover:bg-red-500/10 transition-colors w-full"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen md:h-screen flex flex-col md:flex-row bg-bg-primary md:overflow-hidden -mt-16">
      {/* Mobile Header */}
      <header className="md:hidden sticky top-0 z-40 h-14 px-4 border-b border-border-default bg-bg-secondary/95 backdrop-blur-md flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 -ml-2 rounded-lg text-text-secondary hover:text-text-primary hover:bg-bg-surface"
            aria-label="Open admin navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
          <Link href="/" className="shrink-0">
            <DMXLogo className="h-6 w-auto" />
          </Link>
          {currentLink && (
            <span className="text-xs font-mono text-text-secondary truncate border-l border-border-default pl-3">
              {currentLink.label}
            </span>
          )}
        </div>
        <ThemeToggle />
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full border-r border-border-default bg-bg-secondary flex flex-col shadow-2xl">
            {renderSidebarContent(() => setMobileMenuOpen(false))}
          </aside>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 shrink-0 border-r border-border-default bg-bg-secondary flex-col">
        {renderSidebarContent()}
      </aside>

      {/* Main Content */}
      <main className="flex-1 md:overflow-y-auto min-w-0">
        <div className="p-4 sm:p-6">{children}</div>
      </main>
    </div>
  );
}
