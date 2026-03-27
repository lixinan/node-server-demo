import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const adminPassword = await bcrypt.hash("admin123", 10);

  const permissions = [
    { code: "*:*:*", name: "超级权限" },
    { code: "system:config:list", name: "查询系统参数" },
    { code: "system:config:edit", name: "修改系统参数" },
    { code: "system:user:list", name: "查询用户" },
    { code: "system:user:add", name: "新增用户" },
    { code: "system:user:edit", name: "修改用户" },
    { code: "system:user:remove", name: "删除用户" },
    { code: "system:role:list", name: "查询角色" },
    { code: "system:role:add", name: "新增角色" },
    { code: "system:role:edit", name: "修改角色" },
    { code: "system:role:remove", name: "删除角色" },
    { code: "system:menu:list", name: "查询菜单" },
    { code: "system:menu:add", name: "新增菜单" },
    { code: "system:menu:edit", name: "修改菜单" },
    { code: "system:menu:remove", name: "删除菜单" },
  ];

  const permissionMap = new Map<string, string>();
  for (const permission of permissions) {
    const saved = await prisma.permission.upsert({
      where: { code: permission.code },
      update: { name: permission.name },
      create: permission,
    });
    permissionMap.set(saved.code, saved.id);
  }

  const adminRole = await prisma.role.upsert({
    where: { code: "admin" },
    update: { name: "超级管理员" },
    create: { code: "admin", name: "超级管理员", dataScope: "ALL" },
  });

  const managerRole = await prisma.role.upsert({
    where: { code: "manager" },
    update: { name: "业务经理", dataScope: "DEPT" },
    create: { code: "manager", name: "业务经理", dataScope: "DEPT" },
  });

  const auditorRole = await prisma.role.upsert({
    where: { code: "auditor" },
    update: { name: "审计员", dataScope: "SELF" },
    create: { code: "auditor", name: "审计员", dataScope: "SELF" },
  });

  for (const permissionId of permissionMap.values()) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: { roleId: adminRole.id, permissionId },
      },
      update: {},
      create: { roleId: adminRole.id, permissionId },
    });
  }

  const managerPermissionCodes = [
    "system:user:list",
    "system:role:list",
    "system:menu:list",
    "system:config:list",
  ];
  for (const code of managerPermissionCodes) {
    const permissionId = permissionMap.get(code);
    if (!permissionId) {
      continue;
    }
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: { roleId: managerRole.id, permissionId },
      },
      update: {},
      create: { roleId: managerRole.id, permissionId },
    });
  }

  const auditorPermissionCodes = ["system:user:list", "system:config:list"];
  for (const code of auditorPermissionCodes) {
    const permissionId = permissionMap.get(code);
    if (!permissionId) {
      continue;
    }
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: { roleId: auditorRole.id, permissionId },
      },
      update: {},
      create: { roleId: auditorRole.id, permissionId },
    });
  }

  const systemRootMenu = await prisma.menu.upsert({
    where: { id: "menu_system_root" },
    update: {
      name: "系统管理",
      path: "/system",
      component: "Layout",
      menuType: "M",
      icon: "setting",
      orderNum: 1,
      status: 1,
    },
    create: {
      id: "menu_system_root",
      name: "系统管理",
      path: "/system",
      component: "Layout",
      menuType: "M",
      icon: "setting",
      orderNum: 1,
      status: 1,
    },
  });

  const defaultMenus = [
    {
      id: "menu_system_user",
      parentId: systemRootMenu.id,
      name: "用户管理",
      path: "user",
      component: "system/user/index",
      menuType: "C",
      perms: "system:user:list",
      icon: "user",
      orderNum: 1,
      status: 1,
    },
    {
      id: "menu_system_role",
      parentId: systemRootMenu.id,
      name: "角色管理",
      path: "role",
      component: "system/role/index",
      menuType: "C",
      perms: "system:role:list",
      icon: "peoples",
      orderNum: 2,
      status: 1,
    },
    {
      id: "menu_system_menu",
      parentId: systemRootMenu.id,
      name: "菜单管理",
      path: "menu",
      component: "system/menu/index",
      menuType: "C",
      perms: "system:menu:list",
      icon: "tree-table",
      orderNum: 3,
      status: 1,
    },
    {
      id: "menu_system_config",
      parentId: systemRootMenu.id,
      name: "参数设置",
      path: "config",
      component: "system/config/index",
      menuType: "C",
      perms: "system:config:list",
      icon: "edit",
      orderNum: 4,
      status: 1,
    },
  ] as const;

  for (const menu of defaultMenus) {
    const savedMenu = await prisma.menu.upsert({
      where: { id: menu.id },
      update: menu,
      create: menu,
    });

    await prisma.roleMenu.upsert({
      where: {
        roleId_menuId: { roleId: adminRole.id, menuId: savedMenu.id },
      },
      update: {},
      create: { roleId: adminRole.id, menuId: savedMenu.id },
    });
  }

  const adminUser = await prisma.user.upsert({
    where: { username: "admin" },
    update: {
      passwordHash: adminPassword,
      nickname: "系统管理员",
      status: 1,
    },
    create: {
      username: "admin",
      nickname: "系统管理员",
      passwordHash: adminPassword,
      status: 1,
    },
  });

  await prisma.userRole.upsert({
    where: {
      userId_roleId: { userId: adminUser.id, roleId: adminRole.id },
    },
    update: {},
    create: { userId: adminUser.id, roleId: adminRole.id },
  });

  const managerUser = await prisma.user.upsert({
    where: { username: "manager_demo" },
    update: {
      passwordHash: adminPassword,
      nickname: "业务经理账号",
      status: 1,
    },
    create: {
      username: "manager_demo",
      nickname: "业务经理账号",
      passwordHash: adminPassword,
      status: 1,
    },
  });

  const auditorUser = await prisma.user.upsert({
    where: { username: "auditor_demo" },
    update: {
      passwordHash: adminPassword,
      nickname: "审计员账号",
      status: 1,
    },
    create: {
      username: "auditor_demo",
      nickname: "审计员账号",
      passwordHash: adminPassword,
      status: 1,
    },
  });

  await prisma.userRole.upsert({
    where: {
      userId_roleId: { userId: managerUser.id, roleId: managerRole.id },
    },
    update: {},
    create: { userId: managerUser.id, roleId: managerRole.id },
  });

  await prisma.userRole.upsert({
    where: {
      userId_roleId: { userId: auditorUser.id, roleId: auditorRole.id },
    },
    update: {},
    create: { userId: auditorUser.id, roleId: auditorRole.id },
  });

  await prisma.systemConfig.upsert({
    where: { configKey: "sys.account.register.user" },
    update: { configValue: "false", remark: "是否允许用户注册" },
    create: {
      configKey: "sys.account.register.user",
      configValue: "false",
      configType: "SYSTEM",
      remark: "是否允许用户注册",
    },
  });

  await prisma.systemConfig.upsert({
    where: { configKey: "sys.user.initPassword" },
    update: { configValue: "123456", remark: "用户初始密码" },
    create: {
      configKey: "sys.user.initPassword",
      configValue: "123456",
      configType: "SYSTEM",
      remark: "用户初始密码",
    },
  });

  console.log("Seed completed. admin/admin123, manager_demo/admin123, auditor_demo/admin123 are ready.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => {
    void prisma.$disconnect();
  });
