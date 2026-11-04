---
title: "槐序霁部署实战：Docker + Artalk + MySQL 搭建个人博客评论系统"
date: 2026-11-02
category: "部署教程"
tags:
  - Artalk
  - Docker
  - MySQL
  - Xubuntu
  - VitePress
description: "记录在 Xubuntu 24.04 上使用 Docker Compose 部署 Artalk v2.10.1，并连接已有 MySQL 容器、配置独立数据库及管理员，最终接入槐序霁 VitePress 静态博客的完整实践。"
cover: "/images/covers/3.jpg"
coverTitle: "Docker + Artalk + MySQL 评论系统部署"
hot: 0
---

# 槐序霁部署实战：Docker + Artalk + MySQL

## 一、前言

在上一篇文章中，我已经使用 Xubuntu 24.04 和 Nginx 成功部署了个人博客「槐序霁」。

博客基于 VitePress 和 Vue 3 构建，文章以 Markdown 文件管理，最终由 Nginx 提供静态资源服务。

这样的架构简单、维护成本低，但也有一个限制：纯静态网站本身不具备保存评论的能力。

因此，我决定为槐序霁接入 Artalk 评论系统。

这次部署有几个明确的原则：

1. 保留博客原有的静态架构。
2. 评论系统使用独立服务，不影响博客正常阅读。
3. 复用 Xubuntu 服务器中已经运行的 MySQL。
4. 使用 Docker Compose 管理 Artalk。
5. 评论数据独立存储，不进入其他业务数据库。

本文记录从数据库准备到评论联调的实际过程。

## 二、部署环境

本次使用的环境如下：

| 项目 | 配置 |
| --- | --- |
| 操作系统 | Xubuntu 24.04 |
| 博客框架 | VitePress 1.6.4 + Vue 3 |
| Web 服务器 | Nginx |
| 评论系统 | Artalk v2.10.1 |
| 部署方式 | Docker Compose |
| 数据库 | 已有 MySQL Docker 容器 |
| MySQL 宿主机端口 | 13306 |
| Artalk 服务端口 | 23366 |
| 测试服务器 IP | 192.0.2.10 |
| Artalk 配置目录 | /opt/artalk |
| Artalk 数据库 | demo_comments |

本次使用的是局域网测试环境。

其中 `192.0.2.10` 为虚拟机地址，其他读者部署时需要替换成自己的服务器地址。

## 三、Artalk 是什么？

Artalk 是一套可自行部署的评论系统。

它采用前后端分离的方式：

- 前端负责展示评论输入框、评论列表及交互。
- Artalk 后端负责提供评论 API。
- MySQL 负责保存评论等持久化数据。

对于槐序霁而言，文章仍然由 VitePress 静态生成，只有用户进入评论区域时，才会加载 Artalk 前端资源。

这意味着即使评论服务暂时不可用，也不应该影响文章正文的正常阅读。

## 四、第一步：准备 MySQL 数据库

服务器中已经有一套通过 Docker 部署的 MySQL，因此本次不再安装新的数据库。

为了避免影响其他业务，单独创建：

- 数据库：`demo_comments`
- 用户：`demo_user`

### 4.1 创建数据库

使用 MySQL 管理员执行：

```sql
CREATE DATABASE IF NOT EXISTS demo_comments
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

### 4.2 创建专用账号

如果尚未创建账户，可以执行：

```sql
CREATE USER 'demo_user'@'%'
IDENTIFIED BY '请替换为独立强密码';
```

本次实际部署中，数据库和用户已经提前创建。

### 4.3 授予数据库权限

创建账号并不意味着它已经有权限访问数据库。

先检查实际账号来源：

```sql
SELECT User, Host
FROM mysql.user
WHERE User = 'demo_user';
```

确认需要授权的账号后，例如 `demo_user@%`，执行：

```sql
GRANT ALL PRIVILEGES ON demo_comments.*
TO 'demo_user'@'%';

