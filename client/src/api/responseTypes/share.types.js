import { z } from 'zod';

export const SharedTripSchema = z.object({
  stays: z.array(z.object({}).passthrough()),
}).passthrough();

export const LostCardSchema = z.object({}).passthrough();
