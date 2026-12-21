// The schemas live in the shared package so the API and its clients validate identically.
export { loginSchema, refreshTokenBodySchema, registerSchema } from '@athletehub/shared';
export type { LoginInput, RegisterInput } from '@athletehub/shared';
