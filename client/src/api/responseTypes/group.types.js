import { z } from 'zod';

export const GroupSchema = z.object({ _id: z.string() }).passthrough();
export const GroupListSchema = z.array(GroupSchema);
export const GroupCodeSchema = z.object({ code: z.string() }).strict();
export const LocationShareSchema = z.object({ until: z.string() }).passthrough();
