"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  ChevronDown,
  Gamepad2,
  LayoutDashboard,
  LogOut,
  Settings,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { AuthorRole } from "@/types/auth";

export type DashboardMenuChild = {
  label: string;
  href: string;
  badgeText?: string;
};

export type DashboardMenuItem = {
  id: string;
  label: string;
  href?: string;
  icon: LucideIcon;
  adminOnly?: boolean;
  danger?: boolean;
  children?: DashboardMenuChild[];
};

const navItems: DashboardMenuItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    id: "game-studio",
    label: "Game Studio",
    icon: Gamepad2,
    children: [
      { label: "Modul Game", href: "/modules" },
      { label: "Katalog Template", href: "/templates" },
    ],
  },
  {
    id: "kurikulum",
    label: "Kurikulum",
    icon: BookOpen,
    children: [
      { label: "Materi & Topik", href: "/kurikulum/materi" },
      { label: "Quiz & Game", href: "/kurikulum/quiz" },
      { label: "Practice & Hint", href: "/kurikulum/practice", badgeText: "SMA" },
    ],
  },
  {
    id: "gamifikasi",
    label: "Gamifikasi",
    icon: Trophy,
    children: [
      { label: "Side Quest", href: "/gamifikasi/side-quest" },
      { label: "Misi Belajar", href: "/gamifikasi/misi" },
      { label: "Katalog Badge", href: "/gamifikasi/badge" },
    ],
  },
  {
    id: "users",
    label: "Pengguna",
    href: "/users",
    icon: Users,
    adminOnly: true,
  },
];

const accountMenus: DashboardMenuItem[] = [
  {
    id: "pengaturan",
    label: "Pengaturan",
    href: "/pengaturan",
    icon: Settings,
  },
  {
    id: "logout",
    label: "Keluar Akun",
    href: "/login",
    icon: LogOut,
    danger: true,
  },
];

function isPathActive(href: string, pathname: string): boolean {
  const cleanHref = href.split("?")[0];
  return pathname === cleanHref || (cleanHref !== "/" && pathname.startsWith(`${cleanHref}/`));
}

function isChildActive(child: DashboardMenuChild, pathname: string): boolean {
  return isPathActive(child.href, pathname);
}

