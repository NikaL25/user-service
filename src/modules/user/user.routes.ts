import { Router } from "express";
import { UserController } from "./user.controller";
import { authMiddleware } from "../../middlewares/auth.middleware";
import { adminOnly } from "../../middlewares/role.middleware";

const router = Router();
const ctrl = new UserController();

router.post("/", ctrl.register.bind(ctrl));       
router.post("/register", ctrl.register.bind(ctrl)); 

router.post("/login", ctrl.login.bind(ctrl));
router.get("/:id", authMiddleware, ctrl.getUser.bind(ctrl));
router.get("/", authMiddleware, adminOnly, ctrl.getAllUsers.bind(ctrl));
router.patch("/:id/block", authMiddleware, ctrl.blockUser.bind(ctrl));

export default router;
