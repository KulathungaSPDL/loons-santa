import type { Role } from './roles.js';

/** The signed-in employee, as returned by /api/auth/* and /api/users/me. */
export interface Me {
  id: string;
  email: string;
  name: string;
  title: string;
  team: string;
  bio: string;
  avatarColor: string;
  role: Role;
  santaPoints: number;
  createdAt: string;
}

/** What other employees (and admins) see about someone. */
export type UserSummary = Omit<Me, 'bio'> & { lastLoginAt: string | null };

export interface AuthResponse {
  accessToken: string;
  user: Me;
}

/** Shape of every API error body. */
export interface ApiError {
  error: string;
  message?: string;
  issues?: { path: string; message: string }[];
}