SHOW GRANTS FOR 'demo_user'@'%';
```

这样 Artalk 只拥有 `demo_comments` 数据库的权限，不需要访问其他业务数据库。

实际部署中应根据 Docker 的网络来源进一步限制账号允许连接的地址，并避免将 MySQL 端口开放到公网。

## 五、第二步：准备 Docker 环境

先确认 Docker 可用：

```bash
docker --version
docker compose version
```

本次 Artalk 使用官方 Docker 镜像：

```bash
sudo docker pull artalk/artalk-go
```

成功下载镜像后，就可以准备 Artalk 配置。

### 5.1 关于 Docker 镜像下载

本次实践中，曾配置 Docker 的 registry mirrors，以改善镜像下载。

相关设置位于：

`/etc/docker/daemon.json`

这属于当前服务器的 Docker 环境配置，并非 Artalk 自身的必需步骤。

如果能够正常从官方镜像仓库下载，就不需要额外配置第三方镜像服务。

不建议在部署教程中直接使用未经核验的第三方镜像源。

## 六、第三步：创建 Artalk 配置文件

### 6.1 创建目录

执行：

```bash
sudo mkdir -p /opt/artalk/data
cd /opt/artalk
```

### 6.2 生成默认配置

使用官方镜像生成配置：

```bash
sudo docker run --rm -it \
  -v /opt/artalk/data:/data \
  artalk/artalk-go gen config data/artalk.yml
```

本次实际执行后，终端显示配置文件已经生成：

```text
File Generated: /data/artalk.yml
```

宿主机对应路径：

`/opt/artalk/data/artalk.yml`

### 6.3 修改配置

打开配置文件：

```bash
sudo nano /opt/artalk/data/artalk.yml
```

默认配置内容较多，但本次重点修改以下部分：

```yaml
# Artalk 服务监听
host: "0.0.0.0"
port: 23366

# 请使用随机生成的密钥
app_key: "替换为随机密钥"

debug: false
locale: zh-CN
timezone: Asia/Shanghai

# 博客站点
site_default: "槐序霁"
site_url: "http://192.0.2.10"

# 数据库连接
db:
  type: mysql
  name: demo_comments
  host: "192.0.2.10"
  port: 13306
  user: "demo_user"
  password: "替换为 Artalk 数据库账号密码"
  charset: utf8mb4
  table_prefix: ""
  ssl: false
  prepare_stmt: true

# 局域网测试允许的博客来源
trusted_domains:
  - "http://192.0.2.10"
  - "http://localhost:5173"
```

这是关键配置示例，不是完整默认配置文件。其他设置可以继续保留 Artalk 生成的默认值。

需要注意：本次 MySQL 运行在另一 Docker 容器中，但 Artalk 没有直接加入 MySQL 所在网络。

因此使用宿主机局域网 IP 和映射端口连接：

`192.0.2.10:13306`

这种方式依赖宿主机端口映射以及 Docker 网络能否正常访问该地址。

如果以后将两个容器放入同一 Docker 用户自定义网络，可以改用容器名和 MySQL 内部端口连接。

### 6.4 生成应用密钥

执行：

```bash
openssl rand -hex 32
```

将生成的随机字符串填入 `app_key`。

不要将数据库密码、`app_key` 或管理员密码提交到公开 GitHub 仓库。

保存配置后限制权限：

```bash
sudo chmod 600 /opt/artalk/data/artalk.yml
```

## 七、第四步：使用 Docker Compose 部署

在 `/opt/artalk` 下创建：

`compose.yml`

内容如下：

```yaml
services:
  artalk:
    image: artalk/artalk-go:latest
    container_name: artalk
    restart: unless-stopped

    ports:
      - "23366:23366"

    volumes:
      - ./data:/data

    environment:
      TZ: Asia/Shanghai
