import jwt, { SignOptions } from "jsonwebtoken";

export interface JwtPayload {
  sub: string;
  email: string;
  role: "user" | "admin";
}

export function signToken(
  payload: JwtPayload,
  secret: string,
  expiresIn: string,
): string {
  return jwt.sign(payload, secret, {
    expiresIn: expiresIn as SignOptions["expiresIn"],
  });
}

export function verifyToken(token: string, secret: string): JwtPayload {
  const decoded = jwt.verify(token, secret);
  if (typeof decoded === "string") {
    throw new Error("Invalid token payload");
  }
  return decoded as unknown as JwtPayload;
}
