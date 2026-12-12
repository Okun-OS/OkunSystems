"use client";

import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";

export function Abmelden() {
  return (
    <button
      type="button"
      onClick={() => signOut({ callbackUrl: "/login" })}
      className="flex items-center gap-1.5 text-[#8b9bb0] transition-colors hover:text-[#f4f8fd]"
    >
      <LogOut size={13} aria-hidden /> Abmelden
    </button>
  );
}
