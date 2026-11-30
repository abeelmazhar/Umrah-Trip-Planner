import { z } from 'zod';

// Trip JSON includes calculated insights and nested lists. Checking the id
// and keeping the rest avoids a development-only parse failure on a new field.
export const TripSchema = z.object({ _id: z.string() }).passthrough();
export const TripListSchema = z.array(TripSchema);
export const QuoteSchema = z.object({}).passthrough();
export const RitualSchema = z.object({}).passthrough();
export const ChecklistItemSchema = z.object({ _id: z.string() }).passthrough();
export const ShareTokenSchema = z.object({ shareToken: z.string() }).strict();
