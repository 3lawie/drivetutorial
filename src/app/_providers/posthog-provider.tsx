// app/providers.tsx
'use client'

import posthog from 'posthog-js'
import { PostHogProvider as PHProvider } from 'posthog-js/react'
import { useEffect } from 'react'
import { env } from '~/env'
import dynamicLoader from 'next/dynamic'

const SuspendedPostHogPageView = dynamicLoader(
  () => import("./posthogview-tracker"),
  {
    ssr: false,
  }
);

export function PostHogProvider({ children }: { children: React.ReactNode }) {
    useEffect(() => {
      posthog.init(env.NEXT_PUBLIC_POSTHOG_KEY, {
        // Same-origin. The /ingest redirect in netlify.toml decides the region,
        // at the edge, ahead of the Next.js runtime.
        api_host: "/ingest",
        // Only used to build "view in PostHog" links, but it must still name the
        // same region as those redirect targets.
        ui_host: 'https://eu.posthog.com',
        capture_pageview: false // Disable automatic pageview capture, as we capture manually
      })
  }, [])

  return (
    <PHProvider client={posthog}>
        <SuspendedPostHogPageView />
      {children}
    </PHProvider>
  )
}