import { Request, Response } from "express";
import { UserService } from "./user.service";
import { comparePassword } from "../../utils/bcrypt";
import { generateToken } from "../../utils/jwt";
import { instanceToPlain } from "class-transformer";

const service = new UserService();

export class UserController {
  async register(req: Request, res: Response) {
    try {
      const user = await service.register(req.body);
      res.status(201).json(instanceToPlain(user)); 
    } catch (error: any) {
      res.status(400).json({ message: error.message });
    }
  }

  async login(req: Request, res: Response) {
    const { email, password } = req.body;
    const user = await service.findByEmail(email);
    if (!user || !(await comparePassword(password, user.password))) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const token = generateToken({ id: user.id, role: user.role });
    res.json({ token });
  }

  async getUser(req: Request, res: Response) {
    const { id } = req.params;
    const current = (req as any).user;
    if (current.id !== id && current.role !== "admin")
      return res.status(403).json({ message: "Forbidden" });

    const user = await service.findById(id);
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json(user);
  }

  async getAllUsers(req: Request, res: Response) {
    const users = await service.findAll();
    res.json(users);
  }

  async blockUser(req: Request, res: Response) {
    const { id } = req.params;
    const current = (req as any).user;
    if (current.id !== id && current.role !== "admin")
      return res.status(403).json({ message: "Forbidden" });

    const updated = await service.blockUser(id);
    res.json(updated);
  }
}
