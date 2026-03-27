import type { FastifyInstance } from "fastify";
import type { Prisma } from "@prisma/client";

type CreateRoleInput = {
  code: string;
  name: string;
  dataScope?: string;
  permissionIds?: string[];
  menuIds?: string[];
};

type UpdateRoleInput = {
  name?: string;
  dataScope?: string;
  permissionIds?: string[];
  menuIds?: string[];
};

export class RoleService {
  constructor(private readonly app: FastifyInstance) {}

  async list() {
    return this.app.prisma.role.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        rolePermissions: { include: { permission: true } },
        roleMenus: { include: { menu: true } },
      },
    });
  }

  async detail(id: string) {
    return this.app.prisma.role.findUnique({
      where: { id },
      include: {
        rolePermissions: { include: { permission: true } },
        roleMenus: { include: { menu: true } },
      },
    });
  }

  async create(input: CreateRoleInput) {
    // 角色编码通常作为系统内稳定标识，需全局唯一。
    const exists = await this.app.prisma.role.findUnique({
      where: { code: input.code },
      select: { id: true },
    });
    if (exists) {
      throw this.app.httpErrors.conflict("角色编码已存在");
    }

    const role = await this.app.prisma.role.create({
      data: {
        code: input.code,
        name: input.name,
        dataScope: input.dataScope ?? "ALL",
      },
    });

    await this.replaceBindings(role.id, input.permissionIds, input.menuIds);
    return this.detailOrThrow(role.id);
  }

  async update(id: string, input: UpdateRoleInput) {
    const role = await this.app.prisma.role.findUnique({ where: { id } });
    if (!role) {
      throw this.app.httpErrors.notFound("角色不存在");
    }

    await this.app.prisma.role.update({
      where: { id },
      data: {
        name: input.name,
        dataScope: input.dataScope,
      },
    });

    if (input.permissionIds || input.menuIds) {
      await this.replaceBindings(id, input.permissionIds, input.menuIds);
    }

    return this.detailOrThrow(id);
  }

  async remove(id: string) {
    const role = await this.app.prisma.role.findUnique({ where: { id } });
    if (!role) {
      throw this.app.httpErrors.notFound("角色不存在");
    }
    if (role.code === "admin") {
      // 默认管理员角色是系统兜底权限，不允许删除。
      throw this.app.httpErrors.badRequest("默认管理员角色不可删除");
    }

    await this.app.prisma.role.delete({ where: { id } });
    return true;
  }

  private async replaceBindings(roleId: string, permissionIds?: string[], menuIds?: string[]) {
    // 用事务保证“角色权限 + 角色菜单”更新的原子性。
    await this.app.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      if (permissionIds) {
        // 先清空旧绑定，再写入新集合。
        await tx.rolePermission.deleteMany({ where: { roleId } });
        if (permissionIds.length > 0) {
          await tx.rolePermission.createMany({
            data: permissionIds.map((permissionId) => ({ roleId, permissionId })),
          });
        }
      }

      if (menuIds) {
        await tx.roleMenu.deleteMany({ where: { roleId } });
        if (menuIds.length > 0) {
          await tx.roleMenu.createMany({
            data: menuIds.map((menuId) => ({ roleId, menuId })),
          });
        }
      }
    });
  }

  private async detailOrThrow(id: string) {
    const data = await this.detail(id);
    if (!data) {
      throw this.app.httpErrors.notFound("角色不存在");
    }
    return data;
  }
}
