import { z } from 'zod';
import { ROLES } from './roles.js';

/** Avatar colours an employee can pick, all from the Loons Santa palette. */
export const AVATAR_COLORS = ['#B93643', '#D8AE61', '#173C37', '#21524A', '#3B5BA5', '#7A4E9E', '#C46A2D', '#5FA88A'] as const;

export const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid work email')),
  password: z.string().min(1, 'Enter your password').max(200),
});
export type LoginInput = z.infer<typeof LoginSchema>;

const text = (max: number) => z.string().trim().max(max, `Keep it under ${max} characters`);

export const UpdateProfileSchema = z
  .object({
    name: text(60).min(2, 'Your name needs at least 2 characters'),
    title: text(60),
    team: text(60),
    bio: text(280),
    avatarColor: z.enum(AVATAR_COLORS),
  })
  .partial();
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;

export const UpdateRoleSchema = z.object({ role: z.enum(ROLES) });
export type UpdateRoleInput = z.infer<typeof UpdateRoleSchema>;
