export type UserRole = "USER" | "ADMIN";

export interface SafeUser {
  id: string;
  name: string | null;
  email: string;
  role: UserRole;
  createdAt: Date;
  updatedAt: Date;
}

export interface JwtAccessPayload {
  sub: string;
  userId: string;
  email: string;
  role: UserRole;
  tokenType: "access";
}

export interface JwtRefreshPayload {
  sub: string;
  userId: string;
  jti: string;
  tokenType: "refresh";
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResponse {
  user: SafeUser;
  accessToken: string;
  refreshToken: string;
}
