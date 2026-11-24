export type RoleUserStatus = "active" | "inactive";

export interface RoleUser {
  id: string | number;
  rawId?: string;
  username: string;
  password?: string;
  fullName: string;
  identityNumber: string;
  phone: string;
  email: string;
  role: string;
  roleId?: string | null;
  status: RoleUserStatus;
  timezone: string;
  updatedAt: string;
  organizationId?: string | null;
  facilityId?: string | null;
  isAssigned?: boolean;
}

export interface RoleUserFormValues {
  username: string;
  password?: string;
  fullName: string;
  identityNumber: string;
  phone: string;
  email: string;
  role: string;
  roleId?: string | null;
  status: RoleUserStatus;
  timezone: string;
}
