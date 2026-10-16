import { beforeEach, describe, expect, it, vi } from "vitest";
const { signIn, MockAuthError } = vi.hoisted(() => ({ signIn: vi.fn(), MockAuthError: class extends Error {} }));
vi.mock("next-auth", () => ({ AuthError: MockAuthError }));
vi.mock("@/auth", () => ({ signIn }));
import { loginAction } from "@/app/[lang]/login/actions";
function form(callback = "/admin") {
  const data = new FormData();
  data.set("email", "admin@example.com");
  data.set("password", "valid-password");
  data.set("adminOnly", "true");
  data.set("callbackUrl", callback);
  return data;
}
describe("credential login layout reset", () => {
  beforeEach(() => signIn.mockReset());
  it("establishes the session before returning a fresh document destination", async () => {
    signIn.mockResolvedValue(undefined);
    expect(await loginAction({}, form("/admin/catalog"))).toEqual({ redirectTo: "/admin/catalog" });
    expect(signIn).toHaveBeenCalledWith("credentials", expect.objectContaining({ adminOnly: "true", redirect: false }));
  });
  it("never authenticates invalid input", async () => {
    const data = form();
    data.set("email", "not-an-email");
    const result = await loginAction({}, data);
    expect(result.error).toBeTruthy();
    expect(result.redirectTo).toBeUndefined();
    expect(signIn).not.toHaveBeenCalled();
  });
  it("rejects external redirect destinations", async () => {
    signIn.mockResolvedValue(undefined);
    expect(await loginAction({}, form("https://example.com"))).toEqual({ redirectTo: "/admin" });
  });
});
