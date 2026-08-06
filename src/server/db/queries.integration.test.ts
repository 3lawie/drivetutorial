import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";

// UploadThing is a paid third party holding real blobs. `deleteFile` calls it,
// so it is replaced before `queries.ts` is imported — otherwise running this
// suite would delete real files. The spy also lets the tests assert which key
// was derived and passed.
const deleteFilesSpy = vi.fn(async () => ({ success: true }));
vi.mock("uploadthing/server", () => ({
  UTApi: class {
    deleteFiles = deleteFilesSpy;
  },
}));

const { MUTATIONS, QUERIES } = await import("~/server/db/queries");
const { cleanupOwner, requireTestDatabase, testOwnerId, KB } = await import(
  "~/server/db/test-support/fixtures"
);

const owner = testOwnerId();
const stranger = testOwnerId();

let rootId: number;

beforeAll(async () => {
  requireTestDatabase();

  const root = await MUTATIONS.createRootFolder(owner);
  if (!root) throw new Error("createRootFolder returned nothing");
  rootId = root.id;
});

afterAll(async () => {
  await cleanupOwner(owner);
  await cleanupOwner(stranger);
});

describe("root folder and onboarding", () => {
  test("createRootFolder returns a usable id", () => {
    expect(rootId).toBeGreaterThan(0);
  });

  test("getRootFolderForUser finds the root and nothing above it", async () => {
    const root = await QUERIES.getRootFolderForUser(owner);

    expect(root?.id).toBe(rootId);
    expect(root?.parent).toBeNull();
  });

  test("getRootFolderForUser returns nothing for a user with no data", async () => {
    await expect(QUERIES.getRootFolderForUser(stranger)).resolves.toBeUndefined();
  });

  test("OnBoardFolders creates the three starter folders", async () => {
    await MUTATIONS.OnBoardFolders(owner, rootId);
    const children = await QUERIES.getFolders(rootId, owner);

    expect(children.map((f) => f.name).sort()).toEqual(["Documents", "Shared", "Trash"]);
  });
});

describe("ownership filtering", () => {
  test("getFolderById hides a folder from a different owner", async () => {
    await expect(QUERIES.getFolderById(rootId, owner)).resolves.toBeDefined();
    await expect(QUERIES.getFolderById(rootId, stranger)).resolves.toBeUndefined();
  });

  test("getFolders returns nothing for a different owner", async () => {
    await expect(QUERIES.getFolders(rootId, stranger)).resolves.toEqual([]);
  });

  test("getAllParentsForFolders refuses to walk another owner's chain", async () => {
    await expect(QUERIES.getAllParentsForFolders(rootId, stranger)).rejects.toThrow(
      "Folder not found",
    );
  });
});

describe("breadcrumbs", () => {
  test("getAllParentsForFolders returns the chain root-first", async () => {
    await MUTATIONS.createFolder({ folder: { name: "Level1", parent: rootId, ownerId: owner } });
    const [level1] = await QUERIES.getFolders(rootId, owner).then((all) =>
      all.filter((f) => f.name === "Level1"),
    );
    if (!level1) throw new Error("Level1 was not created");

    await MUTATIONS.createFolder({
      folder: { name: "Level2", parent: level1.id, ownerId: owner },
    });
    const [level2] = await QUERIES.getFolders(level1.id, owner);
    if (!level2) throw new Error("Level2 was not created");

    const parents = await QUERIES.getAllParentsForFolders(level2.id, owner);

    expect(parents.map((f) => f.name)).toEqual(["Root", "Level1", "Level2"]);
  });
});

