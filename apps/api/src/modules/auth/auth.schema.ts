// The schemas live in the shared package so the API and its clients validate identically.
export { loginSchema, refreshTokenBodySchema, registerSchema } from '@endurance/shared';
export type { LoginInput, RegisterInput } from '@endurance/shared';
