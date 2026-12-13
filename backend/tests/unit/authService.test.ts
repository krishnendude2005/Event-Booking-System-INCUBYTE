import { describe, expect, it } from "vitest";
import { AuthService } from "../../src/services/authService";
import { InMemoryUserRepository } from "../../src/repositories/inMemory/inMemoryUserRepository";
import { ApiError } from "../../src/domain/errors";
import { verifyToken } from "../../src/utils/jwt";

function buildService() {
  const users = new InMemoryUserRepository();
  const service = new AuthService(users, {
    jwtSecret: "unit-test-secret",
    jwtExpiresIn: "1h",
  });
  return { users, service };
}

describe("AuthService", () => {
  describe("register", () => {
    it("creates a user and returns a signed token without the password", async () => {
      const { service } = buildService();

      const result = await service.register({
        name: "Alice",
        email: "Alice@Example.com",
        password: "secret123",
      });

      expect(result.user.email).toBe("alice@example.com");
      expect(result.user).not.toHaveProperty("passwordHash");
      expect(result.user.role).toBe("user");
      expect(typeof result.token).toBe("string");

      const payload = verifyToken(result.token, "unit-test-secret");
      expect(payload.sub).toBe(result.user.id);
      expect(payload.role).toBe("user");
    });

    it("never stores the plain-text password (hashes it)", async () => {
      const { users, service } = buildService();
      await service.register({
        name: "Bob",
        email: "bob@example.com",
        password: "plain-text-pass",
      });

      const stored = await users.findByEmail("bob@example.com");
      expect(stored?.passwordHash).toBeDefined();
      expect(stored?.passwordHash).not.toBe("plain-text-pass");
    });

    it("rejects a duplicate email with 409", async () => {
      const { service } = buildService();
      await service.register({
        name: "Carol",
        email: "carol@example.com",
        password: "secret123",
      });

      await expect(
        service.register({
          name: "Carol Two",
          email: "CAROL@example.com",
          password: "secret123",
        }),
      ).rejects.toMatchObject({ statusCode: 409 });
    });
  });

  describe("login", () => {
    it("returns a token for valid credentials", async () => {
      const { service } = buildService();
      await service.register({
        name: "Dan",
        email: "dan@example.com",
        password: "secret123",
      });

      const result = await service.login({
        email: "dan@example.com",
        password: "secret123",
      });
      expect(result.user.email).toBe("dan@example.com");
      expect(result.token).toBeTruthy();
    });

    it("rejects a wrong password with 401", async () => {
      const { service } = buildService();
      await service.register({
        name: "Eve",
        email: "eve@example.com",
        password: "secret123",
      });

      const error = await service
        .login({ email: "eve@example.com", password: "wrong" })
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).statusCode).toBe(401);
    });

    it("rejects an unknown email with 401", async () => {
      const { service } = buildService();
      await expect(
        service.login({ email: "nobody@example.com", password: "secret123" }),
      ).rejects.toMatchObject({ statusCode: 401 });
    });
  });
});
