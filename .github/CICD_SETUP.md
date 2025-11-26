# CI/CD 设置完整指南

本文档详细说明如何设置和使用 Co-munity 的 GitHub Actions CI/CD 自动构建流程。

## 📋 已配置的内容

### 1. Docker 镜像增强

Dockerfile 已更新，包含以下工具：
- ✅ **Bash** - 默认 shell（替代 Alpine 的 ash）
- ✅ **SQLite3** - 数据库命令行工具
- ✅ **Vim** - 文本编辑器
- ✅ **多平台支持** - linux/amd64 和 linux/arm64

### 2. GitHub Actions Workflow

创建了 `.github/workflows/docker-build.yml`，特性包括：
- ✅ 使用 Docker Buildx 进行多平台构建
- ✅ 自动推送到 GitHub Container Registry (ghcr.io)
- ✅ 智能标签管理（latest, 版本号, 分支名等）
- ✅ 构建缓存优化
- ✅ 自动触发条件：push、tag、PR

### 3. 部署配置文件

- ✅ `docker-compose.yml` - 本地构建版本
- ✅ `docker-compose.prebuilt.yml` - 使用预构建镜像版本

## 🚀 快速开始

### 第一步：启用 GitHub Actions

1. 将代码推送到 GitHub 仓库
   ```bash
   git add .
   git commit -m "Add Docker CI/CD configuration"
   git push origin main
   ```

2. GitHub Actions 会自动触发构建
   - 进入仓库的 "Actions" 标签查看构建进度
   - 首次构建可能需要 5-10 分钟

### 第二步：设置镜像可见性（如需公开访问）

1. 进入 GitHub 个人资料 → Packages
2. 找到 `co-munity` 包
3. Package settings → Change visibility → Public

### 第三步：使用预构建镜像

#### 方法 1: 修改现有 docker-compose.yml

```yaml
services:
  web:
    image: ghcr.io/YOUR-USERNAME/co-munity:latest
    # 注释掉 build 部分
    # build:
    #   context: .
    #   dockerfile: Dockerfile
```

#### 方法 2: 使用专用配置文件

```bash
# 修改 docker-compose.prebuilt.yml 中的镜像地址
# 然后使用它启动
docker-compose -f docker-compose.prebuilt.yml up -d
```

## 🏷️ 镜像标签说明

| Git 操作 | 生成的标签 | 说明 |
|---------|-----------|------|
| Push 到 main | `latest` | 最新稳定版 |
| Push 到 develop | `develop` | 开发版本 |
| Tag v1.2.3 | `1.2.3`, `1.2`, `1` | 语义化版本 |
| Push 到分支 feature-x | `feature-x` | 功能分支 |
| Pull Request #42 | `pr-42` | PR 预览 |

## 🔧 配置选项

### 推送到 Docker Hub（可选）

如果想同时推送到 Docker Hub：

1. 创建 Docker Hub Access Token
   - 登录 Docker Hub
   - Account Settings → Security → New Access Token

2. 添加 GitHub Secrets
   - 仓库 Settings → Secrets and variables → Actions
   - 添加两个 secrets:
     - `DOCKERHUB_USERNAME`: Docker Hub 用户名
     - `DOCKERHUB_TOKEN`: 刚创建的 Access Token

3. 编辑 `.github/workflows/docker-build.yml`
   - 取消注释 Docker Hub 登录部分
   - 在 metadata 步骤添加 Docker Hub 镜像地址

### 自定义构建平台

如果只需要特定平台，修改 workflow 中的 `platforms`:

```yaml
# 仅构建 x86_64
platforms: linux/amd64

# 或添加更多平台
platforms: linux/amd64,linux/arm64,linux/arm/v7
```

### 修改触发条件

在 `.github/workflows/docker-build.yml` 中修改 `on` 部分：

```yaml
on:
  push:
    branches:
      - main
      - staging  # 添加其他分支
    tags:
      - 'v*'
  # 添加定时构建
  schedule:
    - cron: '0 0 * * 0'  # 每周日构建
```

## 📦 使用场景

### 场景 1: 开发环境

