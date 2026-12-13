import { ApiError } from "../domain/errors";
import { toPublicUser, type PublicUser, type User } from "../domain/types";
import type { UserRepository } from "../repositories/userRepository";
import { hashPassword, verifyPassword } from "../utils/password";
import { signToken } from "../utils/jwt";

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResult {
  token: string;
  user: PublicUser;
}

export interface AuthServiceOptions {
  jwtSecret: string;
  jwtExpiresIn: string;
}

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly options: AuthServiceOptions,
  ) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const email = input.email.trim().toLowerCase();

    const existing = await this.users.findByEmail(email);
    if (existing) {
      throw ApiError.conflict("An account with this email already exists.");
    }

    const passwordHash = await hashPassword(input.password);
    const user = await this.users.create({
      name: input.name.trim(),
      email,
      passwordHash,
      role: "user",
    });

    return this.buildAuthResult(user);
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await this.users.findByEmail(input.email.trim().toLowerCase());
    if (!user) {
      throw ApiError.unauthorized("Invalid email or password.");
    }

    const passwordMatches = await verifyPassword(input.password, user.passwordHash);
    if (!passwordMatches) {
      throw ApiError.unauthorized("Invalid email or password.");
    }

    return this.buildAuthResult(user);
  }

  private buildAuthResult(user: User): AuthResult {
    const token = signToken(
      { sub: user.id, email: user.email, role: user.role },
      this.options.jwtSecret,
      this.options.jwtExpiresIn,
    );
    return { token, user: toPublicUser(user) };
  }
}
