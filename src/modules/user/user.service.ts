import { AppDataSource } from "../../config/database";
import { User } from "./user.entity";
import { hashPassword } from "../../utils/bcrypt";

export class UserService {
  private repo = AppDataSource.getRepository(User);

  async register(data: Partial<User>) {
    const existing = await this.repo.findOneBy({ email: data.email });
    if (existing) throw new Error("User already exists");

    const hashed = await hashPassword(data.password!);
    const user = this.repo.create({ ...data, password: hashed });
    return await this.repo.save(user);
  }

  async findByEmail(email: string) {
    return await this.repo.findOneBy({ email });
  }

  async findById(id: string) {
    return await this.repo.findOneBy({ id });
  }

  async findAll() {
    return await this.repo.find();
  }

  async blockUser(id: string) {
    const user = await this.findById(id);
    if (!user) throw new Error("User not found");
    user.isActive = false;
    return await this.repo.save(user);
  }
}