本地开发时使用本地构建：
```bash
docker-compose up -d
```

### 场景 2: 测试环境

使用特定分支的镜像：
```bash
docker pull ghcr.io/your-username/co-munity:develop
docker-compose -f docker-compose.prebuilt.yml up -d
```

### 场景 3: 生产环境

使用固定版本标签：
```yaml
services:
  web:
    image: ghcr.io/your-username/co-munity:1.2.3  # 固定版本
```

## 🛠️ 实用命令

### 本地测试多平台构建

```bash
# 创建 builder
docker buildx create --name co-munity-builder --use

# 测试构建（不推送）
docker buildx build \
  --platform linux/amd64,linux/arm64 \
  -t co-munity:test \
  .

# 构建并加载到本地（仅当前平台）
docker buildx build \
  --platform linux/amd64 \
  -t co-munity:test \
  --load \
  .
```

### 拉取特定平台镜像

```bash
# 拉取 amd64 版本
docker pull --platform linux/amd64 ghcr.io/your-username/co-munity:latest

# 拉取 arm64 版本
docker pull --platform linux/arm64 ghcr.io/your-username/co-munity:latest
```

### 查看镜像信息

```bash
# 查看镜像支持的平台
docker buildx imagetools inspect ghcr.io/your-username/co-munity:latest

# 查看镜像大小和层
docker history ghcr.io/your-username/co-munity:latest
```

## 🐛 常见问题

### Q: 构建失败，提示权限错误

**A:** 确保仓库设置中启用了 Actions 的 write 权限：
- Settings → Actions → General → Workflow permissions
- 选择 "Read and write permissions"

### Q: 无法拉取私有镜像

**A:** 需要先登录 GitHub Container Registry：
```bash
echo $GITHUB_TOKEN | docker login ghcr.io -u USERNAME --password-stdin
```

### Q: ARM64 构建失败

**A:** 某些 Node.js native 模块可能不支持 ARM64。检查依赖或从 workflow 中移除 ARM64 平台。

### Q: 构建速度慢

**A:**
- GitHub Actions 缓存已启用，第二次构建会更快
- 考虑减少构建平台数量
- 优化 Dockerfile 层缓存

### Q: 如何在容器中使用内置工具？

**A:**
```bash
# 进入容器（使用 bash）
docker-compose exec web bash

# 使用 SQLite
docker-compose exec web sqlite3 /app/data/comunity.db "SELECT * FROM socialAccounts;"

# 使用 Vim 编辑配置
docker-compose exec web vim /app/config/platforms.yaml
```

## 📊 监控构建状态

### 添加徽章到 README

```markdown
![Docker Build](https://github.com/YOUR-USERNAME/co-munity/actions/workflows/docker-build.yml/badge.svg)

![Docker Image Size](https://ghcr-badge.egpl.dev/YOUR-USERNAME/co-munity/size?color=%2344cc11&tag=latest&label=image+size)
```

### 查看构建历史

- 仓库 → Actions → "Build and Push Docker Image"
- 点击任意构建查看详细日志
- 失败的构建会显示错误信息

## 🔐 安全建议

1. **镜像安全扫描**
   - GitHub 会自动扫描推送的镜像
   - 查看 Security → Code scanning alerts

2. **密钥管理**
   - 使用 GitHub Secrets 存储敏感信息
   - 不要在代码中硬编码密钥

3. **最小权限原则**
   - 仅授予必要的 workflow 权限
   - 定期审查 Actions 使用情况

4. **版本固定**
   - 生产环境使用固定版本标签
   - 避免使用 `latest` 标签

## 📚 参考资料

- [GitHub Actions 文档](https://docs.github.com/en/actions)
- [Docker Buildx 文档](https://docs.docker.com/buildx/)
- [GitHub Container Registry](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)
- [Docker 多平台构建](https://docs.docker.com/build/building/multi-platform/)

## 🤝 贡献

发现问题或有改进建议？
- 提交 Issue
- 创建 Pull Request
- 查看构建日志定位问题

---

**注意**: 首次推送后，记得检查 Actions 标签页确认构建成功！
