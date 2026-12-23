import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

const newPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/,
    'Password must contain at least one uppercase letter, one lowercase letter, and one number'
  );

export const forgotSchema = z.object({ email: z.string().trim().toLowerCase().email('Enter the email you signed up with.') });
export const resetSchema = z.object({ token: z.string().min(1).max(200), password: newPassword });
export const changePasswordSchema = z.object({ current: z.string().min(1, 'Enter your current password.'), password: newPassword });
export const deleteAccountSchema = z.object({ password: z.string().optional() });

export const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: newPassword,
  name: z.string().optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;