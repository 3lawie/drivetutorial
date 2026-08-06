import { auth } from "@clerk/nextjs/server";
import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UploadThingError } from "uploadthing/server";
import { z } from "zod";
import { MUTATIONS, QUERIES } from "~/server/db/queries";

const f = createUploadthing();

/** Total bytes a single user may store. */
export const STORAGE_QUOTA_BYTES = 2 * 1024 * 1024 * 1024; // 2 GB

function formatBytes(bytes: number) {
  const gb = bytes / (1024 * 1024 * 1024);
  if (gb >= 1) return `${gb.toFixed(1)} GB`;
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

//? delete fake auth
//  const auth = (req: Request) => ({ id: "fakeId" }); // Fake auth function

// FileRouter for your app, can contain multiple FileRoutes
export const ourFileRouter = {
  // Define as many FileRoutes as you like, each with a unique routeSlug
  driveUploader: f({
    blob: {
      /**
       * For full list of options and defaults, see the File Route API reference
       * @see https://docs.uploadthing.com/file-routes#route-config
       */
      maxFileSize: "128MB",
      maxFileCount: 20,
    },
  }).input(
    z.object({
      folderId: z.number(),
    }))
    // Set permissions and file types for this FileRoute
    .middleware(async ({ input, files }) => {
      // This code runs on your server before upload
      const user = await auth();

      // If you throw, the user will not be able to upload
      //eslint-disable-next-line @typescript-eslint/only-throw-error
      if (!user.userId) throw new UploadThingError("Unauthorized");

      const folder = await QUERIES.getFolderById(input.folderId, user.userId);

      //eslint-disable-next-line @typescript-eslint/only-throw-error
      if (!folder) throw new UploadThingError("Folder not Found");

      //eslint-disable-next-line @typescript-eslint/only-throw-error
      if (folder.ownerId !== user.userId) throw new UploadThingError("Unauthorized");

      // Reject before the bytes are transferred, so an unbounded account can't
      // run up UploadThing costs. maxFileSize caps a single file; this caps the
      // account total.
      const incomingBytes = files.reduce((total, file) => total + file.size, 0);
      const usedBytes = await QUERIES.getStorageUsedByUser(user.userId);

      if (usedBytes + incomingBytes > STORAGE_QUOTA_BYTES) {
        const remaining = Math.max(0, STORAGE_QUOTA_BYTES - usedBytes);
        //eslint-disable-next-line @typescript-eslint/only-throw-error
        throw new UploadThingError(
          `Storage quota exceeded. ${formatBytes(remaining)} of ${formatBytes(STORAGE_QUOTA_BYTES)} remaining, but this upload needs ${formatBytes(incomingBytes)}.`,
        );
      }

      // Whatever is returned here is accessible in onUploadComplete as `metadata`
      return { userId: user.userId, currentFolderId: input.folderId };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      // This code RUNS ON YOUR SERVER after upload
      await MUTATIONS.createFile({
        file: {
          name: file.name,
          size: file.size,
          url: file.ufsUrl,
          fileKey: file.key,
          parent: metadata.currentFolderId,
          ownerId: metadata.userId,
          createdAt: new Date(),
        },
        userId: metadata.userId,
      });


      // !!! Whatever is returned here is sent to the client side `onClientUploadComplete` callback
      return { uploadedBy: metadata.userId };
    }),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
