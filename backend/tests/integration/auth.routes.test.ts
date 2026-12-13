import { describe, expect, it } from "vitest";
import request from "supertest";
import { buildTestApp } from "../helpers/testApp";

describe("Auth routes", () => {
  it("POST /api/auth/register returns 201 with a token and public user", async () => {
    const { app } = buildTestApp();

    const res = await request(app).post("/api/auth/register").send({
      name: "Alice",
      email: "alice@example.com",
      password: "secret123",
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe("alice@example.com");
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it("POST /api/auth/register rejects duplicate emails with 409", async () => {
    const { app } = buildTestApp();
    const payload = { name: "Bob", email: "bob@example.com", password: "secret123" };

    await request(app).post("/api/auth/register").send(payload);
    const res = await request(app).post("/api/auth/register").send(payload);

    expect(res.status).toBe(409);
    expect(res.body.error.message).toMatch(/already exists/i);
  });

  it("POST /api/auth/register validates the payload (400)", async () => {
    const { app } = buildTestApp();
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "", email: "not-an-email", password: "123" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("bad_request");
    expect(res.body.error.details).toBeTruthy();
  });

  it("rejects a malformed JSON body with 400", async () => {
    const { app } = buildTestApp();
    const res = await request(app)
      .post("/api/auth/register")
      .set("Content-Type", "application/json")
      .send('{"name":');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("bad_request");
  });

  it("POST /api/auth/login returns 200 for valid credentials", async () => {
    const { app } = buildTestApp();
    await request(app)
      .post("/api/auth/register")
      .send({ name: "Carol", email: "carol@example.com", password: "secret123" });

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "carol@example.com", password: "secret123" });

    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
  });

  it("POST /api/auth/login rejects bad credentials with 401", async () => {
    const { app } = buildTestApp();
    await request(app)
      .post("/api/auth/register")
      .send({ name: "Dan", email: "dan@example.com", password: "secret123" });

    const res = await request(app)
      .post("/api/auth/login")
      .send({ email: "dan@example.com", password: "wrong" });

    expect(res.status).toBe(401);
  });
});
