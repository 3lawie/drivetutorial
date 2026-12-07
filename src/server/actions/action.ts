"use server"

import { auth } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";
import { MUTATIONS, QUERIES } from "../db/queries";
import { type ActionResult, createFolderInput, firstIssue, itemId, renameInput } from "~/lib/action-input";

// Server actions are public endpoints, so every one:
//  1. checks the session,
//  2. validates its input (the TypeScript types are not enforced over HTTP),
//  3. returns an ActionResult instead of throwing, so the UI can show the
//     real reason and roll back its optimistic update.
//
// The route folder is `src/app/f/[folderid]` (lowercase). revalidatePath
// needs the exact segment name, so "[folderId]" silently matched nothing.
const DRIVE_ROUTE = "/f/[folderid]";

const NOT_SIGNED_IN: ActionResult = { ok: false, error: "You need to sign in again." };

function fail(error: string): ActionResult {
    return { ok: false, error };
}

async function run(label: string, work: () => Promise<ActionResult>): Promise<ActionResult> {
    try {
        const result = await work();
        if (result.ok) revalidatePath(DRIVE_ROUTE, "page");
        return result;
    } catch (error) {
        console.error(`[actions] ${label} failed:`, error);
        return fail("Something went wrong. Please try again.");
    }
}

export async function deleteFile(fileId: number): Promise<ActionResult> {
    const { userId } = await auth();
    if (!userId) return NOT_SIGNED_IN;
    const id = itemId.safeParse(fileId);
    if (!id.success) return fail("Invalid file id");

    return run("deleteFile", async () => {
        const result = await MUTATIONS.deleteFile(id.data, userId);
        return result.error ? fail(result.error) : { ok: true };
    });
}

export async function deleteFolderAction(folderId: number): Promise<ActionResult> {
    const { userId } = await auth();
    if (!userId) return NOT_SIGNED_IN;
    const id = itemId.safeParse(folderId);
    if (!id.success) return fail("Invalid folder id");

    return run("deleteFolder", async () => {
        const folder = await QUERIES.getFolderById(id.data, userId);
        if (!folder) return fail("Folder not found");
        // Deleting the root would orphan every file and leave the user with
        // no drive to land on.
        if (folder.parent === null) return fail("Your root folder can't be deleted");

        await MUTATIONS.deleteFolder(id.data, userId);
        return { ok: true };
    });
}

export async function createFolderAction(name: string, parentId: number): Promise<ActionResult> {
    const { userId } = await auth();
    if (!userId) return NOT_SIGNED_IN;
    const input = createFolderInput.safeParse({ name, parentId });
    if (!input.success) return fail(firstIssue(input.error));

    return run("createFolder", async () => {
        const parent = await QUERIES.getFolderById(input.data.parentId, userId);
        if (!parent) return fail("Parent folder not found");

        await MUTATIONS.createFolder({
            folder: { name: input.data.name, ownerId: userId, parent: input.data.parentId },
        });
        return { ok: true };
    });
}

export async function renameFileAction(name: string, fileId: number): Promise<ActionResult> {
    const { userId } = await auth();
    if (!userId) return NOT_SIGNED_IN;
    const input = renameInput.safeParse({ name, id: fileId });
    if (!input.success) return fail(firstIssue(input.error));

    return run("renameFile", async () => {
        const file = await QUERIES.getFileById(input.data.id, userId);
        if (!file) return fail("File not found");

        await MUTATIONS.renameFile(input.data.name, input.data.id, userId);
        return { ok: true };
    });
}

export async function renameFolderAction(name: string, folderId: number): Promise<ActionResult> {
    const { userId } = await auth();
    if (!userId) return NOT_SIGNED_IN;
    const input = renameInput.safeParse({ name, id: folderId });
    if (!input.success) return fail(firstIssue(input.error));

    return run("renameFolder", async () => {
        const folder = await QUERIES.getFolderById(input.data.id, userId);
        if (!folder) return fail("Folder not found");

        await MUTATIONS.renameFolder(input.data.name, input.data.id, userId);
        return { ok: true };
    });
}
