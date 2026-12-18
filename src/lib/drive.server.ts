import type { ActionResult } from "./app-types";

export async function scanDriveForUser(_userId: string): Promise<ActionResult> {
  return {
    ok: false,
    message: "Drive discovery is not configured yet. Connect Google Drive and complete the backend setup before scanning; no files were read or uploaded.",
  };
}