import { z } from "zod";

const mongodbUriSchema = z.string().trim().min(1).refine(
  (value) => value.startsWith("mongodb://") || value.startsWith("mongodb+srv://"),
  { message: "Must be a MongoDB connection string." },
);

export class DatabaseConfigurationError extends Error {
  constructor() {
    super("MongoDB is not configured.");
    this.name = "DatabaseConfigurationError";
  }
}

export function getMongoUri(): string {
  const result = mongodbUriSchema.safeParse(process.env.MONGODB_URI);
  if (!result.success) throw new DatabaseConfigurationError();
  return result.data;
}

export { mongodbUriSchema };
