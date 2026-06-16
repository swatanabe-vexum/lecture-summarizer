import { useState, useRef, useEffect } from 'react'

interface SummarizeResult {
  transcription: string
  summary: string
  keyPoints: string[]
}

// Helper function to convert File to Base64
const fileToBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.readAsDataURL(file)
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const base64String = reader.result.split(',')[1]
        resolve(base64String)
      } else {
        reject(new Error('ファイルの読み込みに失敗しました。'))
      }
    }
    reader.onerror = (error) => reject(error)
  })
}

function App() {
  // States
  const [apiKey, setApiKey] = useState('')
  const [isKeySaved, setIsKeySaved] = useState(false)
  const [lectureTitle, setLectureTitle] = useState('')
  const [audioFile, setAudioFile] = useState<File | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState<SummarizeResult | null>(null)
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [dragActive, setDragActive] = useState(false)
  
  const fileInputRef = useRef<HTMLInputElement>(null)
  
  const STORAGE_KEY = 'gemini_summarizer_api_key'

  // Load API Key on mount
  useEffect(() => {
    const savedKey = localStorage.getItem(STORAGE_KEY)
    if (savedKey) {
      setApiKey(savedKey)
      setIsKeySaved(true)
    }
  }, [])

  // Toast handler
  const showToast = (message: string) => {
    setToastMessage(message)
    setTimeout(() => {
      setToastMessage(null)
    }, 2500)
  }

  // API Key handlers
  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault()
    if (!apiKey.trim()) {
      showToast('APIキーを入力してください。')
      return
    }
    localStorage.setItem(STORAGE_KEY, apiKey.trim())
    setIsKeySaved(true)
    showToast('APIキーをブラウザに保存しました。')
  }

  const handleResetKey = () => {
    localStorage.removeItem(STORAGE_KEY)
    setIsKeySaved(false)
    setApiKey('')
    setResult(null)
    showToast('APIキーを削除しました。')
  }

  // Drag and Drop handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true)
    } else if (e.type === "dragleave") {
      setDragActive(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0]
      if (file.type.startsWith('audio/')) {
        setAudioFile(file)
        showToast(`音声ファイル「${file.name}」を選択しました。`)
      } else {
        showToast('音声ファイルのみアップロード可能です。')
      }
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0]
      setAudioFile(file)
      showToast(`音声ファイル「${file.name}」を選択しました。`)
    }
  }

  // Process Real Gemini Request (Using direct fetch to avoid SDK routing issues)
  const handleProcess = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!audioFile) {
      showToast('音声ファイルを選択してください。')
      return
    }
    if (!apiKey.trim()) {
      showToast('APIキーが正しく登録されていません。')
      return
    }
    
    setIsLoading(true)
    setResult(null)
    
    try {
      // 1. Convert audio file to Base64
      const base64Data = await fileToBase64(audioFile)
      
      // 2. Define structured instructions
      const prompt = `音声ファイルを解析し、以下の指示に従って「文字起こし」「3行要約」「箇条書きの要点」を日本語で作成してください。
講義名/タイトル: ${lectureTitle || '名称未設定の講義'}

【指示】
1. transcription (文字起こし全文): 音声の内容を忠実に、かつ読みやすくテキスト化してください。
2. summary (3行要約): 講義全体の要約を、必ず【厳密に3つの文（改行コード\\nで区切られた3つの短い行）】として作成してください。4行以上出力してはいけません。1つの文あたり約50文字以内で、簡潔かつ明確に記述してください。
3. keyPoints (要点): 講義の重要ポイントを3個〜5個の箇条書き用の配列として抽出してください。各項目には「・」などの箇条書き記号は含めないでください。`

      // 3. Prepare payload for Gemini API v1beta generateContent
      const payload = {
        contents: [
          {
            parts: [
              {
                inlineData: {
                  mimeType: audioFile.type,
                  data: base64Data
                }
              },
              {
                text: prompt
              }
            ]
          }
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: {
              transcription: { 
                type: 'STRING', 
                description: '音声ファイルの正確な全文文字起こし' 
              },
              summary: { 
                type: 'STRING', 
                description: '音声内容の要約。必ず【厳密に3つの文章（改行コード\\nで区切られた3行のみ）】で構成され、4行以上や余計な解説、空行などは絶対に含めないこと。各行は50文字程度で簡潔に書くこと。' 
              },
              keyPoints: {
                type: 'ARRAY',
                items: { type: 'STRING' },
                description: '重要ポイントの箇条書き（3〜5個）の配列。各要素に箇条書き記号を含めないこと。'
              }
            },
            required: ['transcription', 'summary', 'keyPoints']
          }
        }
      }

      // 4. Send direct HTTP request using fetch
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash:generateContent?key=${encodeURIComponent(apiKey.trim())}`
      
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload)
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        const apiErrorMessage = errorData.error?.message || `HTTP error! status: ${response.status}`
        throw new Error(apiErrorMessage)
      }

      const responseData = await response.json()
      
      // 5. Parse output
      const candidateText = responseData.candidates?.[0]?.content?.parts?.[0]?.text
      if (candidateText) {
        const parsedResult = JSON.parse(candidateText) as SummarizeResult
        setResult(parsedResult)
        showToast('要約の生成が完了しました！')
      } else {
        throw new Error('APIから有効なテキスト応答が得られませんでした。')
      }
    } catch (error: any) {
      console.error('Gemini API Error:', error)
      showToast(`エラーが発生しました: ${error.message || 'リクエスト中に何らかのエラーが発生しました。'}`)
    } finally {
      setIsLoading(false)
    }
  }

  // Copy to clipboard helper
  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text)
      .then(() => {
        showToast(`${label}をクリップボードにコピーしました！`)
      })
      .catch(() => {
        showToast('コピーに失敗しました。')
      })
  }

  return (
    <div className="bg-mesh-gradient min-h-screen text-slate-100 flex flex-col selection:bg-purple-500/30 selection:text-purple-200">
      {/* Header */}
      <header className="border-b border-white/5 py-4 px-6 sticky top-0 backdrop-blur-md bg-slate-950/40 z-30 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-600 flex items-center justify-center shadow-lg shadow-purple-500/20">
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-bold bg-gradient-to-r from-indigo-200 via-purple-200 to-pink-200 bg-clip-text text-transparent">
              LectureScribe AI
            </h1>
            <p className="text-[10px] text-slate-400 font-medium tracking-wider uppercase">Audio Summarizer</p>
          </div>
        </div>

        {isKeySaved && (
          <button
            onClick={handleResetKey}
            className="text-xs px-3 py-1.5 rounded-lg border border-white/10 hover:border-red-500/30 hover:bg-red-500/10 hover:text-red-400 transition-all font-medium flex items-center gap-1.5"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            <span className="hidden sm:inline">キーを変更</span>
          </button>
        )}
      </header>

      {/* Main Container */}
      <main className="flex-grow max-w-3xl w-full mx-auto p-4 md:p-6 flex flex-col gap-6 justify-center">
        
        {!isKeySaved ? (
          /* API KEY FORM */
          <div className="glass-panel rounded-2xl p-6 md:p-8 shadow-2xl relative overflow-hidden transition-all duration-300">
            <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 rounded-full blur-3xl -z-10" />
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-purple-500/5 rounded-full blur-3xl -z-10" />
            
            <div className="max-w-md mx-auto text-center">
              <div className="w-12 h-12 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center mx-auto mb-4 border border-indigo-500/20">
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                </svg>
              </div>
              <h2 className="text-xl md:text-2xl font-bold mb-2">Gemini APIキーの登録</h2>
              <p className="text-sm text-slate-400 mb-6 leading-relaxed">
                本アプリはサーバーを介さず、お使いのブラウザから直接 Gemini API を呼び出します。
                APIキーはローカルストレージにのみ保存され、安全に管理されます。
              </p>

              <form onSubmit={handleSaveKey} className="space-y-4 text-left">
                <div>
                  <label htmlFor="apiKey" className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                    Google AI Studio API キー
                  </label>
                  <input
                    type="password"
                    id="apiKey"
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="AIzaSy..."
                    className="w-full bg-slate-900/60 border border-white/10 rounded-xl px-4 py-3 text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500/50 transition-all text-sm font-mono"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white rounded-xl py-3 px-4 font-semibold text-sm shadow-lg shadow-purple-500/15 hover:shadow-purple-500/25 transition-all transform active:scale-[0.98] flex items-center justify-center gap-2"
                >
                  キーを保存して開始
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </form>

              <div className="mt-6 text-xs text-slate-500">
                APIキーをお持ちでない場合は、
                <a
                  href="https://aistudio.google.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-indigo-400 hover:text-indigo-300 underline transition-colors"
                >
                  Google AI Studio
                </a>
                から無料で作成できます。
              </div>
            </div>
          </div>
        ) : (
          /* MAIN APPLICATION */
          <div className="space-y-6">
            
            {/* INPUT FORM */}
            <form onSubmit={handleProcess} className="glass-panel rounded-2xl p-5 md:p-6 shadow-xl space-y-5">
              
              {/* Lecture Title Input */}
              <div className="space-y-2">
                <label htmlFor="lectureTitle" className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  講義名 / タイトル
                </label>
                <input
                  type="text"
                  id="lectureTitle"
                  value={lectureTitle}
                  onChange={(e) => setLectureTitle(e.target.value)}
                  placeholder="例: 2026-06-15 アルゴリズムとデータ構造 第10回"
                  disabled={isLoading}
                  className="w-full bg-slate-900/40 border border-white/10 rounded-xl px-4 py-3 text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-purple-500/40 focus:border-purple-500/50 transition-all text-sm disabled:opacity-50"
                />
              </div>

              {/* Audio File Selection / Drag-Drop Zone */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  音声ファイル
                </label>
                
                <div
                  onDragEnter={handleDrag}
                  onDragOver={handleDrag}
                  onDragLeave={handleDrag}
                  onDrop={handleDrop}
                  onClick={() => !isLoading && fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
                    dragActive 
                      ? 'border-purple-500 bg-purple-500/10' 
                      : 'border-white/10 bg-slate-900/20 hover:bg-slate-900/40 hover:border-white/20'
                  } ${audioFile ? 'border-indigo-500/50 bg-indigo-950/10' : ''} ${isLoading ? 'opacity-50 pointer-events-none' : ''}`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="audio/*"
                    onChange={handleFileChange}
                    className="hidden"
                    disabled={isLoading}
                  />
                  
                  {!audioFile ? (
                    <div className="space-y-3">
                      <div className="w-12 h-12 rounded-full bg-slate-800/60 text-slate-400 flex items-center justify-center mx-auto border border-white/5">
                        <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                        </svg>
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-slate-200">
                          ファイルをドラッグ＆ドロップするか、クリックしてアップロード
                        </p>
                        <p className="text-xs text-slate-500">
                          MP3, M4A, WAV などの音声ファイルに対応
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between bg-indigo-500/10 border border-indigo-500/20 rounded-xl p-3.5 max-w-xl mx-auto text-left">
                      <div className="flex items-center gap-3 truncate">
                        <div className="w-10 h-10 rounded-lg bg-indigo-500/20 text-indigo-400 flex items-center justify-center shrink-0">
                          <svg className="w-5 h-5 animate-pulse" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z" />
                          </svg>
                        </div>
                        <div className="truncate">
                          <p className="text-sm font-semibold text-indigo-200 truncate">{audioFile.name}</p>
                          <p className="text-xs text-indigo-400/80">
                            {(audioFile.size / (1024 * 1024)).toFixed(2)} MB
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setAudioFile(null)
                        }}
                        className="p-1.5 rounded-lg hover:bg-white/5 text-slate-400 hover:text-red-400 transition-colors"
                      >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={isLoading || !audioFile}
                className="w-full bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed disabled:brightness-100 text-white rounded-xl py-3.5 px-4 font-semibold text-sm shadow-lg shadow-purple-500/10 transition-all flex items-center justify-center gap-2 active:scale-[0.99]"
              >
                {isLoading ? (
                  <>
                    <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>音声ファイルを解析中（数十秒かかる場合があります）...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                    <span>要約と文字起こしを生成する (Mock)</span>
                  </>
                )}
              </button>
            </form>

            {/* SKELETON / LOADING LOADER */}
            {isLoading && (
              <div className="glass-panel rounded-2xl p-5 md:p-6 shadow-xl space-y-6">
                <div className="flex items-center gap-3">
                  <div className="h-6 w-32 shimmer-loader rounded" />
                </div>
                <div className="space-y-3">
                  <div className="h-4 w-full shimmer-loader rounded" />
                  <div className="h-4 w-11/12 shimmer-loader rounded" />
                  <div className="h-4 w-4/5 shimmer-loader rounded" />
                </div>
                <hr className="border-white/5" />
                <div className="space-y-3">
                  <div className="h-4 w-1/3 shimmer-loader rounded" />
                  <div className="h-4 w-full shimmer-loader rounded" />
                  <div className="h-4 w-5/6 shimmer-loader rounded" />
                </div>
              </div>
            )}

            {/* GENERATION RESULTS AREA */}
            {result && !isLoading && (
              <div className="space-y-6 animate-fade-in">
                
                {/* Header for Results */}
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-lg font-bold text-slate-200 flex items-center gap-2">
                    <span className="w-1.5 h-6 bg-purple-500 rounded-full" />
                    解析結果: {lectureTitle || '名称未設定の講義'}
                  </h3>
                </div>

                {/* Grid layout for Summary & Key points */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  
                  {/* Card 1: 3-line Summary */}
                  <div className="glass-panel glass-panel-hover rounded-2xl p-5 shadow-lg flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-4 border-b border-white/5 pb-3">
                        <h4 className="font-bold text-indigo-300 text-sm flex items-center gap-2">
                          <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                          要約
                        </h4>
                        <button
                          onClick={() => handleCopy(result.summary, '要約')}
                          className="text-xs text-slate-400 hover:text-indigo-300 font-medium px-2 py-1 rounded bg-white/5 border border-white/5 hover:border-indigo-500/30 transition-all flex items-center gap-1"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                          </svg>
                          コピー
                        </button>
                      </div>
                      <p className="text-sm leading-relaxed text-slate-300 whitespace-pre-wrap font-sans">
                        {result.summary}
                      </p>
                    </div>
                  </div>

                  {/* Card 2: Key Points */}
                  <div className="glass-panel glass-panel-hover rounded-2xl p-5 shadow-lg flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-4 border-b border-white/5 pb-3">
                        <h4 className="font-bold text-pink-300 text-sm flex items-center gap-2">
                          <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                          </svg>
                          重要ポイント
                        </h4>
                        <button
                          onClick={() => handleCopy(result.keyPoints.map(p => `・${p}`).join('\n'), '重要ポイント')}
                          className="text-xs text-slate-400 hover:text-pink-300 font-medium px-2 py-1 rounded bg-white/5 border border-white/5 hover:border-pink-500/30 transition-all flex items-center gap-1"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                          </svg>
                          コピー
                        </button>
                      </div>
                      <ul className="space-y-2.5">
                        {result.keyPoints.map((point, index) => (
                          <li key={index} className="flex gap-2 text-sm leading-relaxed text-slate-300">
                            <span className="text-pink-400 font-bold shrink-0 mt-0.5">•</span>
                            <span>{point}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                </div>

                {/* Card 3: Full Transcription */}
                <div className="glass-panel glass-panel-hover rounded-2xl p-5 shadow-lg">
                  <div className="flex items-center justify-between mb-4 border-b border-white/5 pb-3">
                    <h4 className="font-bold text-purple-300 text-sm flex items-center gap-2">
                      <svg className="w-4.5 h-4.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                      </svg>
                      文字起こし全文
                    </h4>
                    <button
                      onClick={() => handleCopy(result.transcription, '文字起こし全文')}
                      className="text-xs text-slate-400 hover:text-purple-300 font-medium px-2 py-1 rounded bg-white/5 border border-white/5 hover:border-purple-500/30 transition-all flex items-center gap-1"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
                      </svg>
                      コピー
                    </button>
                  </div>
                  <div className="bg-slate-950/50 rounded-xl p-4 border border-white/5 max-h-72 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10">
                    <p className="text-sm leading-relaxed text-slate-300 whitespace-pre-wrap font-sans">
                      {result.transcription}
                    </p>
                  </div>
                </div>

              </div>
            )}

          </div>
        )}

      </main>

      {/* Footer */}
      <footer className="border-t border-white/5 py-4 px-6 text-center text-xs text-slate-500 mt-auto">
        <p>© 2026 LectureScribe AI. All rights reserved. Powered by Google Gemini 1.5 Flash.</p>
      </footer>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 animate-bounce">
          <div className="bg-slate-900/90 border border-purple-500/40 text-purple-200 px-4 py-2.5 rounded-xl shadow-2xl backdrop-blur-md text-xs font-semibold flex items-center gap-2">
            <svg className="w-4 h-4 text-purple-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {toastMessage}
          </div>
        </div>
      )}
    </div>
  )
}

export default App
