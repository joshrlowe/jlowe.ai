import { getToken } from "next-auth/jwt";
import { getConfigValue } from "@/lib/config";
import { decodeAdminToken } from "@/lib/auth/adminToken";
import { requireAuth, getAdminSession } from "@/lib/auth";

jest.mock("next-auth/jwt", () => ({ getToken: jest.fn() }));
jest.mock("@/lib/config", () => ({ getConfigValue: jest.fn(() => "test-secret") }));

describe("auth", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe("requireAuth", () => {
    it("checks the server-side session even if the edge accepted the cookie", async () => {
      const req = { headers: {} };
      getToken.mockResolvedValue({ id: "admin" });
      await expect(requireAuth({ req })).resolves.toEqual({ props: {} });
      expect(getToken).toHaveBeenCalledWith({ req, secret: "test-secret", decode: decodeAdminToken });
    });

    it("redirects expired or revoked sessions to login", async () => {
      getToken.mockResolvedValue(null);
      await expect(requireAuth({ req: {} })).resolves.toEqual({
        redirect: { destination: "/admin/login", permanent: false },
      });
    });
  });

  describe("getAdminSession", () => {
    it("should return null when no token exists", async () => {
      getToken.mockResolvedValue(null);
      const req = { headers: {} };
      const res = {};

      const result = await getAdminSession(req, res);

      expect(result).toBeNull();
      expect(getToken).toHaveBeenCalledWith({
        req,
        secret: "test-secret",
        decode: decodeAdminToken,
      });
    });

    it("should return session with user data when token exists", async () => {
      getToken.mockResolvedValue({
        id: "user-123",
        email: "admin@example.com",
        role: "admin",
      });
      const req = { headers: { authorization: "Bearer token" } };
      const res = {};

      const result = await getAdminSession(req, res);

      expect(result).toEqual({
        user: {
          id: "user-123",
          email: "admin@example.com",
          role: "admin",
        },
      });
    });

    it("should use nextAuthSecret from config", async () => {
      getToken.mockResolvedValue(null);
      const req = { headers: {} };
      const res = {};

      await getAdminSession(req, res);

      expect(getConfigValue).toHaveBeenCalledWith("nextAuthSecret");
    });

    it("should handle token with minimal data", async () => {
      getToken.mockResolvedValue({
        id: "user-456",
        email: "user@example.com",
      });
      const req = { headers: {} };
      const res = {};

      const result = await getAdminSession(req, res);

      expect(result).toEqual({
        user: {
          id: "user-456",
          email: "user@example.com",
          role: undefined,
        },
      });
    });

    it("should handle token with extra properties", async () => {
      getToken.mockResolvedValue({
        id: "user-789",
        email: "test@example.com",
        role: "editor",
        exp: 1234567890,
        iat: 1234567800,
        name: "Test User",
      });
      const req = { headers: {} };
      const res = {};

      const result = await getAdminSession(req, res);

      // Should only return id, email, and role
      expect(result).toEqual({
        user: {
          id: "user-789",
          email: "test@example.com",
          role: "editor",
        },
      });
    });
  });
});
