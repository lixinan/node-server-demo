import bcrypt from "bcryptjs";
import type { FastifyInstance } from "fastify";

type CreateUserInput = {
  username: string;
  nickname: string;
  password: string;
  status?: number;
  roleIds?: string[];
};

type UpdateUserInput = {
  nickname?: string;
  password?: string;
  status?: number;
  roleIds?: string[];
};

export class UserService {
  constructor(private readonly app: FastifyInstance) {}

  // 列表查询包含角色信息，方便管理端直接渲染角色标签。
  async list() {
    return this.app.prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });
  }

  async detail(id: string) {
    return this.app.prisma.user.findUnique({
      where: { id },
      include: {
        userRoles: {
          include: {
            role: true,
          },
        },
      },
    });
  }

  async create(input: CreateUserInput) {
    // 业务唯一性校验：用户名不可重复。
    const exists = await this.app.prisma.user.findUnique({
      where: { username: input.username },
      select: { id: true },
    });
    if (exists) {
      throw this.app.httpErrors.conflict("用户名已存在");
    }

    const passwordHash = await bcrypt.hash(input.password, 10);
    const user = await this.app.prisma.user.create({
      data: {
        username: input.username,
        nickname: input.nickname,
        passwordHash,
        status: input.status ?? 1,
      },
    });

    if (input.roleIds?.length) {
      // 建立用户-角色关联（多对多）。
      await this.app.prisma.userRole.createMany({
        data: input.roleIds.map((roleId) => ({ userId: user.id, roleId })),
      });
    }

    return this.detailOrThrow(user.id);
  }

  async update(id: string, input: UpdateUserInput) {
    const user = await this.app.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw this.app.httpErrors.notFound("用户不存在");
    }

    const data: { nickname?: string; passwordHash?: string; status?: number } = {};
    if (input.nickname !== undefined) {
      data.nickname = input.nickname;
    }
    if (input.status !== undefined) {
      data.status = input.status;
    }
    if (input.password) {
      // 密码更新必须重算哈希，不能明文入库。
      data.passwordHash = await bcrypt.hash(input.password, 10);
    }

    await this.app.prisma.user.update({
      where: { id },
      data,
    });

    if (input.roleIds) {
      // 角色集合更新采用“先删后建”，语义清晰且便于维护。
      await this.app.prisma.$transaction([
        this.app.prisma.userRole.deleteMany({ where: { userId: id } }),
        this.app.prisma.userRole.createMany({
          data: input.roleIds.map((roleId) => ({ userId: id, roleId })),
        }),
      ]);
    }

    return this.detailOrThrow(id);
  }

  async remove(id: string) {
    const user = await this.app.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw this.app.httpErrors.notFound("用户不存在");
    }
    if (user.username === "admin") {
      // 保护内置超级管理员，防止误删导致系统不可维护。
      throw this.app.httpErrors.badRequest("默认管理员不可删除");
    }

    await this.app.prisma.user.delete({ where: { id } });
    return true;
  }

  private async detailOrThrow(id: string) {
    const data = await this.detail(id);
    if (!data) {
      throw this.app.httpErrors.notFound("用户不存在");
    }
    return data;
  }
}
