import { HTTPError } from "ky";

export const isNotFound = (error: unknown) =>
  error instanceof HTTPError && error.response.status === 404;
