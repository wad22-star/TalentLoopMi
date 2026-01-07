# LLM API 调试指南

## 问题排查步骤

如果无法通过对话调用LLM修改路线，请按以下步骤排查：

### 1. 检查浏览器控制台

打开浏览器开发者工具（F12），查看 Console 标签页，查找以下信息：

- **API调用日志**：查看是否有 "准备调用 LLM API" 的日志
- **请求信息**：查看 "发送请求体" 和 "请求头" 的日志
- **响应信息**：查看 "API响应状态" 和 "API响应数据" 的日志
- **错误信息**：查看是否有红色的错误日志

### 2. 检查 API 配置

1. 点击页面上的 "LLM API配置" 按钮
2. 确认 API Key 是否正确：`053752862c06449bb47334791e562166.1GjNHGvmCrckhIhQ`
3. 确认 API URL 是否正确：`https://open.bigmodel.cn/api/paas/v4/chat/completions`

### 3. 常见错误及解决方案

#### 错误：`LLM API 调用失败: 401`
- **原因**：API Key 无效或已过期
- **解决**：检查 API Key 是否正确，或联系智谱AI获取新的 API Key

#### 错误：`LLM API 调用失败: 403`
- **原因**：API Key 没有权限或账户余额不足
- **解决**：检查智谱AI账户状态和余额

#### 错误：`LLM API 调用失败: 429`
- **原因**：API 调用频率过高，触发限流
- **解决**：等待一段时间后重试

#### 错误：`智谱API返回格式异常，无法提取内容`
- **原因**：API 响应格式与预期不符
- **解决**：查看控制台中的 "API响应数据" 日志，检查实际响应格式

#### 错误：`JSON解析失败`
- **原因**：LLM 返回的内容不是有效的 JSON 格式
- **解决**：查看控制台中的 "提取的内容" 日志，检查 LLM 返回的原始内容

### 4. 网络问题排查

如果遇到网络错误（如 CORS、连接超时等）：

1. **检查网络连接**：确保网络正常
2. **检查防火墙**：确保没有防火墙阻止请求
3. **检查代理设置**：如果使用代理，确保代理配置正确

### 5. 测试 API 调用

可以在浏览器控制台中手动测试 API 调用：

```javascript
// 测试 API 调用
fetch('https://open.bigmodel.cn/api/paas/v4/chat/completions', {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': 'Bearer 053752862c06449bb47334791e562166.1GjNHGvmCrckhIhQ'
  },
  body: JSON.stringify({
    model: 'glm-4',
    messages: [
      {
        role: 'user',
        content: '你好'
      }
    ],
    temperature: 0.3,
    max_tokens: 100
  })
})
.then(response => response.json())
.then(data => console.log('API响应:', data))
.catch(error => console.error('API错误:', error))
```

### 6. 查看详细日志

系统会在控制台输出详细的调试信息：

- `准备调用 LLM API`：显示 API 配置信息
- `发送请求体`：显示发送给 API 的请求内容
- `API响应状态`：显示 HTTP 响应状态码
- `API响应数据`：显示 API 返回的完整数据
- `提取的内容`：显示从响应中提取的文本内容
- `解析后的结果`：显示解析后的 JSON 对象

### 7. 联系支持

如果以上步骤都无法解决问题，请：

1. 收集控制台中的所有错误日志
2. 截图显示错误信息
3. 记录操作步骤
4. 联系技术支持并提供上述信息

