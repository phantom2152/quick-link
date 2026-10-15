import type { Context } from "hono";

// Shared validation-failure hook for zValidator.
// Keeps the API's { error: string } shape with a 400.
// Pass `message` to use one fixed message for every failure of that schema.
export function badRequest(message?: string) {
  return (
    result: { success: boolean; error?: any },
    c: Context,
  ): Response | undefined => {
    if (result.success) return undefined;
    return c.json(
      {
        error:
          message ?? result.error?.issues?.[0]?.message ?? "Invalid request",
      },
      400,
    );
  };
}
