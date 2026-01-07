import { useEffect, useRef, useState } from 'react'
import type { Store } from '../utils/excelParser'
import type { Route } from '../utils/routeGenerator'

interface MapProps {
  stores: Store[]
  routes: Route[]
  selectedDate: string | null
}

declare global {
  interface Window {
    AMap: any
    initAMap?: () => void
  }
}

export default function Map({ stores, routes, selectedDate }: MapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<any>(null)
  const markersRef = useRef<any[]>([])
  const polylinesRef = useRef<any[]>([])
  const [mapLoaded, setMapLoaded] = useState(false)

  // 加载高德地图脚本
  useEffect(() => {
    const apiKey = import.meta.env.VITE_MAP_API_KEY || ''
    
    if (!apiKey) {
      console.warn('未配置地图 API Key，请在 .env 文件中设置 VITE_MAP_API_KEY')
      return
    }

    // 检查是否已加载
    if (window.AMap) {
      setMapLoaded(true)
      return
    }

    const script = document.createElement('script')
    script.src = `https://webapi.amap.com/maps?v=2.0&key=${apiKey}&callback=initAMap`
    script.async = true
    script.defer = true

    window.initAMap = () => {
      setMapLoaded(true)
    }

    document.head.appendChild(script)

    return () => {
      if (window.initAMap) {
        // @ts-ignore - 清理全局函数
        delete window.initAMap
      }
    }
  }, [])

  // 初始化地图
  useEffect(() => {
    if (!mapLoaded || !window.AMap || !mapContainerRef.current) return

    // 如果地图已初始化，先销毁
    if (mapInstanceRef.current) {
      mapInstanceRef.current.destroy()
      markersRef.current = []
    }

    // 创建地图实例
    const map = new window.AMap.Map(mapContainerRef.current, {
      zoom: 5,
      center: [104.0, 35.0], // 中国中心点
      mapStyle: 'amap://styles/darkblue', // 深色主题，省界会自动显示为浅灰色线条
      viewMode: '2D',
      // 移除默认控件，实现无边框效果
      zoomEnable: true,
      dragEnable: true,
      rotateEnable: false,
      pitchEnable: false,
      // 移除默认UI控件
      resizeEnable: true,
      // 禁用默认控件，实现无边框设计
      toolbar: false,
      controlBar: false,
      scale: false,
    })

    // 高德地图的 darkblue 主题会自动显示浅灰色省界
    // 无需额外配置，省界会以浅灰色线条显示

    mapInstanceRef.current = map

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.destroy()
        mapInstanceRef.current = null
      }
    }
  }, [mapLoaded])

  // 更新门店标注和路线
  useEffect(() => {
    if (!mapLoaded || !window.AMap || !mapInstanceRef.current) return

    const map = mapInstanceRef.current

    // 清除旧标记和路线
    markersRef.current.forEach(marker => marker.setMap(null))
    markersRef.current = []
    polylinesRef.current.forEach(polyline => polyline.setMap(null))
    polylinesRef.current = []

    if (stores.length === 0) {
      console.log('没有门店数据，不创建标记')
      return
    }

    console.log(`开始创建门店标记，门店总数: ${stores.length}`)

    // 获取已接受的路线和选中的路线
    const acceptedRoutes = routes.filter(r => r.accepted)
    const selectedRoute = routes.find(r => r.date === selectedDate)
    const activeRoutes = selectedRoute ? [selectedRoute] : acceptedRoutes

    // 创建门店标记（已接受路线的门店用绿色，其他用浅灰色）
    const acceptedStoreNames = new Set(
      acceptedRoutes.flatMap(r => r.stores.map(s => s.name))
    )
    const activeStoreNames = new Set(
      activeRoutes.flatMap(r => r.stores.map(s => s.name))
    )

    const bounds = new window.AMap.Bounds()
    const validStores: Store[] = []
    
    stores.forEach(store => {
      // 验证坐标是否有效（不是 NaN 且在合理范围内）
      if (isNaN(store.lat) || isNaN(store.lng) || 
          store.lat < -90 || store.lat > 90 || 
          store.lng < -180 || store.lng > 180) {
        console.warn(`跳过无效坐标的门店: ${store.name} (${store.province}), 坐标: (${store.lat}, ${store.lng})`)
        return
      }

      validStores.push(store)
      const isAccepted = acceptedStoreNames.has(store.name)
      const isActive = activeStoreNames.has(store.name)
      
      // 根据状态选择颜色：使用与深色地图主题和谐的颜色
      // 默认状态使用柔和的灰色，与深色地图更协调
      const fillColor = isAccepted 
        ? '#10B981' // 已接受：绿色
        : (isActive 
          ? '#9CA3AF' // 选中路线：稍亮的灰色
          : '#6B7280') // 默认：柔和的灰色，与地图更和谐
      const strokeColor = isAccepted 
        ? '#059669' // 已接受：深绿色边框
        : (isActive 
          ? '#D1D5DB' // 选中路线：浅灰色边框
          : '#9CA3AF') // 默认：稍亮的灰色边框

      try {
        // 创建精致的点标记（默认状态）- 缩小尺寸，与深色地图主题和谐
        const markerSize = 14 // 缩小标记点尺寸
        const circleRadius = 5 // 缩小圆半径
        const strokeWidth = 1.5 // 细边框
        
        const marker = new window.AMap.Marker({
          position: [store.lng, store.lat],
          title: store.name,
          zIndex: isAccepted ? 200 : (isActive ? 150 : 100),
          icon: new window.AMap.Icon({
            size: new window.AMap.Size(markerSize, markerSize),
            image: 'data:image/svg+xml;base64,' + btoa(`
              <svg width="${markerSize}" height="${markerSize}" xmlns="http://www.w3.org/2000/svg">
                <circle cx="${markerSize/2}" cy="${markerSize/2}" r="${circleRadius}" fill="${fillColor}" stroke="${strokeColor}" stroke-width="${strokeWidth}" opacity="0.9"/>
              </svg>
            `),
            imageSize: new window.AMap.Size(markerSize, markerSize),
          }),
        })

        // 添加信息窗口（气泡提示）- 鼠标悬浮显示门店名称
        // 使用自定义样式，去除默认白色外框，与深色地图主题一致
        const infoWindow = new window.AMap.InfoWindow({
          isCustom: true, // 使用自定义样式，去除默认白色外框
          content: `<div style="padding: 6px 10px; color: #E5E7EB; font-size: 12px; background: rgba(10, 14, 39, 0.92); border: none; border-radius: 4px; box-shadow: 0 2px 8px rgba(0,0,0,0.6); backdrop-filter: blur(6px);">
            <div style="font-weight: 500; margin-bottom: 2px; font-size: 12px; color: #E5E7EB;">${store.name}</div>
            <div style="color: #9CA3AF; font-size: 11px;">${store.province}</div>
          </div>`,
          offset: new window.AMap.Pixel(0, -10),
          closeWhenClickMap: false,
          autoMove: false,
        })
        
        // 通过 CSS 覆盖高德地图 InfoWindow 的默认白色背景
        // 在打开后动态修改样式
        const originalOpen = infoWindow.open.bind(infoWindow)
        infoWindow.open = function(map: any, position: any) {
          originalOpen(map, position)
          // 延迟修改样式，确保 InfoWindow DOM 已创建
          setTimeout(() => {
            try {
              const infoWindowEl = document.querySelector('.amap-info-content') as HTMLElement
              if (infoWindowEl) {
                // 移除默认的白色背景和边框
                infoWindowEl.style.background = 'transparent'
                infoWindowEl.style.border = 'none'
                infoWindowEl.style.boxShadow = 'none'
                // 查找父容器并修改
                const parent = infoWindowEl.parentElement
                if (parent) {
                  parent.style.background = 'transparent'
                  parent.style.border = 'none'
                  parent.style.boxShadow = 'none'
                }
              }
            } catch (e) {
              console.warn('修改 InfoWindow 样式失败:', e)
            }
          }, 10)
        }

        // 鼠标悬浮事件：显示门店名称气泡
        marker.on('mouseover', () => {
          try {
            infoWindow.open(map, marker.getPosition())
          } catch (error) {
            console.warn(`打开信息窗口失败: ${store.name}`, error)
          }
        })

        // 鼠标移出事件：关闭气泡
        marker.on('mouseout', () => {
          try {
            infoWindow.close()
          } catch (error) {
            console.warn(`关闭信息窗口失败: ${store.name}`, error)
          }
        })

        // 将标记添加到地图
        marker.setMap(map)
        markersRef.current.push(marker)
        
        // 只对有效坐标扩展边界
        try {
          bounds.extend([store.lng, store.lat])
        } catch (error) {
          console.warn(`扩展边界失败: ${store.name}`, error)
        }
      } catch (error) {
        console.error(`创建门店标记失败: ${store.name}`, error)
      }
    })

    console.log(`成功创建 ${markersRef.current.length} 个门店标记`)

    console.log(`有效门店数量: ${validStores.length}/${stores.length}`)

    // 绘制路线（银色线条按拜访顺序连接）
    activeRoutes.forEach(route => {
      if (route.stores.length < 2) return

      // 按照路线顺序连接门店，过滤掉无效坐标
      const path = route.stores
        .filter(store => {
          const isValid = !isNaN(store.lat) && !isNaN(store.lng) &&
                         store.lat >= -90 && store.lat <= 90 &&
                         store.lng >= -180 && store.lng <= 180
          if (!isValid) {
            console.warn(`路线中包含无效坐标的门店: ${store.name}`)
          }
          return isValid
        })
        .map(store => [store.lng, store.lat])
      
      if (path.length < 2) {
        console.warn(`路线 ${route.date} 的有效门店少于2个，跳过绘制`)
        return
      }
      
      try {
        const polyline = new window.AMap.Polyline({
          path: path,
          strokeColor: '#C0C0C0', // 银色
          strokeWeight: 3,
          strokeOpacity: 0.8,
          lineJoin: 'round',
          lineCap: 'round',
          zIndex: 50,
          // 添加箭头显示方向
          showDir: true,
        })

        polyline.setMap(map)
        polylinesRef.current.push(polyline)
      } catch (error) {
        console.error(`绘制路线失败: ${route.date}`, error)
      }
    })

    // 根据门店位置调整地图视野（省份级别）
    // 只使用有效坐标的门店
    if (validStores.length > 0) {
      // 分析省份，确定中心点和缩放级别
      const provinces = new Set(validStores.map(s => s.province))
      const provinceCount = provinces.size

      // 计算所有有效门店的边界
      const lngs = validStores.map(s => s.lng).filter(lng => !isNaN(lng))
      const lats = validStores.map(s => s.lat).filter(lat => !isNaN(lat))
      
      if (lngs.length === 0 || lats.length === 0) {
        console.warn('没有有效的坐标用于调整地图视野')
        return
      }
      
      const minLng = Math.min(...lngs)
      const maxLng = Math.max(...lngs)
      const minLat = Math.min(...lats)
      const maxLat = Math.max(...lats)

      console.log('地图视野调整:', {
        provinceCount,
        provinces: Array.from(provinces),
        bounds: { minLng, maxLng, minLat, maxLat }
      })

      // 使用setTimeout确保地图完全加载后再调整视野
      setTimeout(() => {
        try {
          // 再次验证坐标有效性
          if (isNaN(minLng) || isNaN(maxLng) || isNaN(minLat) || isNaN(maxLat)) {
            console.error('计算出的边界包含 NaN 值，无法调整地图视野')
            return
          }

          if (provinceCount === 1) {
            // 单个省份，使用省份级别缩放（约8-10级）
            const centerLng = (minLng + maxLng) / 2
            const centerLat = (minLat + maxLat) / 2
            
            // 再次验证中心点
            if (isNaN(centerLng) || isNaN(centerLat)) {
              console.error('计算出的中心点包含 NaN 值')
              return
            }
            
            // 根据门店分布范围调整缩放级别
            const lngRange = maxLng - minLng
            const latRange = maxLat - minLat
            const maxRange = Math.max(lngRange, latRange)
            
            let zoom = 8
            if (maxRange < 0.5) zoom = 10
            else if (maxRange < 1) zoom = 9
            else if (maxRange < 2) zoom = 8
            else zoom = 7

            console.log(`单个省份，设置中心点: [${centerLng}, ${centerLat}], 缩放级别: ${zoom}`)
            map.setZoomAndCenter(zoom, [centerLng, centerLat])
          } else if (provinceCount <= 3) {
            // 2-3个省份，使用边界框，添加边距
            console.log('2-3个省份，使用边界框调整')
            
            // 验证计算出的边界
            if (isNaN(minLng) || isNaN(maxLng) || isNaN(minLat) || isNaN(maxLat)) {
              console.error('计算出的边界包含 NaN 值，无法调整地图视野')
              return
            }
            
            try {
              // 检查bounds是否有效且包含有效坐标
              if (bounds && typeof bounds.getSouthWest === 'function' && typeof bounds.getNorthEast === 'function') {
                const sw = bounds.getSouthWest()
                const ne = bounds.getNorthEast()
                if (sw && ne && 
                    !isNaN(sw.getLng()) && !isNaN(sw.getLat()) &&
                    !isNaN(ne.getLng()) && !isNaN(ne.getLat())) {
                  map.setBounds(bounds, false, [50, 50, 50, 50])
                  // 稍微缩小一点，确保能看到省界
                  setTimeout(() => {
                    try {
                      const currentZoom = map.getZoom()
                      if (currentZoom > 6) {
                        map.setZoom(currentZoom - 1)
                      }
                    } catch (e) {
                      console.warn('调整缩放级别失败:', e)
                    }
                  }, 100)
                } else {
                  throw new Error('bounds坐标无效')
                }
              } else {
                throw new Error('bounds方法不可用')
              }
            } catch (boundsError) {
              // 如果bounds不可用，使用计算出的边界
              console.warn('使用bounds失败，改用计算边界:', boundsError)
              const centerLng = (minLng + maxLng) / 2
              const centerLat = (minLat + maxLat) / 2
              
              // 再次验证中心点
              if (isNaN(centerLng) || isNaN(centerLat)) {
                console.error('计算出的中心点包含 NaN 值')
                return
              }
              
              const lngRange = maxLng - minLng
              const latRange = maxLat - minLat
              const maxRange = Math.max(lngRange, latRange)
              
              let zoom = 7
              if (maxRange < 1) zoom = 8
              else if (maxRange < 2) zoom = 7
              else zoom = 6
              
              console.log(`使用计算边界，设置中心点: [${centerLng}, ${centerLat}], 缩放级别: ${zoom}`)
              map.setZoomAndCenter(zoom, [centerLng, centerLat])
            }
          } else {
            // 多个省份，显示全国
            console.log('多个省份，显示全国')
            map.setZoomAndCenter(5, [104.0, 35.0])
          }
        } catch (error) {
          console.error('调整地图视野失败:', error)
        }
      }, 300) // 延迟300ms确保地图和标记都已加载
    }
  }, [stores, routes, selectedDate, mapLoaded])

  return (
    <div className="w-full h-[400px] bg-dark-blue-900 relative" style={{ minHeight: '400px' }}>
      <div
        ref={mapContainerRef}
        className="w-full h-full"
        style={{ 
          minHeight: '400px',
          // 移除边框，直接铺在背景色上
          border: 'none',
          outline: 'none'
        }}
      />
      {!mapLoaded && (
        <div className="absolute inset-0 flex items-center justify-center bg-dark-blue-900 text-gray-400">
          <div className="text-center">
            <div className="mb-2">正在加载地图...</div>
            {!import.meta.env.VITE_MAP_API_KEY && (
              <div className="text-sm text-yellow-400">
                请在 .env 文件中配置 VITE_MAP_API_KEY
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

