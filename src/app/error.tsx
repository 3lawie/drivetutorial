"use client";

import { useEffect } from "react";
import { TriangleAlert } from "lucide-react";
import Link from "next/link";

type Props = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function ErrorPage({ error, reset }: Props) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-0 px-4">
      <div className="max-w-md rounded-xl bg-surface-1 p-8 text-center">
        <TriangleAlert className="mx-auto mb-4 text-amber-200/80" size={48} />
        <h1 className="mb-2 text-2xl font-semibold text-zinc-100">Something went wrong</h1>
        <p className="mb-4 text-zinc-300">
          An unexpected error has occurred. Please try again or return home.
        </p>
        {error.digest && (
          <pre className="mb-4 overflow-x-auto rounded-lg bg-surface-2 p-2 text-xs text-zinc-400">
            {error.digest}
          </pre>
        )}
        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={reset}
            className="rounded-lg border border-gray-700/50 bg-surface-2 px-4 py-2.5 text-sm font-medium text-gray-300 transition-all duration-200 hover:bg-surface-3 hover:text-white"
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-lg border border-gray-700/50 bg-surface-2 px-4 py-2.5 text-sm font-medium text-gray-300 transition-all duration-200 hover:bg-surface-3 hover:text-white"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
