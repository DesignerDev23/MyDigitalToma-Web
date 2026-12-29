import { z } from 'zod';

/** Client copies of the backend's validation rules. */
export const rules = {
  email: z.string().trim().min(1, 'Enter your email address').max(320, 'That email address is too long').pipe(z.email('Enter a valid email address')),
  name: (label = 'Name') => z.string().trim().min(2, `${label} needs at least 2 characters`).max(120, `${label} can be up to 120 characters`),
  newPassword: z
    .string()
    .min(12, 'Use at least 12 characters')
    .max(128, 'Use no more than 128 characters')
    .regex(/[A-Z]/, 'Add an uppercase letter')
    .regex(/[a-z]/, 'Add a lowercase letter')
    .regex(/[0-9]/, 'Add a number'),
  password: z.string().min(1, 'Enter your password'),
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code'),
  referralCode: z.string().trim().regex(/^[A-Za-z0-9]{6,16}$/, 'Referral codes have 6 to 16 letters and numbers'),
  couponCode: z.string().trim().regex(/^[A-Za-z0-9_-]{3,40}$/, 'Coupon codes have 3 to 40 letters, numbers, - or _'),
  token: z.string().min(20),
};
