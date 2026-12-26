/** An error of the harness's backend, with the code the panel shows a message for. */
export const refusal = (
  code: string,
  message: string,
  details?: Record<string, unknown>
): Error =>
  Object.assign(new Error(message), {
    code,
    ...(details && { translation_placeholders: details }),
  });
