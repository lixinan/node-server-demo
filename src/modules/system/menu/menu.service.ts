import type { FastifyInstance } from "fastify";

type MenuRecord = {
  id: string;
  parentId: string | null;
  name: string;
  path: string | null;
  component: string | null;
  menuType: string;
  perms: string | null;
  icon: string | null;
  orderNum: number;
  status: number;
  createdAt: Date;
  updatedAt: Date;
};

type MenuTreeNode = MenuRecord & { children: MenuTreeNode[] };

type CreateMenuInput = {
  parentId?: string;
  name: string;
  path?: string;
  component?: string;
  menuType?: string;
  perms?: string;
  icon?: string;
  orderNum?: number;
  status?: number;
};

type UpdateMenuInput = Partial<CreateMenuInput>;

export class MenuService {
  constructor(private readonly app: FastifyInstance) {}

  async list() {
    return this.app.prisma.menu.findMany({
      orderBy: [{ orderNum: "asc" }, { createdAt: "asc" }],
    });
  }

  async detail(id: string) {
    return this.app.prisma.menu.findUnique({ where: { id } });
  }

  async create(input: CreateMenuInput) {
    // 创建子菜单前先校验父节点存在，避免脏树结构。
    if (input.parentId) {
      const parent = await this.app.prisma.menu.findUnique({ where: { id: input.parentId } });
      if (!parent) {
        throw this.app.httpErrors.badRequest("父级菜单不存在");
      }
    }

    return this.app.prisma.menu.create({
      data: {
        parentId: input.parentId,
        name: input.name,
        path: input.path,
        component: input.component,
        menuType: input.menuType ?? "M",
        perms: input.perms,
        icon: input.icon,
        orderNum: input.orderNum ?? 0,
        status: input.status ?? 1,
      },
    });
  }

  async update(id: string, input: UpdateMenuInput) {
    const menu = await this.app.prisma.menu.findUnique({ where: { id } });
    if (!menu) {
      throw this.app.httpErrors.notFound("菜单不存在");
    }

    if (input.parentId && input.parentId === id) {
      // 防止形成环：节点不能把自己设为父节点。
      throw this.app.httpErrors.badRequest("父级菜单不能是自己");
    }

    if (input.parentId) {
      const parent = await this.app.prisma.menu.findUnique({ where: { id: input.parentId } });
      if (!parent) {
        throw this.app.httpErrors.badRequest("父级菜单不存在");
      }
    }

    return this.app.prisma.menu.update({
      where: { id },
      data: input,
    });
  }

  async remove(id: string) {
    const menu = await this.app.prisma.menu.findUnique({ where: { id } });
    if (!menu) {
      throw this.app.httpErrors.notFound("菜单不存在");
    }

    const childrenCount = await this.app.prisma.menu.count({ where: { parentId: id } });
    if (childrenCount > 0) {
      // 简化删除策略：要求先删子节点，避免级联误删。
      throw this.app.httpErrors.badRequest("请先删除子菜单");
    }

    await this.app.prisma.menu.delete({ where: { id } });
    return true;
  }

  buildTree(list: MenuRecord[]): MenuTreeNode[] {
    // 平铺列表转树：前端菜单通常按树结构渲染。
    const nodeMap = new Map<string, MenuTreeNode>();
    const roots: MenuTreeNode[] = [];

    for (const item of list) {
      nodeMap.set(item.id, { ...item, children: [] });
    }

    for (const item of list) {
      const node = nodeMap.get(item.id);
      if (!node) {
        continue;
      }
      if (item.parentId && nodeMap.has(item.parentId)) {
        nodeMap.get(item.parentId)?.children.push(node);
      } else {
        roots.push(node);
      }
    }

    return roots;
  }
}
