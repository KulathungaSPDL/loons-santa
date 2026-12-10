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

const phoneField = text(30).regex(/^[+()\d\s-]*$/, 'Use digits, spaces, +, - or brackets only');
const passwordField = z.string().min(8, 'Use at least 8 characters').max(200);

/** Admin: create a team member with a login. */
export const CreateEmployeeSchema = z.object({
  name: text(60).min(2, 'Enter a name (at least 2 characters)'),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address')),
  password: passwordField,
  title: text(60).default(''),
  team: text(60).default(''),
  role: z.enum(ROLES).default('EMPLOYEE'),
  phone: phoneField.default(''),
  address: text(300).default(''),
});
export type CreateEmployeeInput = z.input<typeof CreateEmployeeSchema>;

/** Admin: edit a team member. Send `password` only to set a new one. */
export const UpdateEmployeeSchema = z.object({
  name: text(60).min(2, 'Enter a name (at least 2 characters)'),
  email: z.string().trim().toLowerCase().max(254).pipe(z.email('Enter a valid email address')),
  password: passwordField,
  title: text(60),
  team: text(60),
  role: z.enum(ROLES),
  phone: phoneField,
  address: text(300),
}).partial();
export type UpdateEmployeeInput = z.infer<typeof UpdateEmployeeSchema>;

export const UpdateRoleSchema = z.object({ role: z.enum(ROLES) });
export type UpdateRoleInput = z.infer<typeof UpdateRoleSchema>;