```

配置说明：

| 字段 | 说明 |
| --- | --- |
| image | 使用 Artalk 官方镜像 |
| container_name | 容器名称 |
| restart | 异常退出后自动重启 |
| ports | 将 Artalk 23366 端口映射到宿主机 |
| volumes | 持久化配置和运行数据 |
| TZ | 设置容器时区 |

由于当前是局域网联调，因此端口映射使用：

`23366:23366`

这会将端口发布在宿主机网络接口上。

正式部署时，如果 Nginx 和 Artalk 位于同一台机器，建议改为：

`127.0.0.1:23366:23366`

然后通过 Nginx 反向代理统一提供 HTTPS 服务。

### 7.1 检查 Compose 配置

```bash
cd /opt/artalk
sudo docker compose config
```

### 7.2 启动容器

```bash
sudo docker compose up -d
```

本次部署结果为：

```text
Network artalk_default Created
Container artalk Started
```

### 7.3 检查容器

```bash
sudo docker compose ps
```

本次容器成功进入运行状态：

```text
artalk  artalk/artalk-go:latest  Up
```

查看日志：

```bash
sudo docker compose logs --tail=100 artalk
```

实际日志显示：

```text
Artalk (v2.10.1)
Fiber v2.52.14
bound on host 0.0.0.0 and port 23366
```

说明 Artalk HTTP 服务已经启动。

但需要注意，容器处于运行状态，并不等于评论功能已经全部验证通过，还需要测试数据库写入和前端调用。

## 八、第五步：创建 Artalk 管理员

Artalk 容器启动后，执行：

```bash
sudo docker exec -it artalk artalk admin
```

根据提示填写：

- 管理员用户名
- 管理员邮箱
- 管理员密码

完成后可以通过 Artalk 管理界面验证账号。

这里的管理员账号和前面创建的 MySQL 账号完全不同。

MySQL 账号负责数据库访问，Artalk 管理员负责评论审核与管理。

## 九、第六步：确认数据库连接

首先检查数据库中是否已生成 Artalk 所需的数据表：

```sql
USE demo_comments;
SHOW TABLES;
```

再查看容器日志：

```bash
sudo docker compose logs --tail=100 artalk
```

如果出现以下错误，可以按对应方向排查：

| 错误 | 排查方向 |
| --- | --- |
| Access denied | 用户密码、来源 Host、权限 |
| Connection refused | MySQL 地址、监听端口 |
| Connection timeout | Docker 网络或防火墙 |
| Unknown database | 数据库名称 |
| CREATE TABLE denied | 数据库授权 |

本次最终已经成功联调评论系统，但公开教程不应包含实际数据库密码和密钥。

## 十、第七步：槐序霁前端接入 Artalk

槐序霁此前已经开发了可选评论组件：

`ArtalkComment.vue`

它通过配置开关控制加载。

在主题配置文件：

`docs/.vitepress/theme/config.js`

找到 Artalk 配置：

```js
artalkConfig: {
  enable: true,
  server: 'http://192.0.2.10:23366',
  site: '槐序霁'
}
```

三个主要参数的含义：

| 参数 | 作用 |
| --- | --- |
| enable | 是否启用 Artalk 评论 |
| server | Artalk 服务端 API 地址 |
| site | Artalk 中对应的站点名称 |

文章的 `pageKey` 则由当前博客已有的文章永久链接生成，用于区分不同文章的评论。

例如：

`/post/markdown-writing-guide.html`

原则上，同一篇文章应始终使用相同的 pageKey，避免修改标题后出现评论丢失的错觉。

需要注意，前端不应该包含 MySQL 密码、数据库地址或 Artalk 应用密钥。

### 10.1 本地调试

启动开发环境：

```bash
npm run docs:dev
```

打开文章页面，滚动到评论区域。

当前组件采用延迟加载机制，只有评论区接近视口后，才加载 Artalk 前端资源并尝试连接后端。

如果通过 `localhost:5173` 打开开发页面，应该确保该来源被 Artalk 允许。

## 十一、第八步：测试评论功能

本次在完成后端部署及前端配置后，已经确认 Artalk 可以与槐序霁配合使用。

建议读者按下面的顺序进行完整验收：

1. 打开一篇文章。
2. 滚动到评论区域。
3. 检查评论输入框是否出现。
4. 发表一条测试评论。
5. 刷新页面，确认评论仍然存在。
6. 切换到另一篇文章，确认评论不会混用。
7. 返回原文章，确认原评论仍然存在。
8. 登录 Artalk 管理界面检查评论。

关闭评论功能时，将配置改为：

```js
artalkConfig: {
  enable: false,
  server: '',
  site: '槐序霁'
}
```

关闭后，博客依然能够正常静态运行，不需要启动评论后端才能阅读文章。

## 十二、部署过程中需要注意的安全问题

### 12.1 不要使用业务数据库管理员账号

Artalk 应使用独立数据库与账号。

即使其他 MySQL 实例已经存在业务数据，也不应该让评论系统直接使用 root 访问全部数据库。

### 12.2 不要公开数据库密码

数据库账号密码、Artalk `app_key` 和管理员密码，都属于私密配置。

尤其不要把服务器真实的 `artalk.yml` 提交到公开代码仓库。

如果凭据已经意外公开，应及时轮换。

### 12.3 正式部署应使用 HTTPS

本次联调使用局域网 HTTP：

`http://192.0.2.10:23366`