describe("storage accounting", () => {
  test("getStorageUsedByUser sums only that user's files", async () => {
    const before = await QUERIES.getStorageUsedByUser(owner);

    await MUTATIONS.createFile({
      userId: owner,
      file: {
        name: "a.bin",
        size: 10 * KB,
        url: "https://example.ufs.sh/f/key-a",
        fileKey: "key-a",
        parent: rootId,
        ownerId: owner,
        createdAt: new Date(),
      },
    });
    await MUTATIONS.createFile({
      userId: owner,
      file: {
        name: "b.bin",
        size: 15 * KB,
        url: "https://example.ufs.sh/f/key-b",
        fileKey: "key-b",
        parent: rootId,
        ownerId: owner,
        createdAt: new Date(),
      },
    });

    await expect(QUERIES.getStorageUsedByUser(owner)).resolves.toBe(before + 25 * KB);
    await expect(QUERIES.getStorageUsedByUser(stranger)).resolves.toBe(0);
  });

  test("getStorageUsedByAccount counts at least this user's bytes", async () => {
    // Asserted as a floor, not an equality: the account total legitimately
    // includes every other row in the database.
    const [user, account] = await Promise.all([
      QUERIES.getStorageUsedByUser(owner),
      QUERIES.getStorageUsedByAccount(),
    ]);

    expect(account).toBeGreaterThanOrEqual(user);
  });
});

describe("deletion", () => {
  test("deleteFile removes the row and deletes the blob by its stored key", async () => {
    deleteFilesSpy.mockClear();

    await MUTATIONS.createFile({
      userId: owner,
      file: {
        name: "doomed.bin",
        size: 1 * KB,
        url: "https://example.ufs.sh/f/doomed-key",
        fileKey: "doomed-key",
        parent: rootId,
        ownerId: owner,
        createdAt: new Date(),
      },
    });

    const files = await QUERIES.getFiles(rootId, owner);
    const doomed = files.find((f) => f.name === "doomed.bin");
    if (!doomed) throw new Error("file was not created");

    await MUTATIONS.deleteFile(doomed.id, owner);

    expect(deleteFilesSpy).toHaveBeenCalledWith("doomed-key");
    await expect(QUERIES.getFileById(doomed.id, owner)).resolves.toBeUndefined();
  });

  test("deleteFile refuses a file belonging to someone else", async () => {
    const files = await QUERIES.getFiles(rootId, owner);
    const victim = files[0];
    if (!victim) throw new Error("expected a file to still exist");

    await expect(MUTATIONS.deleteFile(victim.id, stranger)).resolves.toMatchObject({
      error: "File not found",
    });
    await expect(QUERIES.getFileById(victim.id, owner)).resolves.toBeDefined();
  });

  test("deleteFolder removes nested folders and their files", async () => {
    await MUTATIONS.createFolder({ folder: { name: "Doomed", parent: rootId, ownerId: owner } });
    const doomed = (await QUERIES.getFolders(rootId, owner)).find((f) => f.name === "Doomed");
    if (!doomed) throw new Error("folder was not created");

    await MUTATIONS.createFolder({
      folder: { name: "DoomedChild", parent: doomed.id, ownerId: owner },
    });
    const child = (await QUERIES.getFolders(doomed.id, owner))[0];
    if (!child) throw new Error("child folder was not created");

    await MUTATIONS.createFile({
      userId: owner,
      file: {
        name: "nested.bin",
        size: 1 * KB,
        url: "https://example.ufs.sh/f/nested-key",
        fileKey: "nested-key",
        parent: child.id,
        ownerId: owner,
        createdAt: new Date(),
      },
    });

    await MUTATIONS.deleteFolder(doomed.id, owner);

    await expect(QUERIES.getFolderById(doomed.id, owner)).resolves.toBeUndefined();
    await expect(QUERIES.getFolderById(child.id, owner)).resolves.toBeUndefined();
    await expect(QUERIES.getFiles(child.id, owner)).resolves.toEqual([]);
  });
});

describe("renaming", () => {
  test("renameFolder only touches the owner's folder", async () => {
    await MUTATIONS.createFolder({ folder: { name: "Before", parent: rootId, ownerId: owner } });
    const target = (await QUERIES.getFolders(rootId, owner)).find((f) => f.name === "Before");
    if (!target) throw new Error("folder was not created");

    await MUTATIONS.renameFolder("AfterStranger", target.id, stranger);
    await expect(QUERIES.getFolderById(target.id, owner)).resolves.toMatchObject({
      name: "Before",
    });

    await MUTATIONS.renameFolder("AfterOwner", target.id, owner);
    await expect(QUERIES.getFolderById(target.id, owner)).resolves.toMatchObject({
      name: "AfterOwner",
    });
  });
});
