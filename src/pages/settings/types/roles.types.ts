export interface Role {
  id: string | number;
  name: string;
  code: string;
  description: string;
  updatedAt: string;
  isSystemRole?: boolean;
}

export type RoleFormValues = Pick<Role, "name" | "code" | "description">;
