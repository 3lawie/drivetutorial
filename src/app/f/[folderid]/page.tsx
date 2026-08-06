import DriveContents from "./drive-contents";
import { QUERIES } from "~/server/db/queries";
import { auth } from "@clerk/nextjs/server";
import { notFound, redirect } from "next/navigation";
import { parseFolderId } from "~/lib/folder-id";
import { storageUsage, USER_STORAGE_QUOTA_BYTES } from "~/lib/storage";

export default async function GoogleDriveClone(
    props: {
        params: Promise<{
            folderid: string
        }>
    }) {
    const params = await props.params;
    const session = await auth();

    if (!session.userId) {
        return redirect("/sign-in");
    }

    // A malformed id is indistinguishable from a folder that doesn't exist, as
    // far as the visitor is concerned — render the same 404 either way.
    const parsedFolderId = parseFolderId(params.folderid);
    if (parsedFolderId === null) {
        notFound();
    }

    // Ownership is enforced here: getFolderById filters on ownerId, so another
    // user's folder id 404s rather than leaking that it exists.
    const folder = await QUERIES.getFolderById(parsedFolderId, session.userId);
    if (!folder) {
        notFound();
    }

    const [files, folders, parents, usedBytes] = await Promise.all
        ([
            QUERIES.getFiles(parsedFolderId, session.userId),
            QUERIES.getFolders(parsedFolderId, session.userId),
            QUERIES.getAllParentsForFolders(parsedFolderId, session.userId),
            QUERIES.getStorageUsedByUser(session.userId)
        ]);

    // Usage is derived here rather than in the client component so the numbers
    // shown are the same ones the upload middleware enforces against.
    const usage = storageUsage({ usedBytes, limitBytes: USER_STORAGE_QUOTA_BYTES });

    return <DriveContents
        files={files}
        folders={folders}
        parents={parents}
        currentFolderId={parsedFolderId}
        usage={usage}
    ></DriveContents>
}
