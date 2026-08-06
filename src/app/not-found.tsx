import Link from "next/link";
import { FolderX } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface-0 px-4">
      <div className="max-w-md rounded-xl bg-surface-1 p-8 text-center">
        <FolderX className="mx-auto mb-4 text-amber-200/80" size={48} />
        <h1 className="mb-2 text-2xl font-semibold text-zinc-100">404 — Not found</h1>
        <p className="mb-4 text-zinc-300">
          The folder or file you are looking for does not exist or you do not have access.
        </p>
        <Link
          href="/"
          className="rounded-lg border border-gray-700/50 bg-surface-2 px-4 py-2.5 text-sm font-medium text-gray-300 transition-all duration-200 hover:bg-surface-3 hover:text-white"
        >
          Back to My Drive
        </Link>
      </div>
    </div>
  );
}
