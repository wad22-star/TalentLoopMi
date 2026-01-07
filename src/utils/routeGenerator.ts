import type { Store } from './excelParser'
import { planRoutesWithLLM, estimateDrivingTime, validateDayRoute, type LLMConfig } from './llmService'

export interface Route {
  date: string
  stores: Store[]
  accepted: boolean
  editing: boolean
}

// 计算两点间距离（使用 Haversine 公式，返回公里）
// 保留此函数以备将来使用
// @ts-ignore - 未使用的函数，保留作为备用
function calculateDistance(_store1: Store, _store2: Store): number {
  const R = 6371 // 地球半径（公里）
  const dLat = (_store2.lat - _store1.lat) * Math.PI / 180
  const dLng = (_store2.lng - _store1.lng) * Math.PI / 180
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(_store1.lat * Math.PI / 180) * Math.cos(_store2.lat * Math.PI / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

// 获取当月工作日（周一至周五，排除法定节假日）
export function getWorkdaysInMonth(year: number, month: number): Date[] {
  const workdays: Date[] = []
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  
  // 简化的法定节假日（实际应该从 API 获取）
  const holidays: Date[] = [
    // 可以在这里添加法定节假日
  ]
  
  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, month, day)
    const dayOfWeek = date.getDay()
    
    // 周一至周五
    if (dayOfWeek >= 1 && dayOfWeek <= 5) {
      // 检查是否为节假日
      const isHoliday = holidays.some(h => 
        h.getFullYear() === year && 
        h.getMonth() === month && 
        h.getDate() === day
      )
      
      if (!isHoliday) {
        workdays.push(date)
      }
    }
  }
  
  return workdays
}

// 使用贪心算法生成最优路径（考虑开车时间）
function generateOptimalRoute(stores: Store[], startStore?: Store): Store[] {
  if (stores.length === 0) return []
  if (stores.length === 1) return stores

  const remaining = [...stores]
  const route: Store[] = []
  
  // 如果有起始点，从起始点开始
  let current = startStore || remaining.shift()!
  route.push(current)

  // 贪心选择：每次选择开车时间最短的未访问门店
  while (remaining.length > 0) {
    let nearestIndex = 0
    let nearestDrivingTime = estimateDrivingTime(
      current.lat, current.lng,
      remaining[0].lat, remaining[0].lng
    )

    for (let i = 1; i < remaining.length; i++) {
      const drivingTime = estimateDrivingTime(
        current.lat, current.lng,
        remaining[i].lat, remaining[i].lng
      )
      if (drivingTime < nearestDrivingTime) {
        nearestDrivingTime = drivingTime
        nearestIndex = i
      }
    }

    current = remaining.splice(nearestIndex, 1)[0]
    route.push(current)
  }

  return route
}

