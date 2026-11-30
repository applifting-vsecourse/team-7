import { PrismaService } from "@/core/prisma/prisma.service";
import { User, UserRole } from "@/generated/prisma/client";
import { BetterAuth } from "@/shared/auth/providers/better-auth.provider";

type CreateUserParams = {
  email: string;
  password: string;
  name: string;
  role?: string;
};

type SeedAuth = {
  api: {
    signUpEmail: (
      ...args: Parameters<BetterAuth["api"]["signUpEmail"]>
    ) => Promise<unknown>;
  };
};

export async function createUser(
  prisma: PrismaService,
  auth: SeedAuth,
  params: CreateUserParams,
): Promise<User> {
  const { email, password, name, role } = params;

  // Seed accounts use the same consent gate as public registration.
  const registration = { email, password, name, consent: true };
  await auth.api.signUpEmail({ body: registration });

  // find the user in the database
  const user = await prisma.user.findFirst({
    where: { email },
  });

  if (!user) {
    throw new Error(`Failed to create user with email: ${email}`);
  }

  // seeded accounts skip email verification; assign the role directly
  return prisma.user.update({
    where: { id: user.id },
    data: {
      emailVerified: true,
      ...(role && { role: role as UserRole }),
    },
  });
}
