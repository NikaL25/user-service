import request from "supertest";
import app from "../app";
import { AppDataSource } from "../config/database";
import "reflect-metadata";

const API = "/api/users";

type TestUser = {
  fullName: string;
  birthDate: string;
  email: string;
  password: string;
  role?: "user" | "admin";
  id?: string;
  isActive?: boolean;
};

const userPayload = (suffix = ""): TestUser => ({
  fullName: `Test User${suffix}`,
  birthDate: "1990-01-01",
  email: `test_${Date.now()}${suffix}@example.com`,
  password: "password123",
});

function extractArray<T = any>(resp: any): T[] {
  if (Array.isArray(resp)) return resp;
  if (Array.isArray(resp?.data)) return resp.data;
  if (Array.isArray(resp?.users)) return resp.users;
  if (Array.isArray(resp?.result)) return resp.result;
  return [];
}

describe("User API endpoints", () => {
  let user: TestUser;
  let userToken: string;
  let admin: TestUser;
  let adminToken: string;

  
beforeAll(async () => {
  if (!AppDataSource.isInitialized) {
    await AppDataSource.initialize();
  }
});

afterAll(async () => {
  if (AppDataSource.isInitialized) {
    await AppDataSource.destroy();
  }
});
  

  beforeAll(async () => {
    user = userPayload("-test");
    const reg = await request(app).post(`${API}/register`).send(user);
    if (reg.status !== 201) console.log("REG FAIL", reg.status, reg.body);
    let uRes = await request(app).post(`${API}/login`).send({
      email: user.email, password: user.password
    });
    if (uRes.status !== 200) console.log("LOGIN (user) FAIL", uRes.status, uRes.body);
    userToken = uRes.body.token;

    admin = { ...userPayload("-admin"), role: "admin" };
    const regA = await request(app).post(`${API}/register`).send(admin);
    if (regA.status !== 201) console.log("REG ADMIN FAIL", regA.status, regA.body);
    let aRes = await request(app).post(`${API}/login`).send({
      email: admin.email, password: admin.password
    });
    if (aRes.status !== 200) console.log("LOGIN (admin) FAIL", aRes.status, aRes.body);
    adminToken = aRes.body.token;
  });

  test("register — успешная регистрация", async () => {
    const data = userPayload("-reg");
    const res = await request(app).post(`${API}/register`).send(data);
    if (res.status !== 201) console.log("register fail:", res.status, res.body);
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty("email", data.email);
    expect(res.body).not.toHaveProperty("password");
  });

  test("register — отказ при дублирующемся email", async () => {
    const p = userPayload("-dup");
    await request(app).post(`${API}/register`).send(p);
    const res = await request(app).post(`${API}/register`).send(p);
    if (res.status !== 400) console.log("register-dup fail:", res.status, res.body);
    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty("message");
  });

  test("login — успешная авторизация и выдача токена", async () => {
    const p = userPayload("-login");
    await request(app).post(`${API}/register`).send(p);
    const res = await request(app).post(`${API}/login`).send({
      email: p.email,
      password: p.password,
    });
    if (res.status !== 200) console.log("login fail:", res.status, res.body);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("token");
  });

  test("login — неверный пароль/пользователь", async () => {
    const res = await request(app).post(`${API}/login`).send({
      email: "not@found.com",
      password: "badpass",
    });
    if (![401,400,500].includes(res.status)) console.log("bad-login case:", res.status, res.body);
    expect([401, 400, 500]).toContain(res.status);
  });

  test("getUser — доступ к своему профилю по id с токеном", async () => {
    const usersList = await request(app)
      .get(`${API}`)
      .set("Authorization", `Bearer ${adminToken}`);
    if (![200, 201].includes(usersList.status)) console.log("GET ALL (admin) FAIL", usersList.status, usersList.body);

    const arr = extractArray(usersList.body);
    if (!Array.isArray(arr) || arr.length === 0) console.log("getAllUsers resp (need array):", usersList.body);
    const myId = arr.find((u: any) => u.email === user.email)?.id;
    if (!myId) console.log("Cannot find myId for", user.email, "from array", arr);
    expect(myId).toBeDefined();

    const res = await request(app)
      .get(`${API}/${myId}`)
      .set("Authorization", `Bearer ${userToken}`);
    if (![200, 201].includes(res.status)) console.log("GET MY", res.status, res.body);
    expect([200, 201]).toContain(res.status);
    expect(res.body).toHaveProperty("id", myId);
  });

  test("getUser — запрет на доступ к чужому профилю без admin", async () => {
    const usersList = await request(app)
      .get(`${API}`)
      .set("Authorization", `Bearer ${adminToken}`);
    const arr = extractArray(usersList.body);
    const alien = arr.find((u: any) => u.email !== user.email);
    if (!alien) console.log("Cannot find alien in array:", arr);
    expect(alien).toBeDefined();
    const res = await request(app)
      .get(`${API}/${alien.id}`)
      .set("Authorization", `Bearer ${userToken}`);
    if (res.status !== 403) console.log("alien-access fail", res.status, res.body);
    expect(res.status).toBe(403);
  });

  test("getAllUsers — доступ только для admin", async () => {
    const resUser = await request(app)
      .get(`${API}`)
      .set("Authorization", `Bearer ${userToken}`);
    if (![403, 401].includes(resUser.status)) console.log("getAll (user) fail", resUser.status, resUser.body);
    expect([403, 401]).toContain(resUser.status);

    const resAdmin = await request(app)
      .get(`${API}`)
      .set("Authorization", `Bearer ${adminToken}`);
    if (resAdmin.status !== 200) console.log("getAll (admin) fail", resAdmin.status, resAdmin.body);
    expect(resAdmin.status).toBe(200);
    const arr = extractArray(resAdmin.body);
    expect(Array.isArray(arr)).toBe(true);
  });

  test("blockUser — пользователь может заблокировать себя или admin любую запись", async () => {
    const usersList = await request(app)
      .get(`${API}`)
      .set("Authorization", `Bearer ${adminToken}`);
    const arr = extractArray(usersList.body);
    const toBlock: any = arr.find((u: any) => u.email === user.email);
    if (!toBlock) console.log("CANNOT FIND toBlock", arr, user.email);
    expect(toBlock).toBeDefined();

    let res = await request(app)
      .patch(`${API}/${toBlock.id}/block`)
      .set("Authorization", `Bearer ${userToken}`);
    if (![200, 201].includes(res.status)) console.log("block-self fail", res.status, res.body);
    expect([200, 201]).toContain(res.status);
    expect(res.body).toHaveProperty("isActive", false);

    res = await request(app)
      .patch(`${API}/${toBlock.id}/block`)
      .set("Authorization", `Bearer ${adminToken}`);
    if (![200, 201].includes(res.status)) console.log("block-again fail", res.status, res.body);
    expect([200, 201]).toContain(res.status);
    expect(res.body.isActive).toBe(false);
  });

  test("blockUser — нельзя заблокировать чужой профиль без admin", async () => {
    const anotherUser: TestUser = userPayload("-second");
    await request(app).post(`${API}/register`).send(anotherUser);
    await request(app).post(`${API}/login`).send({email: anotherUser.email, password: anotherUser.password});
    const usersList = await request(app)
      .get(`${API}`)
      .set("Authorization", `Bearer ${adminToken}`);
    const arr = extractArray(usersList.body);
    const target: any = arr.find((u: any) => u.email === anotherUser.email);
    if (!target) console.log("Cannot find target for block", arr, anotherUser.email);
    expect(target).toBeDefined();

    const res = await request(app)
      .patch(`${API}/${target.id}/block`)
      .set("Authorization", `Bearer ${userToken}`);
    if (res.status !== 403) console.log("block-nonadmin fail", res.status, res.body);
    expect(res.status).toBe(403);
  });

  test("getUser — 404 для несуществующего id", async () => {
    const res = await request(app)
      .get(`${API}/00000000-0000-0000-0000-000000000999`)
      .set("Authorization", `Bearer ${adminToken}`);
    if (![404,401].includes(res.status)) console.log("get/404 fail", res.status, res.body);
    expect([404, 401]).toContain(res.status);
  });

  test("register — отказ при отсутствии данных обязателен", async () => {
    const res = await request(app).post(`${API}/register`).send({});
    if (![400,422].includes(res.status)) console.log("register-empty fail", res.status, res.body);
    expect([400, 422]).toContain(res.status);
  });

  test("getUser — 401 без токена", async () => {
    const usersList = await request(app)
      .get(`${API}`)
      .set("Authorization", `Bearer ${adminToken}`);
    const arr = extractArray(usersList.body);
    const userData: any = arr[0];
    if (!userData?.id) console.log("userData[0] for no-token test not found", arr);
    expect(userData?.id).toBeDefined();
    const res = await request(app)
      .get(`${API}/${userData.id}`);
    if (res.status !== 401) console.log("401 test fail", res.status, res.body);
    expect(res.status).toBe(401);
  });
});
