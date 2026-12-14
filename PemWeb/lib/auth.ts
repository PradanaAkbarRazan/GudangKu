import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { verifyPassword } from "better-auth/crypto";
import { nextCookies } from "better-auth/next-js";
import argon2 from "argon2";

import { prisma } from "@/lib/prisma";

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    password: {
      verify: async ({ hash, password }) => {
        if (hash.startsWith("$argon2id$")) {
          try {
            return await argon2.verify(hash, password);
          } catch {
            return false;
          }
        }

        return verifyPassword({ hash, password });
      },
    },
  },

  user: {
    additionalFields: {
      role: {
        type: ["PENGGUNA", "ADMIN"],
        required: false,
        defaultValue: "PENGGUNA",
        input: false,
      },
    },
  },

  plugins: [nextCookies()],
});
