# 🚀 快速部署指南

## 一键部署到 Vercel（推荐）

### 方法一：通过 Vercel CLI（最快）

1. **安装 Vercel CLI**：
   ```bash
   npm i -g vercel
   ```

2. **登录 Vercel**：
   ```bash
   vercel login
   ```

3. **部署**：
   ```bash
   cd /Users/isa/LOOPM
   vercel
   ```

4. **配置环境变量**：
   - 在 Vercel 项目设置中添加：
     ```
     VITE_MAP_API_KEY=0d7393ca02000f71d442f9157070ca7b
     ```

5. **完成！** 你会获得一个 URL，例如：`https://talent-loop.vercel.app`

---

### 方法二：通过 GitHub + Vercel（推荐用于持续部署）

1. **准备代码**：
   ```bash
   cd /Users/isa/LOOPM
   ./deploy.sh
   ```

2. **推送到 GitHub**：
   ```bash
   # 在 GitHub 创建新仓库，然后：
   git remote add origin https://github.com/你的用户名/talent-loop.git
   git branch -M main
   git push -u origin main
   ```

3. **在 Vercel 导入项目**：
   - 访问 https://vercel.com
   - 点击 "Add New Project"
   - 选择你的 GitHub 仓库
   - 添加环境变量：`VITE_MAP_API_KEY=0d7393ca02000f71d442f9157070ca7b`
   - 点击 "Deploy"

4. **完成！** 每次 `git push` 都会自动部署

---

## 部署到 Netlify

1. **准备代码**（同上）

2. **推送到 GitHub**（同上）

3. **在 Netlify 导入项目**：
   - 访问 https://netlify.com
   - 点击 "Add new site" → "Import an existing project"
   - 选择你的 GitHub 仓库
   - 构建设置：
     - Build command: `npm run build`
     - Publish directory: `dist`
   - 添加环境变量：`VITE_MAP_API_KEY=0d7393ca02000f71d442f9157070ca7b`
   - 点击 "Deploy site"

---

## 环境变量

**必需的环境变量**：
- `VITE_MAP_API_KEY`: `0d7393ca02000f71d442f9157070ca7b`

**注意**：LLM API 配置存储在浏览器 localStorage 中，用户可以在应用内配置，无需在部署时设置。

---

## 验证部署

部署成功后，请验证：
- ✅ 页面可以正常访问
- ✅ 地图可以正常显示
- ✅ Excel 上传功能正常
- ✅ 路线生成功能正常

---

## 需要帮助？

查看 `DEPLOY.md` 获取详细部署说明和故障排除指南。

