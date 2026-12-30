"use client";

import { createContext, useContext, useMemo, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";

type Move = { push: (href: string) => void; replace: (href: string) => void };

const MoveContext = createContext<Move | null>(null);

/**
 * The move to another page after a save, with a spinner from the answer until that page shows (#prsfb). It lives in the
 * root layout, not in the form: the button that saved, or the whole pop-up, is often gone by then.
 */
export function MoveAfterSaveProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [isPending, start] = useTransition();
  const move = useMemo<Move>(
    () => ({
      push: (href) => start(() => router.push(href)),
      replace: (href) => start(() => router.replace(href)),
    }),
    [router],
  );
  return (
    <MoveContext.Provider value={move}>
      {children}
      {isPending && (
        <div data-moving aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-20 z-[100] flex justify-center">
          <span className="rounded-full border border-primary bg-surface p-2 text-primary shadow-lg">
            <LoaderCircle className="h-6 w-6 animate-spin" />
          </span>
        </div>
      )}
    </MoveContext.Provider>
  );
}

/** Use instead of `router.push` / `router.replace` once a save has answered (scripts/check-press-feedback.mjs). */
export function useMoveAfterSave() {
  const move = useContext(MoveContext);
  if (!move) throw new Error("useMoveAfterSave needs MoveAfterSaveProvider");
  return move;
}
