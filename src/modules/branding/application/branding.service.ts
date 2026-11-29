import type { Prisma } from "@/generated/prisma/client";
import {
  ASSET_KIND,
  ASSET_SLOTS,
  type BrandingAssetSlot,
  type BrandingSettings,
} from "@/lib/branding/branding.constants";
import {
  coerceBranding,
  SaveBrandingSchema,
  type SaveBrandingInput,
} from "@/lib/branding/branding.schemas";
import { parseRequest } from "@/shared/application/validation";
import { runWithRepositoryUnitOfWork } from "@/shared/infrastructure/database";
import type { SharedDeps } from "@/shared/infrastructure/di/shared-deps";
import {
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "@/shared/infrastructure/errors";

import { checkBrandingImage } from "./image-check";

const MODULE = "branding";
const ENTITY = "BrandingSetting";
/** Files nobody saved are removed once they are this old. */
const STAGED_FILE_LIFETIME_MS = 24 * 60 * 60 * 1000;

export type BrandingDto = BrandingSettings & { isConfigured: boolean };

type AssetColumns = {
  logoLightAssetId: string | null;
  logoDarkAssetId: string | null;
  iconAssetId: string | null;
};

/** Reads one business's branding (the caller is already inside its scope). */
export async function readBranding(tx: Prisma.TransactionClient): Promise<BrandingDto> {
  const row = await tx.brandingSetting.findFirst();
  return { ...coerceBranding(row as Record<string, unknown> | null), isConfigured: row !== null };
}

function previousIds(row: AssetColumns | null): string[] {
  if (row === null) {
    return [];
  }
  return [row.logoLightAssetId, row.logoDarkAssetId, row.iconAssetId].filter(
    (id): id is string => id !== null,
  );
}

export class BrandingService {
  constructor(
    private readonly deps: SharedDeps,
    private readonly userId: string | undefined,
  ) {}

  async get(): Promise<BrandingDto> {
    return runWithRepositoryUnitOfWork(this.deps, ({ tx }) => readBranding(tx));
  }

  /** Stages an upload: stored, but not used until a save points to it. */
  async stageAsset(
    slot: BrandingAssetSlot,
    bytes: Uint8Array,
  ): Promise<{ id: string; slot: BrandingAssetSlot; contentType: string; byteSize: number }> {
    this.requireUser();
    const checked = checkBrandingImage(slot, bytes);

    return runWithRepositoryUnitOfWork(this.deps, async ({ tx }) => {
      const created = await tx.brandingAsset.create({
        data: {
          kind: ASSET_KIND[slot],
          contentType: checked.contentType,
          byteSize: checked.byteSize,
          data: Buffer.from(bytes),
        },
        select: { id: true },
      });
      return { id: created.id, slot, ...checked };
    });
  }

  async getAsset(id: string): Promise<{ contentType: string; data: Buffer }> {
    return runWithRepositoryUnitOfWork(this.deps, async ({ tx }) => {
      const asset = await tx.brandingAsset.findUnique({
        where: { id },
        select: { contentType: true, data: true },
      });
      if (asset === null) {
        throw new NotFoundError({ message: "Image not found" });
      }
      return { contentType: asset.contentType, data: Buffer.from(asset.data) };
    });
  }

  /** Saves the whole draft at once; nothing changes if any part is refused. */
  async save(input: unknown): Promise<BrandingDto> {
    const data: SaveBrandingInput = parseRequest(SaveBrandingSchema, input);
    const userId = this.requireUser();

    return runWithRepositoryUnitOfWork(this.deps, async ({ tx, deps }) => {
      const before = await tx.brandingSetting.findFirst();

      // Every chosen file must be this business's, and the right kind.
      for (const slot of ASSET_SLOTS) {
        const id = data.assets[slot];
        if (id === null) {
          continue;
        }
        const asset = await tx.brandingAsset.findUnique({
          where: { id },
          select: { kind: true },
        });
        if (asset === null || asset.kind !== ASSET_KIND[slot]) {
          throw new ValidationError({
            message: "One of the images is missing. Upload it again, then save.",
          });
        }
      }

      const values = {
        ...data.look,
        ...data.printout,
        logoLightAssetId: data.assets.logoLight,
        logoDarkAssetId: data.assets.logoDark,
        iconAssetId: data.assets.icon,
        updatedById: userId,
      };

      const saved = before
        ? await tx.brandingSetting.update({ where: { id: before.id }, data: values })
        : await tx.brandingSetting.create({ data: values });

      // Files no longer used (replaced or removed) and old staged files that
      // nobody saved are deleted; the ones now in use stay.
      const keep = ASSET_SLOTS.map((slot) => data.assets[slot]).filter(
        (id): id is string => id !== null,
      );
      await tx.brandingAsset.deleteMany({
        where: {
          id: { notIn: keep },
          OR: [
            { id: { in: previousIds(before) } },
            { createdAt: { lt: new Date(Date.now() - STAGED_FILE_LIFETIME_MS) } },
          ],
        },
      });

      await deps.auditLogger.log({
        module: MODULE,
        entityName: ENTITY,
        recordId: saved.id,
        action: before ? "UPDATE" : "CREATE",
        status: "SUCCESS",
        newValues: { ...data.look, ...data.printout, assets: data.assets },
      });

      return readBranding(tx);
    });
  }

  private requireUser(): string {
    if (this.userId === undefined) {
      throw new UnauthorizedError({ message: "User context is required" });
    }
    return this.userId;
  }
}
