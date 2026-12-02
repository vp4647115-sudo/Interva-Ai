"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logout } from "@/lib/firebase/auth";

const SIDEBAR_COLLAPSED_KEY = "intervai-sidebar-collapsed";

type NavItem = { label: string; icon: JSX.Element; active?: boolean };
type NavGroup = { title: string; items: NavItem[] };

const icon = (path: JSX.Element) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="h-[18px] w-[18px] shrink-0"
  >
    {path}
  </svg>
);

const groups: NavGroup[] = [
  {
    title: "Auto Apply",
    items: [
      {
        label: "Dashboard",
        active: true,
        icon: icon(
          <>
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <path d="M3 9h18M8 4v5" />
          </>
        ),
      },
      {
        label: "Job Search",
        icon: icon(
          <>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </>
        ),
      },
      {
        label: "Internships",
        icon: icon(
          <>
            <rect x="3" y="7" width="18" height="14" rx="2" />
            <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2" />
          </>
        ),
      },
      {
        label: "Saved Jobs",
        icon: icon(<path d="M6 3h12v18l-6-4-6 4V3z" />),
      },
      {
        label: "Answer Library",
        icon: icon(
          <>
            <path d="M4 5a2 2 0 0 1 2-2h6v18H6a2 2 0 0 1-2-2V5z" />
            <path d="M20 5a2 2 0 0 0-2-2h-6v18h6a2 2 0 0 0 2-2V5z" />
          </>
        ),
      },
      {
        label: "Preferences",
        icon: icon(
          <>
            <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
            <circle cx="16" cy="7" r="2" />
            <circle cx="8" cy="17" r="2" />
          </>
        ),
      },
    ],
  },
  {
    title: "Documents",
    items: [
      {
        label: "Application Kits",
        icon: icon(
          <>
            <rect x="3" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" />
            <rect x="14" y="14" width="7" height="7" rx="1.5" />
          </>
        ),
      },
      {
        label: "Resumes",
        icon: icon(
          <>
            <path d="M6 2h9l5 5v15H6V2z" />
            <path d="M14 2v6h6M9 13h6M9 17h6" />
          </>
        ),
      },
      {
        label: "Cover Letters",
        icon: icon(
          <>
            <path d="M12 19l7-7-4-4-7 7-1 5 5-1z" />
            <path d="M15 8l1.5-1.5a2.1 2.1 0 0 1 3 3L18 11" />
          </>
        ),
      },
    ],
  },
  {
    title: "Interview",
    items: [
      {
        label: "Interview Buddy",
        icon: icon(
          <>
            <circle cx="12" cy="12" r="9" />
            <path d="M9 10h.01M15 10h.01M8.5 14.5a5 5 0 0 0 7 0" />
          </>
        ),
      },
      {
        label: "Mock Interviews",
        icon: icon(
          <>
            <rect x="3" y="5" width="18" height="14" rx="3" />
            <path d="m10 9 5 3-5 3V9z" />
          </>
        ),
      },
      {
        label: "Skill Practice",
        icon: icon(
          <>
            <path d="M4 19V5M4 19h16" />
            <path d="m7 15 4-4 3 2 5-6" />
            <path d="M16 7h3v3" />
          </>
        ),
      },
      {
        label: "Build Communication",
        icon: icon(
          <>
            <path d="M12 3a7 7 0 0 1 7 7v3l2 3h-4a7 7 0 0 1-10 0H3l2-3v-3a7 7 0 0 1 7-7z" />
            <path d="M9 10h.01M15 10h.01M9.5 13.5a3.5 3.5 0 0 0 5 0" />
          </>
        ),
      },
      {
        label: "Live Training",
        icon: icon(
          <>
            <rect x="2" y="4" width="20" height="14" rx="3" />
            <circle cx="12" cy="11" r="3" />
            <path d="M12 4v3M7 20h10" />
          </>
        ),
      },
    ],
  },
];

