import { ValidationError } from 'class-validator';

export type FieldError = { field: string; messages: string[] };

export function formatValidationErrors(
  errors: ValidationError[],
  parentPath = '',
): FieldError[] {
  const result: FieldError[] = [];
  for (const err of errors) {
    const path = parentPath ? `${parentPath}.${err.property}` : err.property;
    if (err.constraints) {
      result.push({
        field: path,
        messages: Object.values(err.constraints),
      });
    }
    if (err.children?.length) {
      result.push(...formatValidationErrors(err.children, path));
    }
  }
  return result;
}
