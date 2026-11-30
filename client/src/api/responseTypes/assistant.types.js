import { z } from 'zod';

export const AssistantStatusSchema = z.object({
  enabled: z.boolean(),
  dailyLimit: z.number(),
  usedToday: z.number(),
}).strict();

export const AssistantConversationSchema = z.object({
  messages: z.array(z.object({}).passthrough()),
}).passthrough();
