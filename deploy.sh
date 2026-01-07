#!/bin/bash

echo "🚀 Talent Loop 部署准备脚本"
echo "================================"
echo ""

# 检查是否已构建
if [ ! -d "dist" ]; then
    echo "📦 构建生产版本..."
    npm run build
    if [ $? -ne 0 ]; then
        echo "❌ 构建失败，请检查错误信息"
        exit 1
    fi
    echo "✅ 构建成功"
else
    echo "✅ dist 目录已存在"
fi

# 检查 Git 状态
if [ ! -d ".git" ]; then
    echo ""
    echo "📝 初始化 Git 仓库..."
    git init
    git add .
    git commit -m "Initial commit: Talent Loop app"
    echo "✅ Git 仓库已初始化"
    echo ""
    echo "💡 下一步："
    echo "   1. 在 GitHub/GitLab/Bitbucket 创建新仓库"
    echo "   2. 运行: git remote add origin <你的仓库URL>"
    echo "   3. 运行: git push -u origin main"
else
    echo ""
    echo "📝 检查 Git 状态..."
    git status
fi

echo ""
echo "================================"
echo "✅ 准备完成！"
echo ""
echo "📖 查看 DEPLOY.md 了解详细部署步骤"
echo ""