// 生成路线（使用LLM进行对话式路线规划）
export async function generateRoutes(
  stores: Store[],
  userInstruction?: string,
  llmConfig?: LLMConfig,
  existingRoutes?: Route[] // 已存在的路线（包括已接受的路线）
): Promise<Route[]> {
  if (stores.length === 0) return []

  const now = new Date()
  const year = now.getFullYear()
  const month = now.getMonth()
  const workdays = getWorkdaysInMonth(year, month)
  const workdayStrings = workdays.map(date => 
    `${year}-${String(month + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  )

  // 如果没有用户指令，返回空数组或使用默认逻辑
  if (!userInstruction || !userInstruction.trim()) {
    console.log('没有用户指令，返回空路线')
    return []
  }

  // 如果没有LLM配置，使用本地算法作为后备
  if (!llmConfig || !llmConfig.apiKey || !llmConfig.apiUrl) {
    console.warn('LLM API 未配置，使用本地算法')
    return generateRoutesLocal(stores, userInstruction, workdayStrings, existingRoutes)
  }

  // 获取已接受的路线（这些路线必须保持不变）
  const acceptedRoutes = (existingRoutes || []).filter(r => r.accepted)
  console.log(`保留 ${acceptedRoutes.length} 条已接受的路线`)

  try {
    console.log('使用 LLM 进行路线规划...')
    const llmPlan = await planRoutesWithLLM(
      stores,
      userInstruction,
      acceptedRoutes.map(r => ({
        date: r.date,
        stores: r.stores.map(s => ({ name: s.name }))
      })),
      workdayStrings,
      llmConfig
    )

    console.log('LLM 规划结果:', llmPlan)

    // 构建结果路线
    const routes: Route[] = []
    const usedStores = new Set<string>() // 记录已使用的门店（名称+省份作为唯一标识）

    // 第一优先级：用户定义的路线
    if (llmPlan.userDefinedRoutes && llmPlan.userDefinedRoutes.length > 0) {
      for (const userRoute of llmPlan.userDefinedRoutes) {
        const routeStores: Store[] = []
        
        for (const storeName of userRoute.storeNames) {
          // 查找匹配的门店
          const store = stores.find(s => 
            s.name === storeName && !usedStores.has(`${s.name}|${s.province}`)
          )
          
          if (store) {
            routeStores.push(store)
            usedStores.add(`${store.name}|${store.province}`)
          } else {
            console.warn(`未找到门店: ${storeName}`)
          }
        }

        if (routeStores.length > 0) {
          // 优化路线顺序（按距离）
          const optimizedRoute = generateOptimalRoute(routeStores)
          
          routes.push({
            date: userRoute.date,
            stores: optimizedRoute,
            accepted: false,
            editing: false,
          })
        }
      }
    }

    // 第二优先级：保留已接受的路线
    for (const acceptedRoute of acceptedRoutes) {
      routes.push({ ...acceptedRoute })
      // 标记已接受路线中的门店为已使用
      acceptedRoute.stores.forEach(store => {
        usedStores.add(`${store.name}|${store.province}`)
      })
    }

    // 第三优先级：LLM分配的其他路线
    if (llmPlan.routeAssignments && llmPlan.routeAssignments.length > 0) {
      for (const assignment of llmPlan.routeAssignments) {
        // 跳过已接受的日期
        if (acceptedRoutes.some(r => r.date === assignment.date)) {
          console.log(`跳过已接受的日期: ${assignment.date}`)
          continue
        }

        // 跳过用户已定义的日期
        if (llmPlan.userDefinedRoutes?.some(r => r.date === assignment.date)) {
          console.log(`跳过用户已定义的日期: ${assignment.date}`)
          continue
        }

        const routeStores: Store[] = []
        
        for (const storeName of assignment.storeNames) {
          const store = stores.find(s => 
            s.name === storeName && !usedStores.has(`${s.name}|${s.province}`)
          )
          
          if (store) {
            routeStores.push(store)
            usedStores.add(`${store.name}|${store.province}`)
          }
        }

        if (routeStores.length > 0) {
          // 限制每天最多5家店
          const limitedStores = routeStores.slice(0, 5)
          const optimizedRoute = generateOptimalRoute(limitedStores)
          
          // 验证路线是否可行
          try {
            const validation = validateDayRoute(optimizedRoute, 1)
            if (!validation.valid) {
              console.warn(`警告: ${assignment.date} 的路线总时间 ${validation.totalTime.toFixed(2)} 小时，可能超过8小时`)
            }
          } catch (error) {
            console.warn(`验证路线失败: ${assignment.date}`, error)
          }

          routes.push({
            date: assignment.date,
            stores: optimizedRoute,
            accepted: false,
            editing: false,
          })
        }
      }
    }

    // 对于剩余未分配的门店，使用本地算法补充
    const remainingStores = stores.filter(store => 
      !usedStores.has(`${store.name}|${store.province}`)
    )

    if (remainingStores.length > 0) {
      console.log(`还有 ${remainingStores.length} 家门店未分配，使用本地算法补充`)
      const additionalRoutes = generateRoutesForRemainingStores(
        remainingStores,
        workdayStrings,
        routes.map(r => r.date)
      )
      routes.push(...additionalRoutes)
    }

    // 按日期排序
    routes.sort((a, b) => a.date.localeCompare(b.date))

    // 验证所有门店是否都被分配
    const allAssignedStores = new Set<string>()
    routes.forEach(route => {
      route.stores.forEach(store => {
        allAssignedStores.add(`${store.name}|${store.province}`)
      })
    })
    
    const unassignedStores = stores.filter(store => 
      !allAssignedStores.has(`${store.name}|${store.province}`)
    )
    
    if (unassignedStores.length > 0) {
      console.warn(`警告: 还有 ${unassignedStores.length} 家门店未被分配:`, 
        unassignedStores.map(s => s.name).join(', '))
      
      // 强制使用本地算法补充未分配的门店
      const additionalRoutes = generateRoutesForRemainingStores(
        unassignedStores,
        workdayStrings,
        routes.map(r => r.date)
      )
      
      if (additionalRoutes.length > 0) {
        console.log(`使用本地算法补充了 ${additionalRoutes.length} 条路线，覆盖 ${unassignedStores.length} 家门店`)
        routes.push(...additionalRoutes)
        routes.sort((a, b) => a.date.localeCompare(b.date))
      } else {
        console.error(`无法为剩余的 ${unassignedStores.length} 家门店生成路线，可用工作日可能不足`)
      }
    }
    
    // 最终验证
    const finalAssignedStores = new Set<string>()
    routes.forEach(route => {
      route.stores.forEach(store => {
        finalAssignedStores.add(`${store.name}|${store.province}`)
      })
    })
    
    const finalUnassignedCount = stores.length - finalAssignedStores.size
    if (finalUnassignedCount > 0) {
      console.error(`错误: 仍有 ${finalUnassignedCount} 家门店未被分配`)
    } else {
      console.log(`✅ 所有 ${stores.length} 家门店都已成功分配`)
    }

    console.log(`路线生成完成，共 ${routes.length} 条路线，覆盖 ${finalAssignedStores.size}/${stores.length} 家门店`)
    return routes

  } catch (error) {
    console.error('LLM 路线规划失败，详细错误:', error)
    if (error instanceof Error) {
      console.error('错误消息:', error.message)
      console.error('错误堆栈:', error.stack)
      // 如果是API调用错误，抛出错误让用户知道
      if (error.message.includes('API') || error.message.includes('调用失败')) {
        throw error // 重新抛出API错误，让App.tsx显示给用户
      }
    }
    // 其他错误使用本地算法作为后备
    console.warn('使用本地算法作为后备方案')
    return generateRoutesLocal(stores, userInstruction, workdayStrings, existingRoutes)
  }
}

// 本地路线生成算法（作为后备）
function generateRoutesLocal(
  stores: Store[],
  userInstruction: string,
  workdayStrings: string[],
  existingRoutes?: Route[]
): Route[] {
  const routes: Route[] = []
  const storesPerDay = 5
  
  // 保留已接受的路线
  const acceptedRoutes = (existingRoutes || []).filter(r => r.accepted)
  const acceptedDates = new Set(acceptedRoutes.map(r => r.date))
  const usedStores = new Set<string>()
  
  acceptedRoutes.forEach(route => {
    routes.push({ ...route })
    route.stores.forEach(store => {
      usedStores.add(`${store.name}|${store.province}`)
    })
  })

  // 简单的用户指令解析（提取日期和门店）
  const datePattern = /(\d{1,2})[日号]|(\d{4}[-/]\d{1,2}[-/]\d{1,2})/g
  const dates: string[] = []
  let match
  
  while ((match = datePattern.exec(userInstruction)) !== null) {
    if (match[2]) {
      // 完整日期格式
      dates.push(match[2].replace(/\//g, '-'))
    } else if (match[1]) {
      // 只有日期数字，需要补充年月
      const now = new Date()
      const day = parseInt(match[1])
      const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      if (workdayStrings.includes(dateStr)) {
        dates.push(dateStr)
      }
    }
  }

  // 提取门店名称
  const mentionedStores: Store[] = []
    stores.forEach(store => {
    if (userInstruction.includes(store.name) && !usedStores.has(`${store.name}|${store.province}`)) {
      mentionedStores.push(store)
    }
  })

  // 分配用户指定的门店到指定日期
  if (dates.length > 0 && mentionedStores.length > 0) {
    let storeIndex = 0
    
    for (const date of dates) {
      if (acceptedDates.has(date)) continue
      
      const dayStores: Store[] = []
      while (dayStores.length < storesPerDay && storeIndex < mentionedStores.length) {
        dayStores.push(mentionedStores[storeIndex])
        usedStores.add(`${mentionedStores[storeIndex].name}|${mentionedStores[storeIndex].province}`)
        storeIndex++
      }
      
      if (dayStores.length > 0) {
        const optimizedRoute = generateOptimalRoute(dayStores)
        routes.push({
          date,
          stores: optimizedRoute,
          accepted: false,
          editing: false,
        })
      }
    }
  }

  // 分配剩余门店
  const remainingStores = stores.filter(store => 
    !usedStores.has(`${store.name}|${store.province}`)
  )

  if (remainingStores.length > 0) {
    const additionalRoutes = generateRoutesForRemainingStores(
      remainingStores,
      workdayStrings,
      routes.map(r => r.date)
    )
    routes.push(...additionalRoutes)
  }

  routes.sort((a, b) => a.date.localeCompare(b.date))
  return routes
}

// 为剩余门店生成路线
function generateRoutesForRemainingStores(
  stores: Store[],
  workdayStrings: string[],
  usedDates: string[]
): Route[] {
  if (stores.length === 0) {
    console.log('没有剩余门店需要分配')
    return []
  }

  const routes: Route[] = []
  const storesPerDay = 5
  const availableDates = workdayStrings.filter(date => !usedDates.includes(date))
  
  if (availableDates.length === 0) {
    console.error('没有可用的工作日来分配剩余门店')
    return []
  }

  console.log(`开始为 ${stores.length} 家剩余门店分配路线，可用工作日: ${availableDates.length}`)
  
  // 创建门店副本，避免修改原数组
  const remainingStores = [...stores]
  let storeIndex = 0
  let dateIndex = 0

  // 按省份分组，优先将同一省份的门店安排在同一天
  const storesByProvince = new Map<string, Store[]>()
  remainingStores.forEach(store => {
    if (!storesByProvince.has(store.province)) {
      storesByProvince.set(store.province, [])
    }
    storesByProvince.get(store.province)!.push(store)
  })

  // 将门店按省份分组后重新排列
  const sortedStores: Store[] = []
  storesByProvince.forEach((provinceStores) => {
    sortedStores.push(...provinceStores)
  })

  while (storeIndex < sortedStores.length && dateIndex < availableDates.length) {
    const date = availableDates[dateIndex]
    const dayStores: Store[] = []
    let currentStore: Store | undefined = undefined

    // 每天最多分配5家店
    while (dayStores.length < storesPerDay && storeIndex < sortedStores.length) {
      let nextStore: Store
      
      if (currentStore) {
        // 选择距离当前门店最近的门店
        let nearestIndex = storeIndex
        let nearestDrivingTime = estimateDrivingTime(
          currentStore.lat, currentStore.lng,
          sortedStores[storeIndex].lat, sortedStores[storeIndex].lng
        )

        for (let i = storeIndex + 1; i < sortedStores.length; i++) {
          const drivingTime = estimateDrivingTime(
            currentStore.lat, currentStore.lng,
            sortedStores[i].lat, sortedStores[i].lng
          )
          if (drivingTime < nearestDrivingTime) {
            nearestDrivingTime = drivingTime
            nearestIndex = i
          }
        }
        
        // 交换位置
        [sortedStores[storeIndex], sortedStores[nearestIndex]] = [sortedStores[nearestIndex], sortedStores[storeIndex]]
        nextStore = sortedStores[storeIndex]
      } else {
        nextStore = sortedStores[storeIndex]
      }
      
      dayStores.push(nextStore)
      currentStore = nextStore
      storeIndex++
    }

    if (dayStores.length > 0) {
      // 过滤无效坐标
      const validDayStores = dayStores.filter(store => 
        !isNaN(store.lat) && !isNaN(store.lng) &&
        store.lat >= -90 && store.lat <= 90 &&
        store.lng >= -180 && store.lng <= 180
      )
      
      if (validDayStores.length > 0) {
        const optimizedRoute = generateOptimalRoute(validDayStores)
        
        try {
          const validation = validateDayRoute(optimizedRoute, 1)
          if (!validation.valid) {
            console.warn(`警告: ${date} 的路线总时间 ${validation.totalTime.toFixed(2)} 小时，可能超过8小时`)
          }
        } catch (error) {
          console.warn(`验证路线失败: ${date}`, error)
        }

        routes.push({
          date,
          stores: optimizedRoute,
          accepted: false,
          editing: false,
        })
      }
    }
    
    dateIndex++
  }

  // 检查是否所有门店都已分配
  const assignedCount = routes.reduce((sum, route) => sum + route.stores.length, 0)
  if (assignedCount < sortedStores.length) {
    console.warn(`警告: 只分配了 ${assignedCount}/${sortedStores.length} 家门店，可用工作日可能不足`)
  } else {
    console.log(`✅ 成功为所有 ${sortedStores.length} 家剩余门店分配了路线`)
  }

  return routes
}

// 本地智能分组算法（按地理位置和省份分组）
// 保留此函数作为备用算法
// @ts-ignore - 未使用的函数，保留作为备用
function groupStoresByLocation(stores: Store[], storesPerDay: number): number[][] {
  const groups: number[][] = []
  
  // 按省份分组
  const storesByProvince = new Map<string, number[]>()
  stores.forEach((store: Store, index: number) => {
    if (!storesByProvince.has(store.province)) {
      storesByProvince.set(store.province, [])
    }
    storesByProvince.get(store.province)!.push(index)
  })

  // 对每个省份的门店进行分组
  storesByProvince.forEach((indices, _province) => {
    const provinceStores = indices.map((idx: number) => ({ ...stores[idx], originalIndex: idx }))
    
    // 按纬度排序，将相近的门店分在一组
    provinceStores.sort((a, b) => {
      const distA = Math.sqrt(a.lat * a.lat + a.lng * a.lng)
      const distB = Math.sqrt(b.lat * b.lat + b.lng * b.lng)
      return distA - distB
    })

    // 将门店分成每组最多 storesPerDay 个
    for (let i = 0; i < provinceStores.length; i += storesPerDay) {
      const group = provinceStores.slice(i, i + storesPerDay).map(s => s.originalIndex)
      groups.push(group)
    }
  })

  return groups
}

// 格式化路线显示
export function formatRoute(stores: Store[]): string {
  if (stores.length === 0) return '无'
  return stores.map(s => s.name).join(' → ')
}

