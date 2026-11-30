import { z } from 'zod';

export const VapidKeySchema = z.object({ publicKey: z.string() }).strict();
export const NotificationPreferencesSchema = z.object({
  notificationPrefs: z.object({}).passthrough(),
}).passthrough();
export const NotificationTestSchema = z.object({}).passthrough();
