# 快速启动指南

## 问题诊断

如果无法打开页面，通常是因为：
1. ❌ 依赖未安装（`node_modules` 目录不存在）
2. ❌ 开发服务器未启动
3. ❌ 环境变量未配置（地图 API Key）

## 解决步骤

### 步骤 1: 安装依赖

在终端中运行：

```bash
cd /Users/isa/LOOPM
npm install
```

如果遇到权限问题，可以尝试：
```bash
npm install --legacy-peer-deps
```

或者使用 yarn：
```bash
yarn install
```

### 步骤 2: 配置环境变量（可选）

创建 `.env` 文件（如果还没有）：

```bash
# 在项目根目录创建 .env 文件
echo "VITE_MAP_API_KEY=你的高德地图API_Key" > .env
```

**注意**：如果没有配置 API Key，地图功能将无法使用，但其他功能（Excel 上传、路线生成、表格管理）仍然可以正常使用。

### 步骤 3: 启动开发服务器

```bash
npm run dev
```

或者：

```bash
npm start
```

启动成功后，终端会显示类似以下信息：

```
  VITE v5.0.8  ready in 500 ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
```

### 步骤 4: 打开浏览器

访问终端中显示的地址（通常是 `http://localhost:5173`）

## 常见错误及解决方案

### 错误 1: `Cannot find module 'xxx'`

**原因**：依赖未安装

**解决**：
```bash
npm install
```

### 错误 2: `Port 5173 is already in use`

**原因**：端口被占用

**解决**：
- 关闭占用端口的程序
- 或修改 `vite.config.ts` 中的端口号

### 错误 3: 地图不显示

**原因**：未配置高德地图 API Key

**解决**：
1. 访问 https://console.amap.com/dev/key/app 申请 API Key
2. 创建 `.env` 文件并添加：`VITE_MAP_API_KEY=你的API_Key`
3. 重启开发服务器

### 错误 4: `npm: command not found`

**原因**：Node.js 未安装

**解决**：
1. 访问 https://nodejs.org/ 下载并安装 Node.js
2. 确保 Node.js 版本 >= 16.0.0

## 验证安装

运行以下命令检查依赖是否安装成功：

```bash
ls node_modules | head -5
```

如果能看到 `react`、`vite` 等目录，说明安装成功。

## 完整启动流程

```bash
# 1. 进入项目目录
cd /Users/isa/LOOPM

# 2. 安装依赖
npm install

# 3. 启动开发服务器
npm run dev

# 4. 在浏览器中打开 http://localhost:5173
```

## 如果仍然无法打开

1. **检查 Node.js 版本**：
   ```bash
   node --version
   ```
   需要 >= 16.0.0

2. **检查 npm 版本**：
   ```bash
   npm --version
   ```

3. **清除缓存重新安装**：
   ```bash
   rm -rf node_modules package-lock.json
   npm install
   ```

4. **查看详细错误信息**：
   ```bash
   npm run dev -- --debug
   ```

