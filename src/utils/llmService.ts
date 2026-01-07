// LLM 服务工具

export interface LLMConfig {
  apiKey: string
  apiUrl: string
}

export interface UserDefinedRoute {
  date: string // 格式: YYYY-MM-DD
  storeNames: string[] // 门店名称列表
}

export interface LLMRoutePlan {
  userDefinedRoutes?: UserDefinedRoute[] // 用户定义的路线
  remainingStores?: string[] // 剩余需要分配的门店名称
  routeAssignments?: Array<{
    date: string // 格式: YYYY-MM-DD
    storeNames: string[] // 该日分配的门店名称（最多5个）
  }>
}

// 调用 LLM API 进行路线规划（支持对话式指令）
export async function planRoutesWithLLM(
  stores: Array<{ name: string; province: string; lat: number; lng: number }>,
  userInstruction: string,
  acceptedRoutes: Array<{ date: string; stores: Array<{ name: string }> }>,
  availableDates: string[],
  config: LLMConfig
): Promise<LLMRoutePlan> {
  if (!config.apiKey || !config.apiUrl) {
    throw new Error('LLM API 未配置，请先在设置中配置 API Key')
  }

  // 构建门店信息
  const storesInfo = stores.map((store, index) => 
    `${index}: ${store.name} (${store.province}), 坐标: (${store.lat}, ${store.lng})`
  ).join('\n')

  // 构建已接受路线信息
  const acceptedRoutesInfo = acceptedRoutes.length > 0
    ? `已接受且不可修改的路线（这些路线必须保持不变）：\n${acceptedRoutes.map(r => 
        `- ${r.date}: ${r.stores.map(s => s.name).join(' → ')}`
      ).join('\n')}`
    : '暂无已接受的路线'

  // 构建可用日期信息
  const datesInfo = `可用的工作日日期：\n${availableDates.join(', ')}`

  // 计算需要分配的门店数量
  const totalStores = stores.length
  const acceptedStoreCount = acceptedRoutes.reduce((sum, r) => sum + r.stores.length, 0)
  const remainingStoreCount = totalStores - acceptedStoreCount
  const estimatedDaysNeeded = Math.ceil(remainingStoreCount / 5)
  
  // 构建提示词
  const prompt = `你是一个专业的路线规划助手。请根据用户的指令，为门店拜访制定路线计划。

**门店列表（共${totalStores}家门店）：**
${storesInfo}

**${acceptedRoutesInfo}**

**${datesInfo}**

**用户指令：**
${userInstruction}

**重要约束：**
- **必须覆盖所有门店**：除了已接受的路线中的门店外，剩余${remainingStoreCount}家门店必须全部分配到路线中
- **预计需要${estimatedDaysNeeded}个工作日**才能完成所有门店的拜访（每天5家店）
- 如果可用工作日不足，请尽可能多地分配门店

**路线规划规则：**
1. **第一优先级**：用户明确指定的日期和门店（如"X日去A门店"），必须严格按照用户要求安排
2. **第二优先级**：已接受的路线（见上方）必须保持不变，不能修改
3. **第三优先级**：对于剩余门店，考虑以下因素：
   - **每天最多拜访5家门店**（建议每天安排5家，以充分利用时间）
   - **必须覆盖所有剩余门店**：routeAssignments中必须包含所有未分配的门店
   - 优先将地理位置相邻的门店安排在同一天（考虑省份、坐标距离）
   - 每天的总工作时间（开车时间 + 每家店1小时拜访时间）不超过8小时
   - 优先将同一省份的门店安排在同一天

**请返回JSON格式，格式如下：**
{
  "userDefinedRoutes": [
    {
      "date": "2024-01-15",
      "storeNames": ["门店A", "门店B"]
    }
  ],
  "routeAssignments": [
    {
      "date": "2024-01-16",
      "storeNames": ["门店C", "门店D", "门店E", "门店F", "门店G"]
    },
    {
      "date": "2024-01-17",
      "storeNames": ["门店H", "门店I", "门店J", "门店K", "门店L"]
    }
  ]
}

**重要说明：**
- 如果用户指令中包含明确的日期和门店（如"15号去A店"），必须在userDefinedRoutes中体现
- 已接受的路线不需要在返回结果中，系统会自动保留
- **routeAssignments必须包含所有剩余门店**（除了已接受路线和用户定义路线中的门店）
- 每个routeAssignments中的storeNames最多5个，建议每天安排5个以充分利用时间
- 如果门店数量较多，请分配多个日期，确保所有门店都被覆盖
- 只返回JSON，不要其他文字`

  try {
    // 判断是否为智谱API（根据URL判断）
    const isZhipuAPI = config.apiUrl.includes('bigmodel.cn') || config.apiUrl.includes('zhipu')
    
    console.log('准备调用 LLM API:', {
      isZhipuAPI,
      apiUrl: config.apiUrl,
      hasApiKey: !!config.apiKey
    })
    
    const requestBody: any = {
      messages: [
        {
          role: 'system',
          content: '你是一个专业的路线规划助手，擅长分析地理位置并优化拜访路线。你能够理解用户的自然语言指令，并生成合理的路线安排。'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.3,
      max_tokens: 3000
    }

    // 智谱API使用不同的模型字段和认证方式
    if (isZhipuAPI) {
      requestBody.model = 'glm-4' // 智谱API的模型名称
      // 智谱API可能需要不同的认证方式
      console.log('使用智谱API格式')
    } else {
      requestBody.model = 'gpt-4o-mini' // OpenAI格式
      console.log('使用OpenAI格式')
    }

    console.log('发送请求体:', JSON.stringify(requestBody, null, 2).substring(0, 500) + '...')

    // 构建请求头
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    }
    
    // 智谱API的认证方式
    if (isZhipuAPI) {
      // 智谱API使用Bearer token
      headers['Authorization'] = `Bearer ${config.apiKey}`
    } else {
      headers['Authorization'] = `Bearer ${config.apiKey}`
    }
    
    console.log('请求头:', { ...headers, Authorization: 'Bearer ***' })
    
    const response = await fetch(config.apiUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify(requestBody)
    })

    console.log('API响应状态:', response.status, response.statusText)

    if (!response.ok) {
      const errorText = await response.text()
      console.error('API调用失败，响应内容:', errorText)
      throw new Error(`LLM API 调用失败: ${response.status} ${response.statusText}\n${errorText}`)
    }

    const data = await response.json()
    console.log('API响应数据:', JSON.stringify(data, null, 2).substring(0, 1000))
    
    // 处理不同API的响应格式
    let content = ''
    if (isZhipuAPI) {
      // 智谱API响应格式 - 可能有多种格式
      // 尝试多种可能的路径
      content = data.choices?.[0]?.message?.content || 
                data.data?.choices?.[0]?.message?.content ||
                data.choices?.[0]?.delta?.content ||
                data.content ||
                ''
      
      // 如果还是没有内容，打印完整响应以便调试
      if (!content) {
        console.error('智谱API响应格式异常，完整响应:', JSON.stringify(data, null, 2))
        throw new Error('智谱API返回格式异常，无法提取内容。请检查API响应格式。')
      }
    } else {
      // OpenAI格式
      content = data.choices?.[0]?.message?.content || ''
    }
    
    console.log('提取的内容:', content.substring(0, 500))
    
    // 提取JSON（可能包含markdown代码块）
    let jsonStr = content.trim()
    if (jsonStr.startsWith('```')) {
      jsonStr = jsonStr.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
    }

    console.log('解析前的JSON字符串:', jsonStr.substring(0, 500))

    let result: any
    try {
      result = JSON.parse(jsonStr)
    } catch (parseError) {
      console.error('JSON解析失败，原始内容:', jsonStr)
      // 尝试提取JSON对象
      const jsonMatch = jsonStr.match(/\{[\s\S]*\}/)
      if (jsonMatch) {
        try {
          result = JSON.parse(jsonMatch[0])
          console.log('通过正则提取JSON成功')
        } catch (e) {
          throw new Error(`JSON解析失败: ${parseError instanceof Error ? parseError.message : String(parseError)}\n原始内容: ${jsonStr.substring(0, 500)}`)
        }
      } else {
        throw new Error(`无法从响应中提取JSON: ${jsonStr.substring(0, 500)}`)
      }
    }
    
    console.log('解析后的结果:', JSON.stringify(result, null, 2))
    
    return {
      userDefinedRoutes: result.userDefinedRoutes || [],
      routeAssignments: result.routeAssignments || []
    }
  } catch (error) {
    console.error('LLM 调用错误详情:', error)
    if (error instanceof Error) {
      console.error('错误堆栈:', error.stack)
    }
    throw error
  }
}

