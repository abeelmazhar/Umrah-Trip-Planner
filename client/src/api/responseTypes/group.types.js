import { z } from 'zod';

export const GroupSchema = z.object({ _id: z.string() }).passthrough();
export const GroupListSchema = z.array(GroupSchema);
export const GroupCodeSchema = z.object({ code: z.string() }).strict();
export const LocationShareSchema = z.object({ until: z.string() }).passthrough();
export const ImportResultSchema = z.object({
  added: z.number(),
  skipped: z.number(),
  errors: z.array(z.object({ row: z.number(), message: z.string() })),
}).strict();
export const RollCallSchema = z.object({
  present: z.array(z.object({}).passthrough()),
  missing: z.array(z.object({}).passthrough()),
}).passthrough();
export const DashboardSchema = z.object({
  counts: z.object({ members: z.number() }).passthrough(),
}).passthrough();
export const AnnouncementSchema = z.object({ text: z.string() }).passthrough();
