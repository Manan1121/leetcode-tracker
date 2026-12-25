import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";
import { registerSchema } from "@/lib/validations/auth";
import { ApiError, publicRoute } from "@/server/api";
import { prisma } from "@/server/db";

const BCRYPT_ROUNDS = 12;
const DUPLICATE_EMAIL = "An account with this email already exists";

export const POST = publicRoute(registerSchema, "register", 3, async ({ email, password, name }) => {
  const normalizedEmail = email.toLowerCase();
  const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail }, select: { id: true } });
  if (existingUser) throw new ApiError(400, DUPLICATE_EMAIL);

  const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);

  try {
    const user = await prisma.user.create({
      data: {
        email: normalizedEmail,
        password: hashedPassword,
        name: name?.trim() || null,
      },
    });
    return {
      message: "Account created successfully",
      user: { id: user.id, email: user.email, name: user.name },
    };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new ApiError(400, DUPLICATE_EMAIL);
    }
    throw error;
  }
});
