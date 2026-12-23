import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { PrismaAdapter } from "@next-auth/prisma-adapter";
import bcrypt from "bcryptjs";
import { googleEnabled } from "@/components/auth/config";
import { loginSchema } from "@/lib/validations/auth";
import { prisma } from "@/server/db";

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  providers: [
    // Accounts are deliberately not linked by email: registration doesn't verify
    // addresses, so someone could pre-register yours and share the account.
    ...(googleEnabled()
      ? [GoogleProvider({ clientId: process.env.GOOGLE_CLIENT_ID!, clientSecret: process.env.GOOGLE_CLIENT_SECRET! })]
      : []),
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" }
      },
      async authorize(credentials) {
        try {
          const { email, password } = loginSchema.parse(credentials);

          const user = await prisma.user.findUnique({
            where: { email: email.toLowerCase() }
          });

          if (!user || !user.password) {
            // Add delay to prevent timing attacks
            await new Promise(resolve => setTimeout(resolve, 1000));
            return null;
          }

          const isPasswordValid = await bcrypt.compare(password, user.password);

          if (!isPasswordValid) {
            await new Promise(resolve => setTimeout(resolve, 1000));
            return null;
          }

          return {
            id: user.id,
            email: user.email,
            name: user.name,
            sessionVersion: user.sessionVersion,
          };
        } catch {
          return null;
        }
      }
    })
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.sessionVersion = user.sessionVersion ?? 0;
      }
      
      // Handle session updates
      if (trigger === "update" && session) {
        token.name = session.name;
      }
      
      return token;
    },
    async session({ session, token }) {
      // Changing the password raises the version, which ends every older session.
      // An empty session is how next-auth says "signed out".
      const version = token.sessionVersion ?? 0;
      try {
        const user = await prisma.user.findUnique({ where: { id: token.id }, select: { sessionVersion: true } });
        if (user?.sessionVersion !== version) return {} as typeof session;
      } catch (error) {
        // Throwing here would make next-auth delete the cookie. currentUser checks again.
        console.error("Couldn't check the session:", error);
      }
      if (session.user) {
        session.user.id = token.id;
        session.user.sessionVersion = version;
      }
      return session;
    },
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  };