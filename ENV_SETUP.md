# 环境变量配置说明

## 高德地图 API Key 配置

您的 API Key 已准备好，请按照以下步骤配置：

### 方法一：手动创建 .env 文件（推荐）

1. 在项目根目录 `/Users/isa/LOOPM/` 创建 `.env` 文件
2. 在文件中添加以下内容：

```
VITE_MAP_API_KEY=0d7393ca02000f71d442f9157070ca7b
```

### 方法二：使用终端命令

在项目根目录运行以下命令：

```bash
cd /Users/isa/LOOPM
echo "VITE_MAP_API_KEY=0d7393ca02000f71d442f9157070ca7b" > .env
```

### 方法三：使用文本编辑器

1. 打开项目根目录 `/Users/isa/LOOPM/`
2. 创建新文件，命名为 `.env`（注意前面有点）
3. 复制以下内容到文件中：

```
VITE_MAP_API_KEY=0d7393ca02000f71d442f9157070ca7b
```

4. 保存文件

## 验证配置

配置完成后：

1. **重启开发服务器**（如果正在运行）：
   ```bash
   # 停止当前服务器（Ctrl+C）
   npm run dev
   ```

2. **检查地图是否正常加载**：
   - 打开浏览器访问应用
   - 地图应该能正常显示
   - 不再显示"未配置地图 API Key"的警告

## 注意事项

- `.env` 文件已被 `.gitignore` 忽略，不会被提交到 Git
- 确保 `.env` 文件在项目根目录，与 `package.json` 同级
- 修改 `.env` 文件后需要重启开发服务器才能生效

## 您的 API Key

```
VITE_MAP_API_KEY=0d7393ca02000f71d442f9157070ca7b
```

请将上述内容添加到 `.env` 文件中。

