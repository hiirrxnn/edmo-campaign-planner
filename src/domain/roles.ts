/** Who may do what. Two roles, one permission: using the planner. */

export type Role = "marketing" | "advisor";

export const ROLE_LABELS: Record<Role, string> = {
  marketing: "Marketing",
  advisor: "Admissions advisor",
};

const PLANNER_ROLES: ReadonlySet<Role> = new Set(["marketing"]);

export const canUsePlanner = (role: Role) => PLANNER_ROLES.has(role);

export interface User {
  id: string;
  name: string;
  email: string;
  title: string;
  role: Role;
}
