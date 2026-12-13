import type { CreateUserInput, User } from "../../domain/types";
import type { UserRepository } from "../userRepository";
import { generateId } from "../../utils/id";

export class InMemoryUserRepository implements UserRepository {
  private readonly users = new Map<string, User>();

  async findById(id: string): Promise<User | null> {
    return this.users.get(id) ?? null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const normalized = email.trim().toLowerCase();
    for (const user of this.users.values()) {
      if (user.email === normalized) {
        return user;
      }
    }
    return null;
  }

  async create(input: CreateUserInput): Promise<User> {
    const user: User = {
      id: generateId(),
      name: input.name,
      email: input.email.trim().toLowerCase(),
      passwordHash: input.passwordHash,
      role: input.role ?? "user",
      createdAt: new Date(),
    };
    this.users.set(user.id, user);
    return user;
  }
}
