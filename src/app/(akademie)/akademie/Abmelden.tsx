"use client";

import { signOut } from "next-auth/react";

export function Abmelden() {
  return (
    <button
      onClick={() => signOut({ callbackUrl: "/login" })}
      className="text-xs text-[#5b6b7f] hover:text-[#c9d4e4] transition-colors"
    >
      Abmelden
    </button>
  );
}
