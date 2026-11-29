import type { DbClient } from "@/shared/infrastructure/database/prisma-types";

import { noopNotificationService } from "../noop-notification-service";

export const mockNotificationDb = {
  user: {
    findMany: async () => [],
  },
  // Order services check the customer and products are active (assertBookable).
  customer: {
    findUnique: async () => null,
  },
  product: {
    findMany: async () => [],
  },
  // Posting a payment checks whether it was paid from an advance.
  advanceApplication: {
    findUnique: async () => null,
  },
} as unknown as DbClient;

export const mockNotificationWriteScopeDeps = {
  notificationService: noopNotificationService,
  db: mockNotificationDb,
} as const;
