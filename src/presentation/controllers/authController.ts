/** PRESENTATION — controller for UC-01 Register Account and sign-in. Turns user actions into API requests. */
import { apiClient } from '../api/apiClient';

export type RegisterInput = Parameters<typeof apiClient.accounts.register>[0];
export type VerifyResult = ReturnType<typeof apiClient.accounts.verifyToken>;

export const login = (email: string, password: string) => apiClient.accounts.login(email, password);
export const register = (input: RegisterInput) => apiClient.accounts.register(input);
export const verifyToken = (token: string): VerifyResult => apiClient.accounts.verifyToken(token);
export const resendVerification = (userId: string) => apiClient.accounts.resendVerification(userId);
export const resendCooldownLeft = (userId: string) => apiClient.accounts.resendCooldownLeft(userId);
/** Demo only: make a verification link expire now. */
export const expireEmail = (id: string) => apiClient.accounts.expireEmail(id);
