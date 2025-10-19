import { AppDataSource } from "../../config/database";
import { User } from "./user.entity";
import { hashPassword } from "../../utils/bcrypt";

export const seedAdmin = async () => {
  const repo = AppDataSource.getRepository(User);
  const existingAdmin = await repo.findOne({ where: { email: "admin@mail.com" } });

  if (!existingAdmin) {
    const admin = repo.create({
      fullName: "Super Admin",
      birthDate: new Date("1980-01-01"),
      email: "admin@mail.com",
      password: await hashPassword("admin123"),
      role: "admin",
      isActive: true,
    });

    await repo.save(admin);
    console.log("✅ Admin created: email=admin@mail.com, password=admin123");
  } else {
    console.log("ℹ️ Admin already exists");
  }
};
