import { z } from 'zod';

const record = z.object({}).passthrough();

export const HotelListSchema = z.array(z.object({ _id: z.string() }).passthrough());
export const MetaSchema = record;
export const BestTimesSchema = z.array(record);
export const ZiyaratSchema = z.object({
  city: z.string(),
  date: z.string(),
  places: z.array(z.object({ id: z.string() }).passthrough()),
}).passthrough();
export const ZiyaratRouteSchema = z.object({
  stops: z.array(record),
}).passthrough();
