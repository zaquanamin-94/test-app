import { ZodError } from "zod";

/**
 * Helper function to convert Zod errors to a user-friendly message
 */
export function zodErrorToMessage(error: ZodError): string {
  const firstIssue = error.issues[0];
  if (!firstIssue) return "Invalid input";

  const path = firstIssue.path.join(".");
  const message = firstIssue.message;
  
  return path ? `${path}: ${message}` : message;
}
