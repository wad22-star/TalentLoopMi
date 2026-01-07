# Git 部署步骤

请按照以下步骤在终端中执行：

## 步骤 1: 初始化 Git 仓库（如果还没有）

```bash
cd /Users/isa/LOOPM
git init
```

## 步骤 2: 添加所有文件并提交

```bash
git add .
git commit -m "Initial commit: Talent Loop app with deployment config"
```

## 步骤 3: 添加远程仓库

```bash
git remote add origin https://github.com/wad22-star/TalentLoopMi.git
```

## 步骤 4: 重命名分支为 main（如果需要）

```bash
git branch -M main
```

## 步骤 5: 推送到 GitHub

```bash
git push -u origin main
```

---

## 如果遇到问题

### 问题 1: 提示需要认证

如果提示输入用户名和密码，请使用：
- **用户名**: 你的 GitHub 用户名
- **密码**: 使用 Personal Access Token（不是 GitHub 密码）

**获取 Personal Access Token**：
1. 访问 https://github.com/settings/tokens
2. 点击 "Generate new token (classic)"
3. 选择权限：至少勾选 `repo`
4. 生成后复制 token，在密码提示时使用

### 问题 2: 远程仓库已存在

如果提示 `remote origin already exists`，运行：

```bash
git remote remove origin
git remote add origin https://github.com/wad22-star/TalentLoopMi.git
```

### 问题 3: 需要先拉取

如果提示需要先拉取，运行：

```bash
git pull origin main --allow-unrelated-histories
```

然后再推送。

### 问题 4: 权限被拒绝

确保：
1. GitHub 仓库已创建
2. 你有推送权限
3. 使用正确的仓库 URL

---

## 完整命令序列（复制粘贴）

```bash
cd /Users/isa/LOOPM
git init
git add .
git commit -m "Initial commit: Talent Loop app with deployment config"
git remote add origin https://github.com/wad22-star/TalentLoopMi.git
git branch -M main
git push -u origin main
```

---

## 推送成功后

1. 访问 https://github.com/wad22-star/TalentLoopMi 查看代码
2. 按照 `DEPLOY.md` 或 `README_DEPLOY.md` 的说明部署到 Vercel/Netlify
3. 记得在部署平台添加环境变量：`VITE_MAP_API_KEY=0d7393ca02000f71d442f9157070ca7b`

