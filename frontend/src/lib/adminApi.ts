import type { TeamMember, TeamTier } from "@/types";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

function getAdminToken(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem("dmx_admin_token") || "";
}

async function adminFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    cache: "no-store",
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${getAdminToken()}`,
      ...options?.headers,
    },
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({ detail: "Request failed" }));
    let msg = data.detail;
    if (Array.isArray(msg)) {
      msg = msg
        .map((m: { loc?: string[]; msg?: string }) => `${m.loc?.[m.loc.length - 1] || "Field"}: ${m.msg}`)
        .join(", ");
    }
    throw new Error(msg || `Error ${res.status}`);
  }

  return res.json();
}

export interface TeamMemberPayload {
  name: string;
  role: string;
  department: string | null;
  tier: TeamTier;
  year: string | null;
  photo_url: string | null;
  fun_fact: string | null;
  social_links: Record<string, string>;
  display_order?: number | null;
  is_alumni: boolean;
  batch_year: string | null;
}

export const teamAdminApi = {
  list: () => adminFetch<TeamMember[]>("/team"),

  create: (payload: TeamMemberPayload) =>
    adminFetch<TeamMember>("/admin/team", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  update: (id: string, payload: TeamMemberPayload) =>
    adminFetch<TeamMember>(`/admin/team/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),

  remove: (id: string) =>
    adminFetch<{ detail: string }>(`/admin/team/${id}`, {
      method: "DELETE",
    }),

  reorder: (orderedIds: string[]) =>
    adminFetch<{ updated: number }>("/admin/team/reorder", {
      method: "PUT",
      body: JSON.stringify({ ordered_ids: orderedIds }),
    }),

  bulk: (payload: {
    member_ids: string[];
    action: "graduate" | "restore" | "set_tier" | "delete";
    batch_year?: string | null;
    tier?: TeamTier | null;
  }) =>
    adminFetch<{ updated: number }>("/admin/team/bulk", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  uploadPhoto: async (file: File): Promise<string> => {
    const form = new FormData();
    form.append("file", file);
    const res = await fetch(`${API_BASE}/auth/upload?folder=dmx`, {
      method: "POST",
      headers: { Authorization: `Bearer ${getAdminToken()}` },
      body: form,
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({ detail: "Upload failed" }));
      throw new Error(data.detail || "Upload failed");
    }
    const { url } = await res.json();
    return url;
  },
};
