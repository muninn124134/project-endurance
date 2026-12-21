// The schemas live in the shared package so the API and its clients validate identically.
export {
  changePasswordSchema,
  loginSchema,
  refreshTokenBodySchema,
  registerSchema,
} from '@endurance/shared';
export type { ChangePasswordInput, LoginInput, RegisterInput } from '@endurance/shared';
