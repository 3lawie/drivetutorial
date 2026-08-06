import DriveContents from "./drive-contents";
import { QUERIES } from "~/server/db/queries";
import { auth } from "@clerk/nextjs/server";
import { notFound, redirect } from "next/navigation";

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

    const cleanId = params.folderid?.trim();
    const parsedFolderId = Number(cleanId);

    // A malformed id is indistinguishable from a folder that doesn't exist, as
    // far as the visitor is concerned — render the same 404 either way.
    if (!cleanId || !Number.isInteger(parsedFolderId) || parsedFolderId < 0) {
        notFound();
    }

    // Ownership is enforced here: getFolderById filters on ownerId, so another
    // user's folder id 404s rather than leaking that it exists.
    const folder = await QUERIES.getFolderById(parsedFolderId, session.userId);
    if (!folder) {
        notFound();
    }

    const [files, folders, parents] = await Promise.all
        ([
            QUERIES.getFiles(parsedFolderId, session.userId),
            QUERIES.getFolders(parsedFolderId, session.userId),
            QUERIES.getAllParentsForFolders(parsedFolderId, session.userId)
        ]);

    return <DriveContents
        files={files}
        folders={folders}
        parents={parents}
        currentFolderId={parsedFolderId}
    ></DriveContents>
}
