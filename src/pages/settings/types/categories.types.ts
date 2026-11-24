export interface Category {
  id: string | number;
  code: string;
  name: string;
  description?: string | null;
}

export type CategoryFormValues = Omit<Category, "id">;
