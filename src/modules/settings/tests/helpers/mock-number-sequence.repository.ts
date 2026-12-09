import { vi } from "vitest";

import { NumberSequence } from "@/modules/settings/domain/number-sequence.entity";
import type { INumberSequenceRepository } from "@/modules/settings/domain/number-sequence.repository.interface";
import type { GeneratedNumberResult } from "@/modules/settings/domain/number-sequence.types";
import type { DocumentType } from "@/modules/settings/domain/settings.constants";
import type { CompanySettingId, DocumentSequenceId } from "@/shared/domain/ids";

/**
 * Typed stub for application tests that inject INumberSequenceRepository.
 * Create flows typically pass an explicit document number, so
 * generateNextNumber is unused unless overridden via Partial.
 */
export function createMockNumberSequenceRepository(
  overrides: Partial<INumberSequenceRepository> = {},
): INumberSequenceRepository {
  return {
    findById: vi.fn().mockResolvedValue(null),
    findAll: vi.fn().mockResolvedValue([]),
    findByDocumentType: vi.fn().mockResolvedValue(null),
    update: vi.fn().mockRejectedValue(
      new Error("INumberSequenceRepository.update is not stubbed in this test"),
    ),
    generateNextNumber: vi
      .fn<INumberSequenceRepository["generateNextNumber"]>()
      .mockRejectedValue(
        new Error(
          "INumberSequenceRepository.generateNextNumber was called without a stub; provide a document number or override generateNextNumber",
        ),
      ),
    ...overrides,
  } satisfies INumberSequenceRepository;
}

/** A complete generateNextNumber result for stubs that only care about the formatted number. */
export function stubGeneratedNumber(
  formattedNumber: string,
  documentType: DocumentType = "EXTERNAL_RENTAL_AGREEMENT",
): GeneratedNumberResult {
  return {
    formattedNumber,
    number: 1,
    sequence: NumberSequence.reconstitute({
      id: "00000000-0000-4000-8000-000000000999" as DocumentSequenceId,
      companySettingId: "00000000-0000-4000-8000-000000000101" as CompanySettingId,
      documentType,
      prefix: "ERA-",
      suffix: null,
      startingNumber: 1,
      currentNumber: 2,
      paddingLength: 1,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
    }),
  };
}