function TreeMenuGroup({
  item,
  pathname,
  isOpen,
  onToggle,
}: {
  item: DashboardMenuItem;
  pathname: string;
  isOpen: boolean;
  onToggle: () => void;
}) {
  const Icon = item.icon;
  const children = item.children ?? [];
  const hasActiveChild = children.some((child) => isChildActive(child, pathname));

  return (
    <li>
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        className={[
          "group flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border-0 bg-transparent px-3 text-left",
          "font-encode text-[14px] leading-5 transition-colors duration-150",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5295CD]",
          hasActiveChild
            ? "font-semibold text-[#11181C]"
            : "font-medium text-[#606876] hover:bg-[#F4F6F8] hover:text-[#11181C]",
        ].join(" ")}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon
            aria-hidden="true"
            strokeWidth={1.9}
            className={[
              "h-[18px] w-[18px] shrink-0 transition-colors",
              hasActiveChild ? "text-[#2370AF]" : "text-[#606876] group-hover:text-[#2370AF]",
            ].join(" ")}
          />
          <span className="truncate">{item.label}</span>
        </span>
        <ChevronDown
          size={15}
          aria-hidden="true"
          className={[
            "shrink-0 text-[#888E9B] transition-transform duration-200",
            isOpen ? "rotate-180 text-[#3A3F48]" : "",
          ].join(" ")}
        />
      </button>

      {isOpen && (
        <ul className="m-0 mt-1 flex list-none flex-col p-0">
          {children.map((child, idx) => {
            const active = isChildActive(child, pathname);
            const isFirst = idx === 0;
            const isLast = idx === children.length - 1;

            return (
              <li key={child.href} className="relative py-[2px] pl-9">
                {/* Garis vertikal sambungan ke child berikutnya */}
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-0 left-[20px] top-[12px] w-[1.5px] bg-[#DFE3EA]"
                  />
                )}

                {/* Siku lengkung pohon (curved L-branch) menuju item child */}
                <span
                  aria-hidden="true"
                  className={[
                    "pointer-events-none absolute left-[20px] w-[13px] rounded-bl-[10px] border-b-[1.5px] border-l-[1.5px] border-[#DFE3EA]",
                    isFirst ? "-top-1 h-[24px]" : "top-0 h-[20px]",
                  ].join(" ")}
                />

                <Link
                  href={child.href}
                  aria-current={active ? "page" : undefined}
                  className={[
                    "group flex h-9 w-full items-center justify-between gap-2 rounded-xl px-3",
                    "whitespace-nowrap no-underline font-encode text-[13.5px] leading-5",
                    "transition-colors duration-150",
                    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5295CD]",
                    active
                      ? "bg-[#2370AF] font-semibold text-white shadow-[0_1px_3px_rgba(35,112,175,0.22)]"
                      : "font-medium text-[#606876] hover:bg-[#F4F6F8] hover:text-[#2370AF]",
                  ].join(" ")}
                >
                  <span className="truncate">{child.label}</span>
                  {child.badgeText && (
                    <span
                      className={[
                        "shrink-0 rounded-full px-2 py-0.5 font-sans text-[10px] font-semibold leading-4",
                        active ? "bg-white/20 text-white" : "bg-[#E9F2F9] text-[#2370AF]",
                      ].join(" ")}
                    >
                      {child.badgeText}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

function LeafMenuItem({
  item,
  pathname,
  onLogout,
}: {
  item: DashboardMenuItem;
  pathname: string;
  onLogout?: () => void;
}) {
  const isActive = item.href ? isPathActive(item.href, pathname) : false;
  const Icon = item.icon;

  const className = [
    "group flex h-10 w-full items-center justify-between gap-2 rounded-xl px-3",
    "whitespace-nowrap no-underline font-encode text-[14px] font-medium leading-5",
    "transition-colors duration-150",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5295CD]",
    item.danger ? "text-[#F31260] hover:bg-[#FFF0F5]" : "text-[#606876]",
    isActive ? "bg-[#2370AF] font-semibold text-white shadow-[0_1px_3px_rgba(35,112,175,0.22)]" : "",
    !isActive && !item.danger ? "hover:bg-[#F4F6F8] hover:text-[#2370AF]" : "",
  ]
    .filter(Boolean)
    .join(" ");

  if (item.danger && onLogout) {
    return (
      <li>
        <button type="button" onClick={onLogout} className={`${className} cursor-pointer border-0 bg-transparent text-left`}>
          <span className="flex items-center gap-2.5">
            <Icon aria-hidden="true" strokeWidth={1.9} className="h-[18px] w-[18px] shrink-0" />
            <span>{item.label}</span>
          </span>
        </button>
      </li>
    );
  }

  return (
    <li>
      <Link href={item.href ?? "/dashboard"} aria-current={isActive ? "page" : undefined} className={className}>
        <span className="flex min-w-0 items-center gap-2.5">
          <Icon aria-hidden="true" strokeWidth={1.9} className="h-[18px] w-[18px] shrink-0" />
          <span className="truncate">{item.label}</span>
        </span>
      </Link>
    </li>
  );
}

function SidebarNavContent({ onLogout, role }: { onLogout?: () => void; role?: AuthorRole }) {
  const pathname = usePathname();

  const visibleItems = React.useMemo(
    () => navItems.filter((item) => !item.adminOnly || role === "admin"),
    [role],
  );

  // Track manual toggle per grup; default terbuka untuk grup awal & grup yang memiliki route aktif
  const [manualToggles, setManualToggles] = React.useState<Record<string, boolean>>({});

  const isGroupOpen = (item: DashboardMenuItem) => {
    if (item.id in manualToggles) {
      return manualToggles[item.id];
    }
    const hasActiveChild = item.children?.some((child) => isChildActive(child, pathname)) ?? false;
    return (
      hasActiveChild ||
      item.id === "game-studio" ||
      item.id === "kurikulum" ||
      item.id === "gamifikasi"
    );
  };

  const toggleGroup = (item: DashboardMenuItem) => {
    const currentlyOpen = isGroupOpen(item);
    setManualToggles((prev) => ({ ...prev, [item.id]: !currentlyOpen }));
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col justify-between gap-4">
      <nav aria-label="Navigasi utama dashboard" className="min-h-0 flex-1 overflow-y-auto pr-0.5">
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {visibleItems.map((item) =>
            item.children && item.children.length > 0 ? (
              <TreeMenuGroup
                key={item.id}
                item={item}
                pathname={pathname}
                isOpen={isGroupOpen(item)}
                onToggle={() => toggleGroup(item)}
              />
            ) : (
              <LeafMenuItem key={item.id} item={item} pathname={pathname} />
            ),
          )}
        </ul>
      </nav>

      <nav aria-label="Navigasi akun" className="shrink-0 border-t border-[#E8E8E8] pt-3">
        <ul className="m-0 flex list-none flex-col gap-1 p-0">
          {accountMenus.map((item) => (
            <LeafMenuItem
              key={item.id}
              item={item}
              pathname={pathname}
              onLogout={item.danger ? onLogout : undefined}
            />
          ))}
        </ul>
      </nav>
    </div>
  );
}

export default function Sidebar({
  onLogout,
  role,
}: {
  onLogout?: () => void;
  role?: AuthorRole;
}) {
  return (
    <aside className="box-border fixed left-0 top-0 z-50 flex h-screen w-[240px] shrink-0 flex-col gap-5 border-r border-[#E8E8E8] bg-white px-4 py-5">
      {/* Logo */}
      <Link href="/dashboard" aria-label="Kabiru Dashboard - Beranda" className="inline-flex items-center px-3 no-underline">
        <img src="/icons/logo.svg" alt="Kabiru Studio & CMS" className="block h-[54px] w-[144px] object-contain object-left" />
      </Link>

      <SidebarNavContent onLogout={onLogout} role={role} />
    </aside>
  );
}
