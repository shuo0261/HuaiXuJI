---
title: "槐序霁部署实战：Xubuntu 24.04 + Nginx 从零搭建静态槐序霁博客"
date: 2026-10-26
category: "部署教程"
tags:
  - Xubuntu
  - Nginx
  - VitePress
  - Linux
description: "记录槐序霁博客在 Xubuntu 24.04 虚拟机中使用 Nginx 部署的完整过程，包括 VitePress 静态构建、Nginx 站点启用、Linux 目录权限问题和 404 配置。"
cover: "/images/covers/4.jpg"
coverTitle: "Xubuntu + Nginx 部署实战"
hot: 0
---

# 槐序霁部署实战：Xubuntu 24.04 + Nginx

## 一、前言

最近完成了个人博客「槐序霁」的基础开发，准备在正式上线前，先使用 Linux 虚拟机验证静态部署流程。

选择 Xubuntu 24.04 作为测试环境，使用 Nginx 提供静态网站服务。

本次部署没有使用 Docker，也没有运行 Node.js 后端，而是直接将 VitePress 构建生成的静态文件交给 Nginx。

整个过程并不复杂，但遇到了两个值得记录的问题：

1. Nginx 配置文件已经创建，访问时却仍然显示默认欢迎页面。
2. 网站最初放在用户 Home 目录中，存在上级目录权限限制。

本文记录实际部署步骤和解决方法，方便以后迁移到云服务器时参考。

## 二、部署环境

| 项目 | 环境 |
| --- | --- |
| 操作系统 | Xubuntu 24.04 |
| Web 服务器 | Nginx 1.24.0 |
| 博客框架 | VitePress 1.6.4 |
| 前端框架 | Vue 3 |
| 部署方式 | 静态文件部署 |
| 测试环境 | 本地虚拟机 |
| 虚拟机 IP | 192.168.88.128 |
| 网站目录 | /var/www/huaixuji |
| 访问端口 | 80 |

这里的 IP 是本次虚拟机测试地址，其他读者部署时应替换成自己的服务器地址。

## 三、VitePress 为什么不需要 Node.js 常驻运行？

槐序霁使用 VitePress 构建静态网站。

开发阶段需要 Node.js 和 npm，但生产构建完成后，最终产物是 HTML、CSS、JavaScript、字体、图片等静态文件。

因此，部署时只需要一个能够提供静态文件服务的 Web 服务器。

常见选择包括 Nginx、Apache、IIS 等。

本次选择 Nginx，是因为它配置简单，也适合以后部署到 Ubuntu 云服务器。

## 四、第一步：构建博客

首先在项目开发环境中执行：

```bash
npm install
npm run docs:build
```

项目构建成功后，会生成：

```text
docs/.vitepress/dist/
```

其中包含：

```text
dist/
├── index.html
├── 404.html
├── about.html
├── archive.html
├── category.html
├── friend.html
├── tag.html
├── assets/
├── fonts/
├── images/
├── img/
├── live2d/
└── post/
```

只需要将 dist 目录中的文件复制到 Linux 虚拟机即可。

Nginx 不需要访问项目源码，也不需要安装项目的 npm 依赖。

## 五、第二步：安装 Nginx

在 Xubuntu 终端执行：

```bash
sudo apt update
sudo apt install nginx -y
```

启动 Nginx：

```bash
sudo systemctl enable --now nginx
```

检查状态：

```bash
sudo systemctl status nginx
```

如果显示 `active (running)`，说明 Nginx 已正常运行。

此时访问服务器 IP，可能会看到：

```text
Welcome to nginx!
```

这说明 Nginx 已经能够提供网页服务，但还没有配置我们的博客站点。

## 六、第三步：创建站点目录

最初，我把静态文件放在：

```text
/home/shuo/HuaiXuJi/
```

但检查目录权限时发现：

```text
drwxr-x--- shuo shuo shuo
```

也就是 `/home/shuo` 的权限为 `750`。

Nginx 工作进程通常使用 `www-data` 用户，若它既不是目录所有者，也不属于具有访问权限的用户组，就无法进入该目录。

为了避免修改用户 Home 目录权限，我决定使用专门的 Web 目录。

创建网站目录：

```bash
sudo mkdir -p /var/www/huaixuji
```

复制静态文件：

```bash
sudo cp -a /home/shuo/HuaiXuJi/. /var/www/huaixuji/
```

确保静态文件及目录可读：

```bash
sudo chmod -R a+rX /var/www/huaixuji
```

检查首页文件：

```bash
ls -l /var/www/huaixuji/index.html
```

这里使用 `/var/www/huaixuji`，以后更新网站时只需要替换这个目录中的静态文件。

## 七、第四步：配置 Nginx

创建站点配置：

```bash
sudo nano /etc/nginx/sites-available/huaixuji
```

配置内容如下：

```nginx
server {
    listen 80;
    server_name _;

    root /var/www/huaixuji;
    index index.html;

    location / {
        try_files $uri $uri/ =404;
    }

    error_page 404 /404.html;

    location = /404.html {
        internal;
    }
}
```

主要参数含义：

