import { DriveSkeleton } from "~/components/drive-skeleton";

/**
 * `/drive` renders no markup of its own — it authenticates, onboards, then
 * redirects. Without this the visitor stares at the previous page for the length
 * of a Clerk call plus two DB round trips.
 */
export default function Loading() {
  return <DriveSkeleton />;
}
