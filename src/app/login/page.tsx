"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

interface User {
  id: string;
  email: string;
  name: string | null;
}

export default function LoginPage() {
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newName, setNewName] = useState("");

  useEffect(() => {
    fetch("/api/users")
      .then((r) => r.json())
      .then((data) => {
        setUsers(data);
        setLoading(false);
      });
  }, []);

  async function selectUser(userId: string) {
    await fetch("/api/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    router.push("/");
    router.refresh();
  }

  async function addUser(e: React.FormEvent) {
    e.preventDefault();
    if (!newEmail) return;
    const res = await fetch("/api/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: newEmail, name: newName || null }),
    });
    const user = await res.json();
    setUsers((prev) => [...prev, user].sort((a, b) => (a.name ?? "").localeCompare(b.name ?? "")));
    setShowAdd(false);
    setNewEmail("");
    setNewName("");
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-zinc-900">
        <div className="text-zinc-400">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-zinc-900">
      <div className="bg-zinc-800 border border-zinc-700 rounded-xl p-8 max-w-sm w-full">
        <div className="flex items-center justify-center gap-2 mb-2">
          <svg width="32" height="32" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect x="4" y="6" width="18" height="13" rx="2" fill="#6366f1" opacity="0.3" />
            <rect x="6" y="4" width="18" height="13" rx="2" fill="#6366f1" opacity="0.5" />
            <rect x="8" y="2" width="18" height="13" rx="2" fill="#6366f1" opacity="0.8" />
            <path d="M15 5.5L20.5 9L15 12.5V5.5Z" fill="white" />
            <rect x="6" y="18" width="16" height="1.5" rx="0.75" fill="#6366f1" opacity="0.4" />
            <rect x="8" y="21" width="12" height="1.5" rx="0.75" fill="#6366f1" opacity="0.25" />
            <rect x="10" y="24" width="8" height="1.5" rx="0.75" fill="#6366f1" opacity="0.15" />
          </svg>
          <h1 className="text-2xl font-bold text-indigo-400">Watchpile</h1>
        </div>
        <p className="text-zinc-400 text-sm mb-6 text-center">
          Select your profile
        </p>

        <div className="space-y-2 mb-4">
          {users.map((user) => (
            <button
              key={user.id}
              onClick={() => selectUser(user.id)}
              className="w-full flex items-center gap-3 bg-zinc-700 hover:bg-indigo-500/20 rounded-lg px-4 py-3 transition-colors text-left"
            >
              <div className="w-8 h-8 rounded-full bg-indigo-500/20 flex items-center justify-center text-sm font-bold text-white">
                {(user.name || user.email)[0].toUpperCase()}
              </div>
              <div>
                <div className="text-white text-sm font-medium">{user.name || user.email}</div>
                {user.name && (
                  <div className="text-zinc-500 text-xs">{user.email}</div>
                )}
              </div>
            </button>
          ))}
        </div>

        {!showAdd ? (
          <button
            onClick={() => setShowAdd(true)}
            className="w-full text-sm text-zinc-500 hover:text-white py-2 transition-colors"
          >
            + Add new user
          </button>
        ) : (
          <form onSubmit={addUser} className="space-y-2 border-t border-zinc-700 pt-4">
            <input
              type="email"
              placeholder="Email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-500"
              required
            />
            <input
              type="text"
              placeholder="Name (optional)"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-500"
            />
            <div className="flex gap-2">
              <button
                type="submit"
                className="flex-1 bg-white text-zinc-900 font-medium rounded-lg px-3 py-2 text-sm hover:bg-zinc-100 transition-colors"
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="flex-1 bg-zinc-800 text-zinc-400 font-medium rounded-lg px-3 py-2 text-sm hover:bg-zinc-700 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
