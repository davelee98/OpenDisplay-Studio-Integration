/** An error of the harness's backend, with the code the panel shows a message for. */
export const refusal = (code: string, message: string): Error =>
  Object.assign(new Error(message), { code });
