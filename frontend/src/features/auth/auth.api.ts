import type {
  LoginRequest,
  LoginResponse,
  RegistrationRequest,
  UserProfile,
} from './auth.types';

export function registerUser(
  request: RegistrationRequest,
): Promise<UserProfile> {
  void request;
  return Promise.reject(new Error('Registration API is not implemented'));
}

export function loginUser(request: LoginRequest): Promise<LoginResponse> {
  void request;
  return Promise.reject(new Error('Login API is not implemented'));
}