正式部署建议使用：

`https://comments.example.com`

通过 Nginx 反向代理访问 Artalk。

注意，以上域名只是示例，不是真实部署地址。

### 12.4 控制公网访问

当前 Compose 使用的 `23366:23366` 会发布端口。

正式上线时，应限制直接公网访问，优先让 Nginx 代理本地回环端口。

MySQL 的 13306 端口也不应该直接向公网开放。

### 12.5 做好数据备份

评论数据不同于静态博客文章，实际保存在 MySQL 中。

因此，GitHub 备份博客源码并不能备份 Artalk 评论。

后续应分别保存：

- `demo_comments` MySQL 数据库；
- Artalk 配置；
- 必要的本地上传图片与持久化文件。

### 12.6 公开评论与友链申请的反垃圾建议

Artalk 官方支持默认待审核、内置图片验证码、本地关键词词库过滤，以及 Akismet 等可选反垃圾服务。默认待审核是一种可配置模式，并非默认已经开启：公开开放文章评论或友链留言时，建议由站长在后端控制中心或私有配置中启用：

```yaml
moderator:
  pending_default: true

captcha:
  enabled: true
  captcha_type: image
  always: true
```

以上仅展示需要合并的配置项，不要覆盖服务器完整配置。`always: true` 表示每次操作都需要验证码；也可关闭此项，按官方 `action_limit`、`action_reset` 设置触发频率。默认待审意味着站长批准后评论才公开显示。

需要进一步过滤时，可启用 `moderator.keywords` 并配置自己的词库；Akismet 可按需填写 `moderator.akismet_key`。第三方服务密钥只放在后端私有配置，不能写进前端主题或公开仓库。

友链留言使用独立的 `/friend.html` pageKey，与文章评论分开。申请请提供网站名称、网址、简介和头像地址；留言只供人工审核，站长确认后再修改前端 `config.friends`，不会自动变成友链。

参考：[官方评论审核说明](https://artalk.js.org/zh/guide/backend/moderator)、[官方验证码说明](https://artalk.js.org/zh/guide/backend/captcha.html)。本仓库仅整理部署建议，不会修改正式服务器配置或数据库。

## 十三、总结

这次部署让我进一步明确了静态博客和动态评论系统之间的关系。

槐序霁本身依然是一个静态网站，通过 VitePress 构建后交给 Nginx 托管。

Artalk 则作为独立的 Docker 服务运行，通过 MySQL 保存评论数据。

二者通过 HTTP API 连接，不需要把评论功能直接写进博客后端，也不需要为 VitePress 新增数据库。

整个架构可以概括为：

**VitePress 静态博客 → Artalk 评论 API → MySQL 数据库**

对于个人博客来说，这种方式保留了静态网站简单、快速的优点，同时提供了必要的互动能力。

目前局域网联调已经完成，后续再考虑正式域名、HTTPS、Nginx 反向代理和 Cloudflare。

---

*槐序初霁，花落满径。*
