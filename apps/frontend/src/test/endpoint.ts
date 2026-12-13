import { apiUrl } from "@/lib/api-url";

export const endpoint = (path: string) => apiUrl(path).href;
