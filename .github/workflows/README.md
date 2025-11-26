# GitHub Actions CI/CD

本目录包含 Co-munity 项目的 GitHub Actions 工作流配置。

## docker-build.yml

自动构建并推送 Docker 镜像到 GitHub Container Registry (ghcr.io)。

### 触发条件

- **Push 到分支**: `main`, `develop`
- **Push 标签**: `v*` (例如 `v1.0.0`)
- **Pull Request**: 针对 `main` 分支
- **手动触发**: 通过 GitHub Actions 界面

### 构建平台

使用 Docker Buildx 进行多平台构建：
- `linux/amd64` - x86_64 架构
- `linux/arm64` - ARM64 架构（支持 Apple Silicon、ARM 服务器等）

### 镜像标签策略

| 触发事件 | 标签示例 | 说明 |
|---------|---------|------|
| Push 到 main | `latest` | 最新稳定版本 |
| Push 到 develop | `develop` | 开发版本 |
| Push 标签 v1.2.3 | `1.2.3`, `1.2`, `1` | 语义化版本 |
| Push 到其他分支 | `feature-xyz` | 分支名称 |
| Pull Request #42 | `pr-42` | PR 编号 |
| Commit SHA | `main-abc1234` | 分支名-提交哈希 |

### 使用构建的镜像

#### 从 GitHub Container Registry 拉取

```bash
# 拉取最新版本
docker pull ghcr.io/your-username/co-munity:latest

# 拉取特定版本
docker pull ghcr.io/your-username/co-munity:1.2.3

# 拉取开发版本
docker pull ghcr.io/your-username/co-munity:develop
```

#### 更新 docker-compose.yml

```yaml
services:
  web:
    # 使用预构建镜像，而不是本地构建
    image: ghcr.io/your-username/co-munity:latest
    # 注释掉 build 部分
    # build:
    #   context: .
    #   dockerfile: Dockerfile
    container_name: co-munity-web
    # ... 其他配置保持不变
```

### 推送到 Docker Hub（可选）

如果想同时推送到 Docker Hub：

1. 在 GitHub 仓库设置中添加 Secrets：
   - `DOCKERHUB_USERNAME`: 你的 Docker Hub 用户名
   - `DOCKERHUB_TOKEN`: Docker Hub Access Token

2. 取消注释 `docker-build.yml` 中的 Docker Hub 登录步骤：

```yaml
- name: Log in to Docker Hub
  uses: docker/login-action@v3
  with:
    username: ${{ secrets.DOCKERHUB_USERNAME }}
    password: ${{ secrets.DOCKERHUB_TOKEN }}
```

3. 更新 metadata 步骤添加 Docker Hub 镜像：

```yaml
- name: Extract metadata (tags, labels) for Docker
  id: meta
  uses: docker/metadata-action@v5
  with:
    images: |
      ${{ env.REGISTRY }}/${{ env.IMAGE_NAME }}
      your-dockerhub-username/co-munity
```

### 镜像特性

构建的镜像包含以下工具：

- **Node.js 20** - 运行环境
- **Bash** - Bash shell（默认 shell）
- **SQLite** - 数据库命令行工具
- **Vim** - 文本编辑器
- **Python 3, make, g++** - better-sqlite3 编译依赖

### 缓存优化

工作流使用 GitHub Actions Cache 来加速构建：
- 缓存 Docker 层以减少重复构建时间
- 自动管理缓存生命周期

### 手动触发构建

1. 进入 GitHub 仓库
2. 点击 "Actions" 标签
3. 选择 "Build and Push Docker Image" 工作流
4. 点击 "Run workflow" 按钮
5. 选择分支并运行

### 查看构建状态

在仓库主页会显示构建状态徽章。可以添加到 README.md：

```markdown
![Docker Build](https://github.com/your-username/co-munity/actions/workflows/docker-build.yml/badge.svg)
```

### 权限说明

工作流需要以下权限：
- `contents: read` - 读取仓库代码
- `packages: write` - 推送镜像到 GitHub Container Registry

这些权限已在 workflow 文件中配置。

### 镜像可见性设置

默认情况下，推送到 ghcr.io 的镜像是私有的。要使其公开：

1. 进入 GitHub 个人资料页面
2. 点击 "Packages" 标签
3. 找到 co-munity 镜像
4. 点击 "Package settings"
5. 在 "Danger Zone" 中选择 "Change visibility"
6. 设置为 "Public"

### 故障排查

#### 构建失败

- 检查 Actions 日志查看详细错误信息
- 确保 package.json 中的依赖正确
- 验证 Dockerfile 语法

#### 推送失败

- 确认有 `packages: write` 权限
- 检查 GITHUB_TOKEN 是否有效
- 验证镜像名称是否正确（自动转换为小写）

#### 多平台构建失败

- 检查依赖是否支持目标平台
- 某些 native 模块可能不支持 ARM64
- 可以在 workflow 中移除不支持的平台

### 本地测试

在推送前本地测试多平台构建：

```bash
# 创建 buildx builder
docker buildx create --name co-munity-builder --use

# 构建多平台镜像（不推送）
docker buildx build \
  --platform linux/amd64,linux/arm64 \
  -t co-munity:test \
  .

# 仅构建当前平台并加载到本地
docker buildx build \
  --platform linux/amd64 \
  -t co-munity:test \
  --load \
  .
```

### 相关链接

- [GitHub Actions 文档](https://docs.github.com/en/actions)
- [Docker Buildx 文档](https://docs.docker.com/buildx/working-with-buildx/)
- [GitHub Container Registry 文档](https://docs.github.com/en/packages/working-with-a-github-packages-registry/working-with-the-container-registry)
