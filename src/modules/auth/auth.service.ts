import bcrypt from "bcryptjs";
import type { FastifyInstance } from "fastify";

type UserRoleWithPermissions = {
  role: {
    code: string;
    rolePermissions: Array<{
      permission: {
        code: string;
      };
    }>;
  };
};

type AuthUserEntity = {
  id: string;
  username: string;
  nickname: string;
  status: number;
  passwordHash: string;
  userRoles: UserRoleWithPermissions[];
};

export type LoginInput = {
  username: string;
  password: string;
};

export class AuthService {
  constructor(private readonly app: FastifyInstance) {}

  private extractRoleAndPermissions(userRoles: UserRoleWithPermissions[]): {
    roleCodes: string[];
    permissions: string[];
  } {
    const roleCodes = userRoles.map((item) => item.role.code);
    const permissions = Array.from(
      new Set(
        userRoles.flatMap((item) =>
          item.role.rolePermissions.map((rp) => rp.permission.code),
        ),
      ),
    );

    return { roleCodes, permissions };
  }

  async login(input: LoginInput): Promise<{ accessToken: string }> {
    // 一次性带出用户 -> 角色 -> 权限，避免后续重复查询。
    const user = (await this.app.prisma.user.findUnique({
      where: { username: input.username },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: {
                  include: {
                    permission: true,
                  },
                },
              },
            },
          },
        },
      },
    })) as AuthUserEntity | null;

    if (!user || user.status !== 1) {
      throw this.app.httpErrors.unauthorized("用户名或密码错误");
    }

    const isMatch = await bcrypt.compare(input.password, user.passwordHash);
    if (!isMatch) {
      throw this.app.httpErrors.unauthorized("用户名或密码错误");
    }

    // 聚合角色编码与权限点，写入 JWT，后续请求可直接用于授权判断。
    const { roleCodes, permissions } = this.extractRoleAndPermissions(user.userRoles);

    const accessToken = this.app.jwt.sign({
      userId: user.id,
      username: user.username,
      roleCodes,
      permissions,
    });

    return { accessToken };
  }

  async profile(userId: string): Promise<{
    id: string;
    username: string;
    nickname: string;
    roleCodes: string[];
    permissions: string[];
  }> {
    // profile 与 login 类似，也需要回传角色与权限，用于前端做按钮/菜单控制。
    const user = (await this.app.prisma.user.findUnique({
      where: { id: userId },
      include: {
        userRoles: {
          include: {
            role: {
              include: {
                rolePermissions: {
                  include: {
                    permission: true,
                  },
                },
              },
            },
          },
        },
      },
    })) as AuthUserEntity | null;

    if (!user) {
      throw this.app.httpErrors.notFound("用户不存在");
    }

    const { roleCodes, permissions } = this.extractRoleAndPermissions(user.userRoles);

    return {
      id: user.id,
      username: user.username,
      nickname: user.nickname,
      roleCodes,
      permissions,
    };
  }
}
