#!/bin/bash

echo "🔍 Talent Loop 项目诊断工具"
echo "================================"
echo ""

# 检查 Node.js
echo "1. 检查 Node.js..."
if command -v node &> /dev/null; then
    NODE_VERSION=$(node --version)
    echo "   ✅ Node.js 已安装: $NODE_VERSION"
else
    echo "   ❌ Node.js 未安装，请访问 https://nodejs.org/ 下载安装"
    exit 1
fi

# 检查 npm
echo ""
echo "2. 检查 npm..."
if command -v npm &> /dev/null; then
    NPM_VERSION=$(npm --version)
    echo "   ✅ npm 已安装: $NPM_VERSION"
else
    echo "   ❌ npm 未安装"
    exit 1
fi

# 检查依赖
echo ""
echo "3. 检查项目依赖..."
if [ -d "node_modules" ]; then
    echo "   ✅ node_modules 目录存在"
    if [ -d "node_modules/react" ]; then
        echo "   ✅ React 已安装"
    else
        echo "   ⚠️  React 未找到，请运行: npm install"
    fi
else
    echo "   ❌ node_modules 目录不存在"
    echo "   💡 请运行: npm install"
fi

# 检查环境变量
echo ""
echo "4. 检查环境变量..."
if [ -f ".env" ]; then
    if grep -q "VITE_MAP_API_KEY" .env; then
        echo "   ✅ .env 文件存在且包含 VITE_MAP_API_KEY"
    else
        echo "   ⚠️  .env 文件存在但未配置 VITE_MAP_API_KEY"
    fi
else
    echo "   ⚠️  .env 文件不存在（地图功能将无法使用）"
    echo "   💡 创建 .env 文件并添加: VITE_MAP_API_KEY=你的API_Key"
fi

# 检查关键文件
echo ""
echo "5. 检查项目文件..."
FILES=("package.json" "src/App.tsx" "src/main.tsx" "index.html" "vite.config.ts")
for file in "${FILES[@]}"; do
    if [ -f "$file" ]; then
        echo "   ✅ $file 存在"
    else
        echo "   ❌ $file 缺失"
    fi
done

echo ""
echo "================================"
echo "📝 下一步操作："
echo ""
if [ ! -d "node_modules" ]; then
    echo "   1. 运行: npm install"
fi
echo "   2. 运行: npm run dev"
echo "   3. 在浏览器中打开显示的地址（通常是 http://localhost:5173）"
echo ""