export default function Sidebar({ role = "candidate" }: { role?: "candidate" | "recruiter" }) {
  const router = useRouter();
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);

  useEffect(() => {
    setCollapsed(window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true");
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [mobileOpen]);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError(null);
    try {
      await logout();
      setMobileOpen(false);
      router.replace("/auth/login");
      router.refresh();
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : "We couldn't log you out. Please try again.");
      setLoggingOut(false);
    }
  };

  const toggleCollapsed = () => {
    setCollapsed((current) => {
      const next = !current;
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      return next;
    });
  };

  const candidateRoutes: Record<string, string> = {
    Dashboard: "/dashboard",
    "Job Search": "/jobs",
    Internships: "/internships",
    "Saved Jobs": "/saved-jobs",
    "Answer Library": "/answer-library",
    Preferences: "/preferences",
    "Application Kits": "/application-kits",
    Resumes: "/resume",
    "Cover Letters": "/cover-letters",
    "Interview Buddy": "/interview-buddy",
    "Mock Interviews": "/mock-interviews",
    "Skill Practice": "/skill-practice",
    "Build Communication": "/communication",
    "Live Training": "/communication/live-training",
    "My Profile": "/profile",
  };

  const recruiterGroups: NavGroup[] = [
    {
      title: "Recruiting",
      items: [
        {
          label: "Dashboard",
          active: true,
          icon: icon(
            <>
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <path d="M3 9h18M8 4v5" />
            </>
          ),
        },
        {
          label: "Jobs",
          icon: icon(
            <>
              <rect x="3" y="7" width="18" height="14" rx="2" />
              <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2" />
            </>
          ),
        },
        {
          label: "Company Profile",
          icon: icon(
            <>
              <path d="M4 21V5l8-3 8 3v16M2 21h20M9 9h.01M15 9h.01M9 13h.01M15 13h.01M10 21v-4h4v4" />
            </>
          ),
        },
        {
          label: "Verification",
          icon: icon(
            <>
              <path d="M12 3 4 6v5c0 5 3.4 8.5 8 10 4.6-1.5 8-5 8-10V6l-8-3z" />
              <path d="m9 12 2 2 4-4" />
            </>
          ),
        },
      ],
    },
  ];
  const routes: Record<string, string> =
    role === "recruiter"
      ? {
          Dashboard: "/recruiter/dashboard",
          Jobs: "/recruiter/jobs",
          "Company Profile": "/recruiter/dashboard#company-profile",
          Verification: "/recruiter/dashboard#company-verification",
          "My Profile": "/recruiter/dashboard#recruiter-profile",
        }
      : candidateRoutes;
  const visibleGroups = role === "recruiter" ? recruiterGroups : groups;

  const navGroups = (isCollapsed: boolean, onNavigate?: () => void) => (
    <nav className="flex-1 overflow-y-auto px-3" aria-label="App navigation">
      {visibleGroups.map((group) => (
        <div key={group.title} className="mb-5">
          {!isCollapsed && (
            <p className="px-3 pb-2 text-[11px] font-bold uppercase tracking-widest text-ink-muted">
              {group.title}
            </p>
          )}
          <ul className="space-y-1">
            {group.items.map((item) => {
              const href = routes[item.label];
              const isActive = item.label === "Internships"
                ? pathname.startsWith("/internships")
                : item.active;
              return (
                <li key={item.label}>
                  <Link
                    href={href ?? "#"}
                    title={item.label}
                    onClick={onNavigate}
                    className={`flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors ${
                      isActive
                        ? "bg-primary-soft text-primary"
                        : "text-ink-secondary hover:bg-surface-alt hover:text-ink-primary"
                    }`}
                  >
                    {item.icon}
                    {!isCollapsed && item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );

  return (
    <>
    <aside
      className={`hidden h-screen shrink-0 flex-col border-r border-border bg-surface transition-all duration-300 md:flex ${
        collapsed ? "w-[76px]" : "w-[280px]"
      }`}
    >
      {/* Logo */}
      <div className="flex items-center justify-between px-5 py-5">
        {!collapsed && (
          <Link href="/" className="text-2xl font-extrabold tracking-tight text-primary">
            Interv<span className="text-pink-accent">Ai</span>
          </Link>
        )}
        <button
          onClick={toggleCollapsed}
          aria-label="Toggle sidebar"
          className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-alt hover:text-ink-primary"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            className="h-5 w-5"
          >
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <path d="M9 4v16M14.5 10 12.5 12l2 2" />
          </svg>
        </button>
      </div>

      {/* Nav groups */}
      {navGroups(collapsed)}

      {/* User footer */}
      <div className="border-t border-border p-3">
        <Link
          href={routes["My Profile"]}
          className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-alt transition-colors ${
            collapsed ? "justify-center" : ""
          }`}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              className="h-4 w-4"
            >
              <circle cx="12" cy="8" r="4" />
              <path d="M4 20a8 8 0 0 1 16 0" />
            </svg>
          </span>
          {!collapsed && (
            <>
              <span className="flex-1 truncate text-left text-sm font-bold text-ink-primary">
                {role === "recruiter" ? "Recruiter Profile" : "My Profile"}
              </span>
              <span className="rounded-pill bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">
                View
              </span>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                className="h-4 w-4 text-ink-muted"
              >
                <path d="m9 18 6-6-6-6" />
              </svg>
            </>
          )}
        </Link>
        {logoutError && !collapsed && (
          <p role="alert" className="mt-2 px-2 text-xs text-error">{logoutError}</p>
        )}
        <button
          type="button"
          onClick={() => void handleLogout()}
          disabled={loggingOut}
          aria-label="Log out"
          title="Log out"
          className={`mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-error transition-colors hover:bg-error-soft disabled:cursor-wait disabled:opacity-60 ${
            collapsed ? "justify-center" : ""
          }`}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px] shrink-0" aria-hidden="true">
            <path d="M10 17l5-5-5-5" />
            <path d="M15 12H3M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
          </svg>
          {!collapsed && (loggingOut ? "Logging out…" : "Log out")}
        </button>
      </div>
    </aside>
    <div className="sticky top-0 z-40 flex min-h-14 items-center justify-between border-b border-border bg-surface px-4 py-2 md:hidden">
      <Link
        className="text-xl font-extrabold tracking-tight text-primary"
        href={role === "recruiter" ? "/recruiter/dashboard" : "/dashboard"}
      >
        Interv<span className="text-pink-accent">Ai</span>
      </Link>
      <button
        aria-controls="mobile-app-navigation"
        aria-expanded={mobileOpen}
        aria-label={mobileOpen ? "Close app navigation" : "Open app navigation"}
        className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-border text-ink-primary hover:bg-surface-alt"
        onClick={() => setMobileOpen((open) => !open)}
        type="button"
      >
        {mobileOpen ? (
          <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" d="m6 6 12 12M18 6 6 18" />
          </svg>
        ) : (
          <svg aria-hidden="true" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        )}
      </button>
      {mobileOpen && (
        <div className="fixed inset-x-0 bottom-0 top-14 z-50 bg-black/40 md:hidden" onClick={() => setMobileOpen(false)}>
          <div
            className="flex h-[calc(100dvh-3.5rem)] w-full max-w-sm animate-[mobile-menu-in_180ms_ease-out] flex-col bg-surface shadow-modal"
            id="mobile-app-navigation"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="App navigation"
          >
            <div className="flex items-center justify-between border-b border-border px-5 py-4">
              <p className="font-bold text-ink-primary">Navigation</p>
              <button
                aria-label="Close app navigation"
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-ink-secondary hover:bg-surface-alt"
                onClick={() => setMobileOpen(false)}
                type="button"
              >
                <span aria-hidden="true" className="text-xl">×</span>
              </button>
            </div>
            {navGroups(false, () => setMobileOpen(false))}
            <div className="border-t border-border p-3">
              <Link
                className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-secondary hover:bg-surface-alt"
                href={routes["My Profile"]}
                onClick={() => setMobileOpen(false)}
              >
                {role === "recruiter" ? "Recruiter Profile" : "My Profile"}
              </Link>
              {logoutError && <p role="alert" className="px-3 pt-2 text-xs text-error">{logoutError}</p>}
              <button
                type="button"
                onClick={() => void handleLogout()}
                disabled={loggingOut}
                className="mt-1 flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-error hover:bg-error-soft disabled:cursor-wait disabled:opacity-60"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]" aria-hidden="true">
                  <path d="M10 17l5-5-5-5" />
                  <path d="M15 12H3M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                </svg>
                {loggingOut ? "Logging out…" : "Log out"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </>
  );
}
