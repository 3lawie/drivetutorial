import { ArrowRight, Cloud } from "lucide-react"
import { Button } from "~/components/ui/button"
import Link from "next/link"
import { formatBytes, USER_STORAGE_QUOTA_BYTES } from "~/lib/storage"

/**
 * Deliberately static (`○` in the build output, not `ƒ`).
 *
 * This page used to call Clerk `auth()` and then read *and write* SingleStore
 * before the first byte, purely to compute one button's href — which made the
 * whole landing page dynamic and put a DB round trip in front of the LCP
 * element (the hero <h1>). `/drive` already runs byte-identical onboarding
 * logic and redirects, so the button just points there and the auth/DB work
 * happens only for visitors who actually click it.
 *
 * Keep this file free of `auth()`, `headers()`, `cookies()` and any DB call —
 * any one of them silently opts the route back into dynamic rendering.
 */
export default function Home() {
  return (
    <div className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden bg-zinc-950 p-6 md:p-10">
      {/* Background accents */}
      <div className="absolute inset-0 bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950" />
      <div className="absolute -left-20 top-1/3 h-[300px] w-[300px] rounded-full bg-amber-900/10 blur-3xl" />
      <div className="absolute bottom-1/4 right-1/4 h-[250px] w-[250px] rounded-full bg-red-950/10 blur-3xl" />
      <div className="absolute left-1/3 top-1/4 h-[400px] w-[400px] rounded-full bg-violet-950/10 blur-3xl" />

      {/* Logo - Responsive positioning */}
      <div className="absolute left-6 top-6 z-10 flex items-center gap-2 md:left-8 md:top-8">
        <Cloud className="h-5 w-5 text-amber-200/80" />
        <span className="text-lg font-bold text-zinc-200">T3 Drive FST</span>
      </div>

      {/* Main content - Flex column on mobile, row on desktop */}
      <div className="relative z-10 flex w-full max-w-7xl flex-col items-center justify-between gap-12 md:flex-row md:gap-8">
        {/* Left side - Main message */}
        <div className="max-w-xl text-center md:text-left">
          <h1 className="text-4xl font-bold tracking-tight text-zinc-100 md:text-5xl lg:text-6xl">
            <span className="bg-gradient-to-r from-amber-200/90 via-zinc-200 to-violet-200/90 bg-clip-text text-transparent">
              Cloud storage
            </span>{" "}
            reimagined for speed
          </h1>
          <p className="mt-4 text-base text-zinc-400 md:text-lg">
            T3 Drive FST delivers lightning-fast cloud storage with uncompromising security. Store, share, and
            collaborate in one seamless experience.
          </p>
          <div className="mt-8 flex justify-center md:justify-start">
            <Link href="/drive" className="w-full">
              <Button
                className="w-full rounded-[6px] bg-gradient-to-r from-zinc-800 via-zinc-800 to-zinc-900 px-8 py-6 text-base text-zinc-100 hover:from-zinc-700 hover:to-zinc-800 md:text-lg"
              >
                Get Started <ArrowRight className="ml-2 h-5 w-5 text-amber-200/80" />
              </Button>
            </Link>
          </div>
        </div>

        {/* Right side - Visual element */}
        <div className="relative hidden w-full max-w-sm md:block">
          <div className="relative h-[350px] w-full overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/50 shadow-2xl backdrop-blur-sm">
            <div className="absolute inset-0 bg-gradient-to-br from-zinc-900 via-zinc-900 to-zinc-800 opacity-80" />

            <div className="absolute -right-20 -top-20 h-40 w-40 rounded-full bg-red-900/10 blur-3xl" />
            <div className="absolute -bottom-10 -left-10 h-40 w-40 rounded-full bg-amber-900/10 blur-3xl" />

            <div className="absolute inset-0 flex items-center justify-center">
              <div className="relative">
                <Cloud className="h-24 w-24 text-zinc-700" />
                <div className="absolute -right-2 -top-2 h-4 w-4 rounded-full bg-gradient-to-r from-amber-500/40 to-red-500/40 blur-sm" />
                <div className="absolute -bottom-1 -left-1 h-3 w-3 rounded-full bg-gradient-to-r from-violet-500/40 to-violet-400/40 blur-sm" />
              </div>
            </div>

            {/* The real allowance, not decoration. This used to read "75% of 1TB
                used" over a 3/4-filled bar — a figure that was invented and now
                contradicts the enforced limits. A static page has no usage to
                show, so it advertises the quota and leaves the bar empty; the
                actual used/limit bar lives in the drive header, where the number
                is real. */}
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-zinc-950 to-transparent p-6 pt-12">
              <div className="h-2 w-full rounded-full bg-zinc-800" />
              <p className="mt-2 text-xs text-zinc-500">
                {formatBytes(USER_STORAGE_QUOTA_BYTES)} of free storage, per account
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="absolute bottom-6 left-0 right-0 z-10 flex justify-center px-4">
        <div className="text-xs text-zinc-500">© 2025 T3 Drive FST. All rights reserved.</div>
      </div>
    </div>
  )
}