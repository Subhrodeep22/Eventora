import type {
  LoginRequest,
  LoginResponse,
  RegistrationRequest,
  UserProfile,
} from './auth.types';
import { post } from '@/lib/api-client';

export function registerUser(
  request: RegistrationRequest,
): Promise<UserProfile> {
  return post<UserProfile, RegistrationRequest>('/auth/register', request);
}

export function loginUser(request: LoginRequest): Promise<LoginResponse> {
  return post<LoginResponse, LoginRequest>('/auth/login', request);
}
