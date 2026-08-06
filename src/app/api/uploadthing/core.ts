import { auth } from "@clerk/nextjs/server";
import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UploadThingError } from "uploadthing/server";
import { z } from "zod";
import { MUTATIONS, QUERIES } from "~/server/db/queries";
import {
  ACCOUNT_STORAGE_LIMIT_BYTES,
  USER_STORAGE_QUOTA_BYTES,
  checkQuota,
} from "~/lib/storage";

const f = createUploadthing();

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

      // Reject before any bytes transfer. Two ceilings: the user's own quota,
      // and the UploadThing plan limit for the whole app. Without the second
      // one, the first user to fill up the plan makes every other user's upload
      // fail inside UploadThing with an error we don't control.
      const incomingBytes = files.reduce((total, file) => total + file.size, 0);
      const [usedBytes, accountUsedBytes] = await Promise.all([
        QUERIES.getStorageUsedByUser(user.userId),
        QUERIES.getStorageUsedByAccount(),
      ]);

      const userQuota = checkQuota({
        usedBytes,
        incomingBytes,
        limitBytes: USER_STORAGE_QUOTA_BYTES,
        label: "Your storage",
      });
      //eslint-disable-next-line @typescript-eslint/only-throw-error
      if (!userQuota.allowed) throw new UploadThingError(userQuota.message ?? "Storage limit reached.");

      const accountQuota = checkQuota({
        usedBytes: accountUsedBytes,
        incomingBytes,
        limitBytes: ACCOUNT_STORAGE_LIMIT_BYTES,
        label: "App storage",
      });
      //eslint-disable-next-line @typescript-eslint/only-throw-error
      if (!accountQuota.allowed) throw new UploadThingError(accountQuota.message ?? "Storage limit reached.");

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