// 调用 LLM API 分析门店分组（保留旧接口以兼容）
export async function analyzeStoresWithLLM(
  stores: Array<{ name: string; province: string; lat: number; lng: number }>,
  config: LLMConfig
): Promise<Array<Array<number>>> {
  if (!config.apiKey || !config.apiUrl) {
    throw new Error('LLM API 未配置，请先在设置中配置 API Key')
  }

  // 构建提示词
  const prompt = `你是一个路线规划专家。请分析以下门店的地理位置，将它们分组，使得：
1. 每组最多5家门店
2. 同一组的门店应该地理位置相邻（考虑实际道路距离，不是直线距离）
3. 每组门店的总行程时间（开车时间 + 每家店1小时拜访时间）应该在8小时内完成
4. 优先将同一省份或同一城市的门店分在一组

门店列表：
${stores.map((store, index) => 
  `${index}: ${store.name} (${store.province}), 坐标: (${store.lat}, ${store.lng})`
).join('\n')}

请返回JSON格式，格式如下：
{
  "groups": [
    [0, 1, 2, 3, 4],
    [5, 6, 7, 8, 9],
    ...
  ]
}

只返回JSON，不要其他文字。`

  try {
    const isZhipuAPI = config.apiUrl.includes('bigmodel.cn') || config.apiUrl.includes('zhipu')
    
    const requestBody: any = {
      messages: [
        {
          role: 'system',
          content: '你是一个专业的路线规划助手，擅长分析地理位置并优化拜访路线。'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      temperature: 0.3,
      max_tokens: 2000
    }

    if (isZhipuAPI) {
      requestBody.model = 'glm-4'
    } else {
      requestBody.model = 'gpt-4o-mini'
    }

    const response = await fetch(config.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.apiKey}`
      },
      body: JSON.stringify(requestBody)
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`LLM API 调用失败: ${response.status} ${errorText}`)
    }

    const data = await response.json()
    
    let content = ''
    if (isZhipuAPI) {
      content = data.choices?.[0]?.message?.content || data.data?.choices?.[0]?.message?.content || ''
    } else {
      content = data.choices?.[0]?.message?.content || ''
    }
    
    // 提取JSON（可能包含markdown代码块）
    let jsonStr = content.trim()
    if (jsonStr.startsWith('```')) {
      jsonStr = jsonStr.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
    }

    const result = JSON.parse(jsonStr)
    
    if (!result.groups || !Array.isArray(result.groups)) {
      throw new Error('LLM 返回格式不正确')
    }

    return result.groups
  } catch (error) {
    console.error('LLM 调用错误:', error)
    throw error
  }
}

// 计算两点间的实际开车距离（使用高德地图API或简化估算）
export function estimateDrivingTime(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  // 使用 Haversine 公式计算直线距离（公里）
  const R = 6371 // 地球半径（公里）
  const dLat = (lat2 - lat1) * Math.PI / 180
  const dLng = (lng2 - lng1) * Math.PI / 180
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  const distance = R * c // 直线距离（公里）

  // 估算实际道路距离（通常比直线距离多30-50%）
  const roadDistance = distance * 1.4

  // 估算开车时间（假设平均速度50公里/小时，城市道路）
  const drivingTime = roadDistance / 50 // 小时

  return drivingTime
}

// 验证一天路线是否可行（总时间不超过8小时）
export function validateDayRoute(
  stores: Array<{ lat: number; lng: number }>,
  visitTimePerStore: number = 1 // 每家店拜访时间（小时）
): { valid: boolean; totalTime: number; details: string } {
  if (stores.length === 0) {
    return { valid: false, totalTime: 0, details: '没有门店' }
  }

  let totalTime = 0
  const details: string[] = []

  // 计算总时间：拜访时间 + 开车时间
  totalTime += stores.length * visitTimePerStore
  details.push(`拜访时间: ${stores.length} × ${visitTimePerStore}小时 = ${stores.length * visitTimePerStore}小时`)

  let totalDrivingTime = 0
  for (let i = 0; i < stores.length - 1; i++) {
    const drivingTime = estimateDrivingTime(
      stores[i].lat,
      stores[i].lng,
      stores[i + 1].lat,
      stores[i + 1].lng
    )
    totalDrivingTime += drivingTime
  }
  totalTime += totalDrivingTime
  details.push(`开车时间: ${totalDrivingTime.toFixed(2)}小时`)
  details.push(`总时间: ${totalTime.toFixed(2)}小时`)

  const maxHours = 8 // 一天最多8小时工作时间
  const valid = totalTime <= maxHours

  if (!valid) {
    details.push(`⚠️ 超过最大工作时间 ${maxHours} 小时`)
  }

  return {
    valid,
    totalTime,
    details: details.join('\n')
  }
}

