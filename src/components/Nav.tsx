"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

function LogoIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
      {/* Stacked film frames */}
      <rect x="4" y="6" width="18" height="13" rx="2" fill="#6366f1" opacity="0.3" />
      <rect x="6" y="4" width="18" height="13" rx="2" fill="#6366f1" opacity="0.5" />
      <rect x="8" y="2" width="18" height="13" rx="2" fill="#6366f1" opacity="0.8" />
      {/* Play triangle */}
      <path d="M15 5.5L20.5 9L15 12.5V5.5Z" fill="white" />
      {/* Bottom stack lines */}
      <rect x="6" y="18" width="16" height="1.5" rx="0.75" fill="#6366f1" opacity="0.4" />
      <rect x="8" y="21" width="12" height="1.5" rx="0.75" fill="#6366f1" opacity="0.25" />
      <rect x="10" y="24" width="8" height="1.5" rx="0.75" fill="#6366f1" opacity="0.15" />
    </svg>
  );
}

function ListIcon({ active }: { active: boolean }) {
  const color = active ? "#a5b4fc" : "currentColor";
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <rect x="1" y="2" width="14" height="2" rx="1" fill={color} />
      <rect x="1" y="7" width="10" height="2" rx="1" fill={color} />
      <rect x="1" y="12" width="12" height="2" rx="1" fill={color} />
    </svg>
  );
}

function SearchIcon({ active }: { active: boolean }) {
  const color = active ? "#a5b4fc" : "currentColor";
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="7" cy="7" r="4.5" stroke={color} strokeWidth="1.5" />
      <line x1="10.5" y1="10.5" x2="14" y2="14" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function CheckIcon({ active }: { active: boolean }) {
  const color = active ? "#a5b4fc" : "currentColor";
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <circle cx="8" cy="8" r="6.5" stroke={color} strokeWidth="1.5" />
      <path d="M5 8.5L7 10.5L11 6" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ImportIcon({ active }: { active: boolean }) {
  const color = active ? "#a5b4fc" : "currentColor";
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="M8 2V10M8 10L5 7.5M8 10L11 7.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3 11V13H13V11" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const navLinks = [
  { href: "/", label: "Watchlist", Icon: ListIcon },
  { href: "/search", label: "Search", Icon: SearchIcon },
  { href: "/watched", label: "Watched", Icon: CheckIcon },
  { href: "/import", label: "Import", Icon: ImportIcon },
];

interface User {
  id: string;
  email: string;
  name: string | null;
}

export default function Nav() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    fetch("/api/users/me")
      .then((r) => r.json())
      .then((data) => setUser(data));
  }, []);

  if (pathname === "/login") return null;

  return (
    <nav className="border-b border-zinc-700/50 bg-zinc-800 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 flex items-center h-14 gap-1">
        <Link href="/" className="flex items-center gap-2 mr-6">
          <LogoIcon />
          <span className="text-lg font-bold text-indigo-400">Watchpile</span>
        </Link>
        {navLinks.map((link) => {
          const active = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                active
                  ? "bg-indigo-500/15 text-indigo-300"
                  : "text-zinc-400 hover:text-white hover:bg-zinc-700/50"
              }`}
            >
              <link.Icon active={active} />
              {link.label}
            </Link>
          );
        })}
        {user && (
          <div className="ml-auto flex items-center gap-3">
            <div className="w-7 h-7 rounded-full bg-indigo-500/20 flex items-center justify-center text-xs font-bold text-indigo-300">
              {(user.name || user.email)[0].toUpperCase()}
            </div>
            <span className="text-sm text-zinc-400">{user.name || user.email}</span>
            <button
              onClick={async () => {
                await fetch("/api/users/logout", { method: "POST" });
                router.push("/login");
                router.refresh();
              }}
              className="text-sm text-zinc-500 hover:text-white transition-colors"
            >
              Switch user
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}
