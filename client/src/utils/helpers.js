// Shared response helpers. Components use these instead of reading Axios errors.

export function getErrorMessage(error, fallback = 'Something went wrong') {
  return error?.response?.data?.message || error?.message || fallback;
}

export function getSafeParseDataAndLogIfError(parsed) {
  if (!parsed.success) {
    console.error(parsed.error);
    throw new Error('Error in parsing response.');
  }
  return parsed.data;
}

// Zod runs in development only, so a strict check never blocks a production response.
export function readData(schema, data) {
  if (!import.meta.env.DEV) return data;
  return getSafeParseDataAndLogIfError(schema.safeParse(data));
}
