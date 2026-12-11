import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import GitHub from "next-auth/providers/github";
import { connectToDatabase } from "@/lib/db/connect";
import { consumeAuthAttempt } from "@/lib/auth/rate-limit";
import { verifyPassword } from "@/lib/auth/password";
import { connectVerifiedOAuthAccount, getVerifiedOAuthIdentity } from "@/lib/auth/oauth-account";
import { loginCredentialsSchema } from "@/lib/validation/auth";
import { hasAdminAccess } from "@/lib/auth/permissions";
import { UserModel, userRoles } from "@/models/user";

function accountAvatarUrl(objectKey?: string | null) {
  const version = objectKey?.split("/").at(-1);
  return version ? `/api/account/avatar?v=${encodeURIComponent(version)}` : null;
}

const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID?.trim() && process.env.AUTH_GOOGLE_SECRET?.trim());
const githubEnabled = Boolean(process.env.AUTH_GITHUB_ID?.trim() && process.env.AUTH_GITHUB_SECRET?.trim());

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt", maxAge: 7 * 24 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        email: { type: "email", label: "Email" },
        password: { type: "password", label: "Password" },
        adminOnly: { type: "text", label: "Administration sign in" },
      },
      async authorize(credentials, request) {
        const parsed = loginCredentialsSchema.safeParse(credentials);
        if (!parsed.success) return null;
        const adminOnly = credentials?.adminOnly === "true";

        const email = parsed.data.email;
        try {
          const allowed = await consumeAuthAttempt({
            purpose: "login",
            email,
            request,
            limit: 10,
            windowSeconds: 15 * 60,
          });
          if (!allowed) return null;

          await connectToDatabase();
          const user = await UserModel.findOne({ email, status: "ACTIVE" }).select("+passwordHash +avatarObjectKey");
          const validPassword = await verifyPassword(parsed.data.password, user?.passwordHash ?? "invalid");
          if (!user || !user.emailVerifiedAt || !user.passwordHash || !validPassword || (adminOnly && !hasAdminAccess(user.role))) return null;

          return {
            id: user._id.toString(),
            email: user.email,
            name: user.name,
            image: accountAvatarUrl(user.avatarObjectKey),
            role: user.role,
            sessionVersion: user.sessionVersion,
          };
        } catch {
          return null;
        }
      },
    }),
    ...(googleEnabled ? [Google] : []),
    ...(githubEnabled ? [GitHub({ authorization: { params: { scope: "read:user user:email" } } })] : []),
  ],
  callbacks: {
    async signIn({ account, profile }) {
      if (!account || account.type === "credentials") return true;
      if ((account.type !== "oauth" && account.type !== "oidc") || (account.provider !== "google" && account.provider !== "github")) {
        // OAuth account objects can contain access tokens; never write them to logs.
        console.error("Invalid provider or account type.");
        return false;
      }

      try {
        const identity = await getVerifiedOAuthIdentity({
          provider: account.provider,
          providerAccountId: account.providerAccountId,
          accessToken: account.access_token,
          profile,
        });
        if (!identity) return false;
        return Boolean(await connectVerifiedOAuthAccount(identity));
      } catch {
        return false;
      }
    },
    async jwt({ token, user, account }) {
      if (account && (account.provider === "google" || account.provider === "github")) {
        try {
          await connectToDatabase();
          const oauthUser = await UserModel.findOne({
            "oauthAccounts.provider": account.provider,
            "oauthAccounts.providerAccountId": account.providerAccountId,
          }).select("role sessionVersion status name email emailVerifiedAt +avatarObjectKey");
          if (!oauthUser || oauthUser.status !== "ACTIVE" || !oauthUser.emailVerifiedAt) return null;

          token.sub = oauthUser._id.toString();
          token.role = oauthUser.role;
          token.sessionVersion = oauthUser.sessionVersion ?? 0;
          token.name = oauthUser.name;
          token.email = oauthUser.email;
          token.picture = accountAvatarUrl(oauthUser.avatarObjectKey);
          return token;
        } catch {
          return null;
        }
      }

      if (user) {
        token.role = user.role;
        token.sessionVersion = user.sessionVersion ?? 0;
        token.picture = user.image ?? null;
        return token;
      }

      if (!token.sub || typeof token.sessionVersion !== "number") return null;
      try {
        await connectToDatabase();
        const currentUser = await UserModel.findById(token.sub).select("role sessionVersion status name email +avatarObjectKey");
        if (
          !currentUser ||
          currentUser.status !== "ACTIVE" ||
          (currentUser.sessionVersion ?? 0) !== token.sessionVersion
        ) return null;

        token.role = currentUser.role;
        token.name = currentUser.name;
        token.email = currentUser.email;
        token.picture = accountAvatarUrl(currentUser.avatarObjectKey);
        return token;
      } catch {
        return null;
      }
    },
    session({ session, token }) {
      const role = userRoles.find((candidate) => candidate === token.role);
      if (session.user && token.sub && role) {
        session.user.id = token.sub;
        session.user.role = role;
        session.user.image = typeof token.picture === "string" ? token.picture : null;
      }
      return session;
    },
  },
});
