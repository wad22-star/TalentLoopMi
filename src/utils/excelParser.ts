import * as XLSX from 'xlsx'

export interface Store {
  name: string
  province: string
  lat: number
  lng: number
}

export function parseExcelFile(file: File): Promise<Store[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    
    reader.onload = (e) => {
      try {
        const data = e.target?.result
        if (!data) {
          reject(new Error('无法读取文件'))
          return
        }

        const workbook = XLSX.read(data, { type: 'binary' })
        const firstSheetName = workbook.SheetNames[0]
        const worksheet = workbook.Sheets[firstSheetName]
        
        // 获取工作表范围
        const range = worksheet['!ref']
        console.log(`工作表范围: ${range}`)
        
        // 解析范围以获取最大行数
        let maxRowNumber = 0
        if (range) {
          const rangeParts = range.split(':')
          if (rangeParts.length === 2) {
            const endCell = rangeParts[1]
            // 提取行号（例如 "Z105" -> 105）
            const rowMatch = endCell.match(/\d+/)
            if (rowMatch) {
              maxRowNumber = parseInt(rowMatch[0])
              console.log(`工作表最大行号（根据范围）: ${maxRowNumber}`)
            }
          }
        }
        
        // 转换为 JSON，使用 defval 确保空单元格也被读取
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { 
          header: 1,
          defval: null, // 空单元格设为 null
          raw: false, // 确保数字和日期被正确解析
          blankrows: false // 跳过完全空白的行
        }) as any[][]
        
        console.log(`SheetJS 读取的行数: ${jsonData.length}`)
        
        // 如果工作表范围的行数大于读取的行数，可能需要使用不同的方法
        // 但实际上，sheet_to_json 应该已经读取了所有有数据的行
        // 如果 maxRowNumber 很大但 jsonData.length 很小，可能是中间有很多空行
        
        if (jsonData.length < 2) {
          reject(new Error('Excel 文件至少需要包含表头和数据行'))
          return
        }

        // 辅助函数：将行转换为表头数组
        const rowToHeaders = (row: any[]) => {
          return row.map((h: any) => {
            if (h === null || h === undefined || h === '') {
              return ''
            }
            return String(h).toLowerCase().trim()
          })
        }

        // 辅助函数：查找字段索引（不区分大小写，支持多种匹配方式）
        const findIndexInHeaders = (headers: string[], keywords: string[]) => {
          for (const keyword of keywords) {
            const lowerKeyword = keyword.toLowerCase()
            const index = headers.findIndex(h => {
              if (!h || typeof h !== 'string') return false
              // 支持完全匹配或包含匹配
              return h === lowerKeyword || h.includes(lowerKeyword)
            })
            if (index !== -1) return index
          }
          return -1
        }

        // 定义必需字段的关键词
        const nameKeywords = [
          '法人名称', 'name', 'company', 'store', 'shop', '门店', '店铺',
          '公司名称', '公司', '名称', '店名', '商店名称', 
          'storename', 'companyname', '店', 'title', '法人'
        ]
        const provinceKeywords = [
          '省份', 'province', '省', 'prov', '地区', '区域',
          'city', '城市', 'region', 'area', 'dlms'
        ]
        const latKeywords = [
          '纬度', 'latitude', 'lat', 'y', '坐标y', 'coordinatey',
          '纬度坐标', 'north', 'n', '百度地图'
        ]
        const lngKeywords = [
          '经度', 'longitude', 'lng', 'lon', 'x', '坐标x', 'coordinatex',
          '经度坐标', 'long', 'lngitude', 'east', 'e', '百度地图'
        ]

        // 智能检测表头行：尝试前3行，找到包含所有必需字段的行
        let headerRowIndex = -1
        const maxRowsToCheck = Math.min(3, jsonData.length - 1)
        
        for (let rowIdx = 0; rowIdx <= maxRowsToCheck; rowIdx++) {
          const testHeaders = rowToHeaders(jsonData[rowIdx] || [])
          const nameIdx = findIndexInHeaders(testHeaders, nameKeywords)
          const provinceIdx = findIndexInHeaders(testHeaders, provinceKeywords)
          const latIdx = findIndexInHeaders(testHeaders, latKeywords)
          const lngIdx = findIndexInHeaders(testHeaders, lngKeywords)
          
          // 如果找到所有必需字段，使用这一行作为表头
          if (nameIdx !== -1 && provinceIdx !== -1 && latIdx !== -1 && lngIdx !== -1) {
            headerRowIndex = rowIdx
            console.log(`检测到表头在第 ${rowIdx + 1} 行`)
            break
          }
        }

        // 如果没找到合适的表头行，使用第一行
        if (headerRowIndex === -1) {
          headerRowIndex = 0
          console.log('未找到包含所有必需字段的表头行，使用第一行')
        }

        // 表头行
        const headerRow = jsonData[headerRowIndex] || []
        const headers = rowToHeaders(headerRow)
        
        // 输出表头信息用于调试
        console.log('Excel 表头:', headers)
        
        // 查找字段索引
        const findIndex = (keywords: string[]) => findIndexInHeaders(headers, keywords)

        // 扩展关键词列表，支持更多列名变体
        const nameIndex = findIndex(nameKeywords)
        const provinceIndex = findIndex(provinceKeywords)
        const latIndex = findIndex(latKeywords)
        const lngIndex = findIndex(lngKeywords)

        // 输出识别结果用于调试
        console.log('字段识别结果:', {
          nameIndex,
          provinceIndex,
          latIndex,
          lngIndex,
          nameHeader: nameIndex !== -1 ? headers[nameIndex] : '未找到',
          provinceHeader: provinceIndex !== -1 ? headers[provinceIndex] : '未找到',
          latHeader: latIndex !== -1 ? headers[latIndex] : '未找到',
          lngHeader: lngIndex !== -1 ? headers[lngIndex] : '未找到'
        })

        // 检查必需字段
        const missingFields: string[] = []
        if (nameIndex === -1) missingFields.push('名称/公司名称')
        if (provinceIndex === -1) missingFields.push('省份')
        if (latIndex === -1) missingFields.push('纬度')
        if (lngIndex === -1) missingFields.push('经度')

        if (missingFields.length > 0) {
          const errorMsg = `缺少必需字段: ${missingFields.join(', ')}\n\n检测到的表头: ${headers.filter(h => h).join(', ')}\n\n请确保Excel文件包含以下列（列名不区分大小写）：\n- 名称列: name/company/公司名称/门店等\n- 省份列: province/省份/省等\n- 纬度列: latitude/lat/纬度等\n- 经度列: longitude/lng/经度等`
          reject(new Error(errorMsg))
          return
        }

        // 解析数据行（从表头行的下一行开始）
        const stores: Store[] = []
        const dataStartRow = headerRowIndex + 1
        let skippedCount = 0
        
        console.log(`开始解析，表头在第 ${headerRowIndex + 1} 行，数据从第 ${dataStartRow + 1} 行开始`)
        
        for (let i = dataStartRow; i < jsonData.length; i++) {
          const row = jsonData[i]
          
          // 检查行是否存在且有内容
          if (!row || !Array.isArray(row)) {
            skippedCount++
            continue
          }
          
          // 检查该行是否全为空（跳过完全空白的行）
          const hasData = row.some((cell: any) => cell !== null && cell !== undefined && String(cell).trim() !== '')
          if (!hasData) {
            skippedCount++
            continue
          }

          // 获取各字段值，使用更宽松的解析
          const nameValue = row[nameIndex]
          const provinceValue = row[provinceIndex]
          const latValue = row[latIndex]
          const lngValue = row[lngIndex]
          
          const name = nameValue != null ? String(nameValue).trim() : ''
          const province = provinceValue != null ? String(provinceValue).trim() : ''
          
          // 处理数字：尝试转换为数字，支持字符串形式的数字
          let lat: number
          let lng: number
          
          if (typeof latValue === 'number') {
            lat = latValue
          } else if (latValue != null) {
            lat = parseFloat(String(latValue).replace(/[^\d.-]/g, ''))
          } else {
            lat = NaN
          }
          
          if (typeof lngValue === 'number') {
            lng = lngValue
          } else if (lngValue != null) {
            lng = parseFloat(String(lngValue).replace(/[^\d.-]/g, ''))
          } else {
            lng = NaN
          }

          // 验证数据
          if (!name || !province || isNaN(lat) || isNaN(lng)) {
            skippedCount++
            if (skippedCount <= 10) { // 只输出前10个跳过的情况，避免控制台过多
              console.warn(`跳过第 ${i + 1} 行：数据不完整`, { 
                name: name || '(空)', 
                province: province || '(空)', 
                lat: isNaN(lat) ? '(无效)' : lat, 
                lng: isNaN(lng) ? '(无效)' : lng 
              })
            }
            continue
          }

          stores.push({ name, province, lat, lng })
        }

        console.log(`解析完成: 成功解析 ${stores.length} 家门店，跳过 ${skippedCount} 行`)
        
        if (stores.length === 0) {
          reject(new Error('未能解析出有效的门店数据'))
          return
        }

        resolve(stores)
      } catch (error) {
        reject(error instanceof Error ? error : new Error('解析 Excel 文件时出错'))
      }
    }

    reader.onerror = () => {
      reject(new Error('读取文件失败'))
    }

    reader.readAsBinaryString(file)
  })
}

