// `server-only` exists to make a build fail when server code is pulled into a
// client bundle. Under Vitest there is no bundle and no client, so the real
// package's throw is pure obstruction. Aliased to this in
// vitest.integration.config.ts.
export {};
