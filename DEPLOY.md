# Talent Loop 部署指南

本指南将帮助您将 Talent Loop 应用部署到生产环境。

## 部署选项

### 方案一：Vercel（推荐）⭐

Vercel 是最简单快速的部署方案，特别适合 React + Vite 项目。

#### 步骤 1: 准备代码仓库

1. **初始化 Git 仓库**（如果还没有）：
   ```bash
   cd /Users/isa/LOOPM
   git init
   git add .
   git commit -m "Initial commit"
   ```

2. **推送到 GitHub/GitLab/Bitbucket**：
   ```bash
   # 在 GitHub 创建新仓库，然后：
   git remote add origin https://github.com/你的用户名/talent-loop.git
   git branch -M main
   git push -u origin main
   ```

#### 步骤 2: 部署到 Vercel

1. **访问 Vercel**：
   - 打开 https://vercel.com
   - 使用 GitHub/GitLab/Bitbucket 账号登录

2. **导入项目**：
   - 点击 "Add New Project"
   - 选择你的代码仓库
   - Vercel 会自动检测到 Vite 项目

3. **配置环境变量**：
   - 在项目设置中找到 "Environment Variables"
   - 添加以下环境变量：
     ```
     VITE_MAP_API_KEY=0d7393ca02000f71d442f9157070ca7b
     ```

4. **部署**：
   - 点击 "Deploy"
   - 等待构建完成（通常 1-2 分钟）
   - 部署成功后，你会获得一个 URL，例如：`https://talent-loop.vercel.app`

#### 步骤 3: 自定义域名（可选）

1. 在 Vercel 项目设置中找到 "Domains"
2. 添加你的自定义域名
3. 按照提示配置 DNS 记录

---

### 方案二：Netlify

#### 步骤 1: 准备代码仓库

同 Vercel 步骤 1

#### 步骤 2: 部署到 Netlify

1. **访问 Netlify**：
   - 打开 https://netlify.com
   - 使用 GitHub/GitLab/Bitbucket 账号登录

2. **导入项目**：
   - 点击 "Add new site" → "Import an existing project"
   - 选择你的代码仓库
   - Netlify 会自动检测到构建配置

3. **配置构建设置**：
   - Build command: `npm run build`
   - Publish directory: `dist`

4. **配置环境变量**：
   - 在 "Site settings" → "Environment variables" 中添加：
     ```
     VITE_MAP_API_KEY=0d7393ca02000f71d442f9157070ca7b
     ```

5. **部署**：
   - 点击 "Deploy site"
   - 等待构建完成
   - 部署成功后，你会获得一个 URL，例如：`https://talent-loop.netlify.app`

---

### 方案三：GitHub Pages

#### 步骤 1: 安装 gh-pages

```bash
npm install --save-dev gh-pages
```

#### 步骤 2: 修改 package.json

在 `package.json` 的 `scripts` 中添加：

```json
{
  "scripts": {
    "predeploy": "npm run build",
    "deploy": "gh-pages -d dist"
  }
}
```

#### 步骤 3: 修改 vite.config.ts

```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  base: '/talent-loop/', // 替换为你的仓库名称
})
```

#### 步骤 4: 部署

```bash
npm run deploy
```

#### 步骤 5: 配置 GitHub Pages

1. 在 GitHub 仓库设置中找到 "Pages"
2. 选择 `gh-pages` 分支作为源
3. 访问 `https://你的用户名.github.io/talent-loop/`

**注意**：GitHub Pages 不支持环境变量，需要将 API Key 硬编码到代码中（不推荐）或使用其他方式。

---

## 环境变量配置

### 必需的环境变量

- `VITE_MAP_API_KEY`: 高德地图 API Key（必需）
  - 值：`0d7393ca02000f71d442f9157070ca7b`

### 可选的环境变量

LLM API 配置存储在浏览器的 localStorage 中，用户可以在应用内配置，无需在部署时设置。

---

## 部署前检查清单

- [ ] 代码已推送到 Git 仓库
- [ ] 环境变量已配置
- [ ] `npm run build` 在本地可以成功构建
- [ ] 构建产物 `dist` 目录已生成
- [ ] 测试了生产构建：`npm run preview`

---

## 本地测试生产构建

在部署前，建议先在本地测试生产构建：

```bash
# 构建生产版本
npm run build

# 预览生产构建
npm run preview
```

访问 `http://localhost:4173` 查看预览。

---

## 常见问题

### 问题 1: 构建失败

**原因**：可能是 TypeScript 类型错误或依赖问题

**解决**：
```bash
# 清理并重新安装依赖
rm -rf node_modules package-lock.json
npm install
npm run build
```

### 问题 2: 地图不显示

**原因**：环境变量未正确配置

**解决**：
1. 检查部署平台的环境变量设置
2. 确保变量名是 `VITE_MAP_API_KEY`（注意 `VITE_` 前缀）
3. 重新部署

### 问题 3: 路由 404 错误

**原因**：单页应用需要配置重定向规则

**解决**：
- Vercel：已自动配置（`vercel.json`）
- Netlify：已自动配置（`netlify.toml`）
- GitHub Pages：需要手动配置或使用 HashRouter

### 问题 4: API 调用失败（CORS）

**原因**：某些 API 可能不允许从浏览器直接调用

**解决**：
- 使用代理服务器
- 或配置 API 服务器的 CORS 策略

---

## 推荐部署方案

**最佳选择：Vercel**
- ✅ 零配置，自动检测 Vite 项目
- ✅ 自动 HTTPS
- ✅ 全球 CDN
- ✅ 自动部署（Git push 触发）
- ✅ 免费额度充足

**备选：Netlify**
- ✅ 功能类似 Vercel
- ✅ 同样简单易用

---

## 部署后验证

部署成功后，请验证以下功能：

1. ✅ 页面可以正常访问
2. ✅ 地图可以正常显示
3. ✅ Excel 上传功能正常
4. ✅ 路线生成功能正常
5. ✅ LLM API 配置可以保存

---

## 持续部署（CI/CD）

### Vercel

Vercel 自动支持：
- 每次 `git push` 自动触发部署
- 预览部署（Pull Request）
- 生产部署（main 分支）

### Netlify

Netlify 同样支持：
- 自动部署
- 预览部署
- 分支部署

---

## 需要帮助？

如果遇到问题，请检查：
1. 浏览器控制台的错误信息
2. 部署平台的构建日志
3. 环境变量配置是否正确

祝部署顺利！🚀