| 配置项 | 作用 |
| --- | --- |
| listen 80 | 监听 HTTP 80 端口 |
| server_name _ | 用于本次默认站点测试 |
| root | 指定静态文件目录 |
| index | 指定首页文件 |
| try_files | 查找请求对应的实际文件 |
| error_page | 指定自定义 404 页面 |
| internal | 限制直接访问错误页面内部位置 |

需要注意：`server_name _` 本身并不是通配匹配规则。对于这台只有一个启用站点的测试虚拟机，Nginx 可以把该站点作为默认请求处理者。

以后绑定正式域名时，应设置对应的 `server_name`。

## 八、第五步：解决仍然显示 Nginx 欢迎页的问题

这是本次部署遇到的第一个实际问题。

虽然已经创建了配置文件，而且运行：

```bash
sudo nginx -t
```

显示配置检查成功，但浏览器访问服务器 IP 时，仍然显示 Nginx 欢迎页面。

后来检查：

```bash
ls -l /etc/nginx/sites-enabled/
```

发现只有：

```text
default -> /etc/nginx/sites-available/default
```

原因是：

**配置文件放在 sites-available 中，并不代表它已经被启用。**

需要创建站点启用链接：

```bash
sudo ln -s /etc/nginx/sites-available/huaixuji \
  /etc/nginx/sites-enabled/huaixuji
```

由于本次虚拟机只用于测试槐序霁，可以禁用默认欢迎站点：

```bash
sudo rm /etc/nginx/sites-enabled/default
```

这里删除的是符号链接，不是原始配置文件。

如果服务器已有其他网站，不能直接照搬这一步，应先检查正在使用的站点配置。

最后验证配置并重新加载：

```bash
sudo nginx -t && sudo systemctl reload nginx
```

至此，Nginx 开始使用槐序霁的配置。

## 九、第六步：访问测试

查看虚拟机 IP：

```bash
hostname -I
```

本次测试地址为：

```text
http://192.168.88.128
```

在浏览器中访问即可打开博客。

也可以在虚拟机中使用 curl 检查：

```bash
curl -I http://127.0.0.1/
```

本次实际返回：

```http
HTTP/1.1 200 OK
Server: nginx/1.24.0 (Ubuntu)
Content-Type: text/html
Content-Length: 8840
```

说明 Nginx 已能够正常响应首页请求。

建议继续检查：

```bash
curl -I http://127.0.0.1/about.html
curl -I http://127.0.0.1/category.html
curl -I http://127.0.0.1/not-existing-page
```

预期分别为：

- 关于页：200
- 分类页：200
- 不存在的页面：404

还要在浏览器中检查文章、字体、图片和 Live2D 资源是否正常显示。

其中首页 200 是本次已经取得的实际结果；其他检查属于部署验收步骤，不代表本文已逐项实测。

## 十、以后如何更新博客？

以后新增或修改 Markdown 文章，不需要重新安装 Nginx。

在开发电脑执行：

```bash
npm run docs:build
```

将新的 `docs/.vitepress/dist/` 内容传到 Linux 服务器。

然后更新：

```text
/var/www/huaixuji/
```

Nginx 提供的是静态文件，正常替换资源不需要重启 Nginx。

如果采用 rsync 同步，可以使用：

```bash
sudo rsync -av --delete /path/to/new-dist/ /var/www/huaixuji/
```

注意：`--delete` 会删除目标目录中源目录不存在的文件。

所以使用前必须确认源目录是完整的新构建产物，目标目录是专用于本网站的目录，不能误用于其他共享目录。

如果只是修改 Markdown 文章，可以重新构建后同步。只有修改 Nginx 配置时，才需要检查配置并重新加载服务。

## 十一、常见问题总结

### 1. 出现 Nginx 欢迎页

检查 `sites-enabled` 中实际启用的配置，确认默认站点是否仍然处理请求。

### 2. 出现 403 Forbidden

检查静态文件权限，以及所有上级目录的访问权限：

```bash
namei -l /var/www/huaixuji/index.html
```

### 3. 出现 404 Not Found

检查 URL 是否对应真实构建产物，以及 Nginx root 和 try_files 配置。

### 4. 页面有内容但没有样式

打开浏览器开发者工具，检查 assets、fonts、images 是否返回 200，并核对项目的 VitePress base 配置。

### 5. 更新网站后没有生效

先检查是否上传了最新构建文件，再查看浏览器与 CDN 缓存，不要直接假定 Nginx 没有重新加载。

## 十二、总结

这次 Xubuntu + Nginx 部署让我更加理解静态网站的运行方式。

实际上，VitePress 的部署流程可以概括为：

**编写 Markdown → 构建静态文件 → 上传服务器 → Nginx 提供访问。**

本次最值得记录的两个经验是：

1. Nginx 配置文件必须正确启用，语法检查成功不代表新站点已经生效。
2. Linux 文件访问不仅取决于文件权限，也取决于上级目录是否允许 Web 服务进程进入。

目前已成功通过 Nginx 获得槐序霁首页的 HTTP 200 响应。后续计划再测试正式域名、HTTPS、Cloudflare CDN 与不同网络环境下的访问速度。

这次先到这里，继续慢慢完善槐序霁。

---

*槐序初霁，花落满径。*