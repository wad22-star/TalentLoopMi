import { useState, useRef } from 'react'
import { parseExcelFile, type Store } from './utils/excelParser'
import { generateRoutes, formatRoute, type Route } from './utils/routeGenerator'
import Map from './components/Map'

function App() {
  const [llmInput, setLlmInput] = useState('')
  const [stores, setStores] = useState<Store[]>([])
  const [uploadError, setUploadError] = useState<string>('')
  const [routes, setRoutes] = useState<Route[]>([])
  const [editingRouteIndex, setEditingRouteIndex] = useState<number | null>(null)
  const [editingRouteText, setEditingRouteText] = useState<string>('')
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [showLLMConfig, setShowLLMConfig] = useState(false)
  const [llmApiKey, setLlmApiKey] = useState<string>(() => {
    return localStorage.getItem('llm_api_key') || '053752862c06449bb47334791e562166.1GjNHGvmCrckhIhQ'
  })
  const [llmApiUrl, setLlmApiUrl] = useState<string>(() => {
    return localStorage.getItem('llm_api_url') || 'https://open.bigmodel.cn/api/paas/v4/chat/completions'
  })
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleExcelUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    // 验证文件类型
    const validTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', // .xlsx
      'application/vnd.ms-excel', // .xls
    ]
    const validExtensions = ['.xlsx', '.xls']
    const fileName = file.name.toLowerCase()
    
    if (!validTypes.includes(file.type) && !validExtensions.some(ext => fileName.endsWith(ext))) {
      setUploadError('请上传 .xlsx 或 .xls 格式的 Excel 文件')
      return
    }

    setUploadError('')
    
    try {
      const parsedStores = await parseExcelFile(file)
      setStores(parsedStores)
      console.log('解析的门店数据:', parsedStores)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : '解析失败'
      setUploadError(errorMessage)
      console.error('Excel 解析错误:', error)
    }

    // 清空 input，允许重复上传同一文件
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleExcelButtonClick = () => {
    fileInputRef.current?.click()
  }

  const handleLLMSubmit = async () => {
    if (stores.length === 0) {
      setUploadError('请先上传门店 Excel 文件')
      return
    }

    if (!llmInput.trim()) {
      return
    }

    let loadingMessage: HTMLElement | null = null
    try {
      setUploadError('')
      // 显示加载提示
      loadingMessage = document.createElement('div')
      loadingMessage.className = 'fixed top-4 right-4 bg-blue-600 text-white px-6 py-3 rounded-lg shadow-lg z-50'
      loadingMessage.textContent = '正在生成路线，请稍候...'
      document.body.appendChild(loadingMessage)

      const llmConfig = llmApiKey && llmApiUrl ? {
        apiKey: llmApiKey,
        apiUrl: llmApiUrl
      } : undefined

      console.log('开始生成路线，门店数量:', stores.length)
      // 传递已存在的路线（包括已接受的路线），以便LLM知道哪些路线不能修改
      const newRoutes = await generateRoutes(stores, llmInput, llmConfig, routes)
      console.log('路线生成完成，生成路线数:', newRoutes.length)
      
      setRoutes(newRoutes)
      setLlmInput('')
      
      if (newRoutes.length === 0) {
        setUploadError('未能生成路线，请检查门店数据或查看控制台了解详情')
      } else {
        // 清除之前的错误信息
        setUploadError('')
      }
    } catch (error) {
      console.error('生成路线失败:', error)
      const errorMessage = error instanceof Error ? error.message : '生成路线失败，请重试'
      setUploadError(errorMessage)
      
      // 显示详细错误信息
      if (error instanceof Error) {
        console.error('错误堆栈:', error.stack)
      }
    } finally {
      // 确保无论成功还是失败，都要移除加载提示
      if (loadingMessage && document.body.contains(loadingMessage)) {
        try {
          document.body.removeChild(loadingMessage)
        } catch (e) {
          console.warn('移除加载提示失败:', e)
        }
      }
    }
  }

  const handleAcceptRoute = (index: number) => {
    const newRoutes = [...routes]
    newRoutes[index].accepted = true
    setRoutes(newRoutes)
  }

  const handleEditRoute = (index: number) => {
    const route = routes[index]
    setEditingRouteIndex(index)
    setEditingRouteText(formatRoute(route.stores))
  }

  const handleSaveRoute = (index: number) => {
    // 解析编辑的路线文本（简化处理：按门店名称匹配）
    const storeNames = editingRouteText.split('→').map(s => s.trim())
    const newStores: Store[] = []
    
    storeNames.forEach(name => {
      const store = stores.find(s => s.name === name)
      if (store) {
        newStores.push(store)
      }
    })

    if (newStores.length > 0) {
      const newRoutes = [...routes]
      newRoutes[index].stores = newStores
      newRoutes[index].editing = false
      setRoutes(newRoutes)
    }

    setEditingRouteIndex(null)
    setEditingRouteText('')
  }

  const handleCancelEdit = () => {
    setEditingRouteIndex(null)
    setEditingRouteText('')
  }

  const handleRouteClick = (date: string) => {
    setSelectedDate(date === selectedDate ? null : date)
  }

  const handleLLMConfigClick = () => {
    setShowLLMConfig(true)
  }

  const handleLLMConfigSave = () => {
    localStorage.setItem('llm_api_key', llmApiKey)
    localStorage.setItem('llm_api_url', llmApiUrl)
    setShowLLMConfig(false)
    alert('LLM API 配置已保存')
  }

  const handleLLMConfigCancel = () => {
    // 恢复保存的值
    setLlmApiKey(localStorage.getItem('llm_api_key') || '053752862c06449bb47334791e562166.1GjNHGvmCrckhIhQ')
    setLlmApiUrl(localStorage.getItem('llm_api_url') || 'https://open.bigmodel.cn/api/paas/v4/chat/completions')
    setShowLLMConfig(false)
  }

  return (
    <div className="min-h-screen bg-dark-blue-900 text-gray-300">
      {/* 顶部按钮区域 */}
      <div className="flex justify-between items-center p-4">
        <div className="flex gap-4">
          <button 
            onClick={handleLLMConfigClick}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors"
          >
            LLM API配置
          </button>
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleExcelUpload}
            accept=".xlsx,.xls"
            className="hidden"
          />
          <button
            onClick={handleExcelButtonClick}
            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors"
          >
            Excel上传
          </button>
        </div>
      </div>

      {/* 标题 */}
      <div className="text-center py-8">
        <h1 className="text-6xl font-bold bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent">
          Talent Loop
        </h1>
        {uploadError && (
          <div className="mt-4 max-w-2xl mx-auto px-4 py-2 bg-red-600/20 border border-red-500 rounded-lg text-red-300">
            {uploadError}
          </div>
        )}
        {stores.length > 0 && (
          <div className="mt-4 max-w-2xl mx-auto px-4 py-2 bg-green-600/20 border border-green-500 rounded-lg text-green-300">
            成功解析 {stores.length} 家门店
          </div>
        )}
      </div>

      {/* 地图容器 */}
      <div className="mb-8">
        <Map 
          stores={stores} 
          routes={routes.filter(r => r.accepted || r.date === selectedDate)}
          selectedDate={selectedDate}
        />
      </div>

      {/* LLM对话框 */}
      <div className="max-w-4xl mx-auto px-4 mb-8">
        <div className="flex gap-4">
          <input
            type="text"
            value={llmInput}
            onChange={(e) => setLlmInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                handleLLMSubmit()
              }
            }}
            placeholder="输入指令，如：生成本月路线、15号去A门店、修改未接受的路线"
            className="flex-1 px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg focus:outline-none focus:border-purple-500 text-gray-300"
          />
          <button
            onClick={handleLLMSubmit}
            className="px-6 py-3 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 rounded-lg transition-colors font-medium"
          >
            发送
          </button>
        </div>
      </div>

      {/* Loop表格 */}
      <div className="max-w-6xl mx-auto px-4 pb-8">
        <div className="bg-gray-800 rounded-lg overflow-hidden">
          <table className="w-full">
            <thead className="bg-gray-700">
              <tr>
                <th className="px-6 py-4 text-left font-semibold">日期</th>
                <th className="px-6 py-4 text-left font-semibold">路线</th>
                <th className="px-6 py-4 text-left font-semibold">操作</th>
              </tr>
            </thead>
            <tbody>
              {routes.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-6 py-8 text-center text-gray-400">
                    暂无路线数据，请在 LLM 对话框中输入指令生成路线
                  </td>
                </tr>
              ) : (
                routes.map((route, index) => (
                  <tr 
                    key={route.date} 
                    className={`border-t border-gray-700 ${route.accepted ? 'bg-green-900/20' : ''} ${selectedDate === route.date ? 'bg-purple-900/20' : ''} cursor-pointer hover:bg-gray-700/30`}
                    onClick={() => handleRouteClick(route.date)}
                  >
                    <td className="px-6 py-4">{route.date}</td>
                    <td className="px-6 py-4">
                      {editingRouteIndex === index ? (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={editingRouteText}
                            onChange={(e) => setEditingRouteText(e.target.value)}
                            className="flex-1 px-3 py-2 bg-gray-700 border border-gray-600 rounded text-gray-300 focus:outline-none focus:border-purple-500"
                            onClick={(e) => e.stopPropagation()}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                handleSaveRoute(index)
                              } else if (e.key === 'Escape') {
                                handleCancelEdit()
                              }
                            }}
                            autoFocus
                          />
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              handleSaveRoute(index)
                            }}
                            className="px-3 py-2 bg-green-600 hover:bg-green-700 rounded text-sm"
                          >
                            保存
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              handleCancelEdit()
                            }}
                            className="px-3 py-2 bg-gray-600 hover:bg-gray-700 rounded text-sm"
                          >
                            取消
                          </button>
                        </div>
                      ) : (
                        <span className={route.accepted ? 'text-green-300' : ''}>
                          {formatRoute(route.stores)}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                        {!route.accepted && (
                          <>
                            <button
                              onClick={() => handleAcceptRoute(index)}
                              className="px-3 py-1 bg-green-600 hover:bg-green-700 rounded text-sm transition-colors"
                            >
                              接受
                            </button>
                            <button
                              onClick={() => handleEditRoute(index)}
                              className="px-3 py-1 bg-blue-600 hover:bg-blue-700 rounded text-sm transition-colors"
                            >
                              修改
                            </button>
                          </>
                        )}
                        {route.accepted && (
                          <span className="px-3 py-1 bg-green-700 rounded text-sm text-green-200">
                            已接受
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* LLM API 配置对话框 */}
      {showLLMConfig && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={handleLLMConfigCancel}>
          <div className="bg-gray-800 rounded-lg p-6 max-w-md w-full mx-4 border border-gray-700" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-2xl font-bold mb-4 bg-gradient-to-r from-purple-400 to-pink-500 bg-clip-text text-transparent">
              LLM API 配置
            </h2>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  API Key
                </label>
                <input
                  type="password"
                  value={llmApiKey}
                  onChange={(e) => setLlmApiKey(e.target.value)}
                  placeholder="输入 LLM API Key"
                  className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-purple-500 text-gray-300"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  API URL (可选)
                </label>
                <input
                  type="text"
                  value={llmApiUrl}
                  onChange={(e) => setLlmApiUrl(e.target.value)}
                  placeholder="https://api.openai.com/v1/chat/completions"
                  className="w-full px-4 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:outline-none focus:border-purple-500 text-gray-300"
                />
              </div>
              <div className="text-sm text-gray-400">
                <p>提示：已配置智谱AI API，支持对话式路线规划。您可以通过自然语言指令定义和修改路线。</p>
              </div>
              <div className="flex gap-3 justify-end pt-4">
                <button
                  onClick={handleLLMConfigCancel}
                  className="px-4 py-2 bg-gray-600 hover:bg-gray-700 rounded-lg transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={handleLLMConfigSave}
                  className="px-4 py-2 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 rounded-lg transition-colors"
                >
                  保存
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default App

