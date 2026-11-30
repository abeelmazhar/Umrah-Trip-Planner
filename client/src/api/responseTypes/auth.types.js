import { z } from 'zod';

const UserSchema = z.object({
  _id: z.string(),
  email: z.string(),
}).passthrough();

export const AuthResponseSchema = z.object({
  token: z.string(),
  user: UserSchema,
}).strict();

export const MeSchema = z.object({
  user: UserSchema,
}).strict();
