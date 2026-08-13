import Dexie, { type EntityTable } from "dexie";
import type {
  CustomCatalogItem,
  Drawing,
  DrawingFile,
  Project,
  SystemTag,
  TakeoffItem,
} from "./types";

export class TakeoffDB extends Dexie {
  projects!: EntityTable<Project, "id">;
  drawings!: EntityTable<Drawing, "id">;
  drawingFiles!: EntityTable<DrawingFile, "id">;
  takeoffs!: EntityTable<TakeoffItem, "id">;
  systems!: EntityTable<SystemTag, "id">;
  customItems!: EntityTable<CustomCatalogItem, "id">;

  constructor() {
    super("mec-takeoff");
    this.version(1).stores({
      projects: "id, updatedAt, name",
      drawings: "id, projectId, fileId",
      drawingFiles: "id",
      takeoffs: "id, projectId, drawingId, catalogItemId",
      systems: "id, projectId",
      customItems: "id, trade, code",
    });
  }
}

export const db = new TakeoffDB();

export async function deleteProjectCascade(projectId: string): Promise<void> {
  const drawings = await db.drawings.where("projectId").equals(projectId).toArray();
  const fileIds = [...new Set(drawings.map((d) => d.fileId))];
  await db.transaction(
    "rw",
    [db.projects, db.drawings, db.drawingFiles, db.takeoffs, db.systems],
    async () => {
      await db.takeoffs.where("projectId").equals(projectId).delete();
      await db.systems.where("projectId").equals(projectId).delete();
      await db.drawings.where("projectId").equals(projectId).delete();
      for (const fid of fileIds) {
        const stillUsed = await db.drawings.where("fileId").equals(fid).count();
        if (stillUsed === 0) await db.drawingFiles.delete(fid);
      }
      await db.projects.delete(projectId);
    },
  );
}
