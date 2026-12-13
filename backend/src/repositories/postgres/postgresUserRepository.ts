import type { CreateUserInput, Role, User } from "../../domain/types";
import type { UserRepository } from "../userRepository";
import { getPool } from "../../db/pool";

interface UserRow {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role: Role;
  created_at: Date;
}

function mapUser(row: UserRow): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at,
  };
}

export class PostgresUserRepository implements UserRepository {
  async findById(id: string): Promise<User | null> {
    const { rows } = await getPool().query<UserRow>(
      "SELECT * FROM users WHERE id = $1",
      [id],
    );
    const row = rows[0];
    return row ? mapUser(row) : null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const { rows } = await getPool().query<UserRow>(
      "SELECT * FROM users WHERE lower(email) = lower($1)",
      [email],
    );
    const row = rows[0];
    return row ? mapUser(row) : null;
  }

  async create(input: CreateUserInput): Promise<User> {
    const { rows } = await getPool().query<UserRow>(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [
        input.name,
        input.email.trim().toLowerCase(),
        input.passwordHash,
        input.role ?? "user",
      ],
    );
    const row = rows[0];
    if (!row) {
      throw new Error("Failed to create user");
    }
    return mapUser(row);
  }
}
