import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../generated/prisma/client.js";

const createPrismaClient = (): PrismaClient => {
  const injected = (globalThis as { __TEST_PRISMA__?: PrismaClient }).__TEST_PRISMA__;
  if (injected) {
    return injected;
  }

  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL is not set in environment variables");
  }

  const adapter = new PrismaPg({ connectionString });
  return new PrismaClient({ adapter });
};

export const prisma: PrismaClient = createPrismaClient();

export default prisma;
