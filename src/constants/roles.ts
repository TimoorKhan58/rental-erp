/**
 * Application user roles — permissions will be implemented in a future milestone.
 */
export const USER_ROLES = {
  OWNER: "owner",
  MANAGER: "manager",
  WORKER: "worker",
  ACCOUNTANT: "accountant",
  VIEWER: "viewer",
} as const;

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const USER_ROLE_LIST: UserRole[] = [
  USER_ROLES.OWNER,
  USER_ROLES.MANAGER,
  USER_ROLES.WORKER,
  USER_ROLES.ACCOUNTANT,
  USER_ROLES.VIEWER,
];

export const DEFAULT_USER_ROLE: UserRole = USER_ROLES.VIEWER;

export const USER_ROLE_LABELS: Record<UserRole, string> = {
  [USER_ROLES.OWNER]: "Owner",
  [USER_ROLES.MANAGER]: "Manager",
  [USER_ROLES.WORKER]: "Worker",
  [USER_ROLES.ACCOUNTANT]: "Accountant",
  [USER_ROLES.VIEWER]: "Viewer",
};

/** What each role can do, in plain words, shown while choosing a role. */
export const USER_ROLE_SUMMARIES: Record<UserRole, string> = {
  [USER_ROLES.OWNER]: "Can do everything, including company settings and staff logins.",
  [USER_ROLES.MANAGER]: "Can do everything except company settings and staff logins.",
  [USER_ROLES.WORKER]:
    "Sends out, receives back, counts stock and handles repairs and upkeep. Cannot see invoices, payments or other money.",
  [USER_ROLES.ACCOUNTANT]:
    "Handles invoices, payments, expenses and the accounts. Can look at the rest but not change orders or stock.",
  [USER_ROLES.VIEWER]: "Can look at everything but change nothing.",
};

export function describeRole(role: string | undefined): string {
  return USER_ROLE_SUMMARIES[role as UserRole] ?? "Choose what this person is allowed to do.";
}
