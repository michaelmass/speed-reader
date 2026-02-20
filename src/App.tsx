import { useState, useEffect, useCallback, useRef } from 'react'
import { Play, Pause, Square, SkipBack, SkipForward, Moon, Sun, Github, Sparkles, Twitter, Share } from 'lucide-react'
import { APP_URL } from '@/const'

function calculateORP(word: string): number {
  const length = word.length
  if (length <= 2) return 0
  if (length <= 5) return 1
  if (length <= 9) return 2
  if (length <= 13) return 3
  return 4
}

function splitWord(word: string): { before: string; orp: string; after: string } {
  const hasPeriod = word.endsWith('.')
  const wordWithoutPeriod = hasPeriod ? word.slice(0, -1) : word
  const orpIndex = calculateORP(wordWithoutPeriod)
  return {
    before: wordWithoutPeriod.slice(0, orpIndex),
    orp: wordWithoutPeriod[orpIndex] || '',
    after: wordWithoutPeriod.slice(orpIndex + 1) + (hasPeriod ? '.' : ''),
  }
}

function App() {
  const [screen, setScreen] = useState<'setup' | 'reading'>('setup')
  const [text, setText] = useState(() => {
    const params = new URLSearchParams(window.location.search)
    const textParam = params.get('text')
    return textParam ? decodeURIComponent(textParam) : ''
  })
  const [wpm, setWpm] = useState(300)
  const [words, setWords] = useState<string[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isInitialStart, setIsInitialStart] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('theme')
    if (saved) return saved as 'light' | 'dark'

    if (window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark'
    }

    return 'light'
  })
  const intervalRef = useRef<number | null>(null)

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
    localStorage.setItem('theme', theme)
  }, [theme])

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const shouldAutoStart = params.get('autoStart') === 'true' || params.get('start') === 'true'

    if (shouldAutoStart && text.trim()) {
      const parsedWords = parseText(text)
      if (parsedWords.length > 0) {
        setWords(parsedWords)
        setCurrentIndex(0)
        setScreen('reading')
        setIsPlaying(true)
        setIsInitialStart(true)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light')
  }

  const parseText = (inputText: string) => {
    return inputText
      .trim()
      .split(/\s+/)
      .flatMap(word => word.split('-'))
      .map(word =>  word.replace(/[“”,!?;:'"()[\]<>{}=#]/g, '').toLowerCase())
      .map(word => word.replace(/[/]/g, ' '))
      .filter(word => /[a-z0-9.]/.test(word))
  }

  const startReading = () => {
    const parsedWords = parseText(text)
    if (parsedWords.length === 0) return

    setWords(parsedWords)
    setCurrentIndex(0)
    setScreen('reading')
    setIsPlaying(true)
    setIsInitialStart(true)
  }

  const togglePlayPause = useCallback(() => {
    setIsPlaying(prev => {
      if (!prev && currentIndex >= words.length - 1) {
        setCurrentIndex(0)
      }

      if (prev) {
        setIsInitialStart(false)
      }

      return !prev
    })
  }, [currentIndex, words.length])

  const stopReading = useCallback(() => {
    setIsPlaying(false)
    setCurrentIndex(0)
    setIsInitialStart(false)
    setScreen('setup')
    if (intervalRef.current) {
      clearTimeout(intervalRef.current)
      intervalRef.current = null
    }
  }, [])

  const skip = useCallback((direction: 'forward' | 'backward') => {
    setCurrentIndex(prev => {
      const newIndex = direction === 'forward' ? prev + 10 : prev - 10
      return Math.max(0, Math.min(newIndex, words.length - 1))
    })
  }, [words.length])

  const adjustSpeed = useCallback((amount: number) => {
    setWpm(prev => Math.max(100, Math.min(1000, prev + amount)))
  }, [])

  const getWordDelay = useCallback((word: string, baseWpm: number) => {
    const baseTime = 60000 / baseWpm
    const hasPeriod = word.endsWith('.')
    const wordLength = hasPeriod ? word.length - 1 : word.length

    let multiplier = 1.0
    if (wordLength <= 3) {
      multiplier = 0.8
    } else if (wordLength >= 14) {
      multiplier = 1.6
    } else if (wordLength >= 9) {
      multiplier = 1.2
    }

    const delay = baseTime * multiplier
    return hasPeriod ? delay + (baseTime * 2) : delay
  }, [])

  useEffect(() => {
    if (!isPlaying || screen !== 'reading') {
      if (intervalRef.current) {
        clearTimeout(intervalRef.current)
        intervalRef.current = null
      }
      return
    }

    const scheduleNextWord = () => {
      const currentWord = words[currentIndex]
      if (!currentWord) return

      let delay = getWordDelay(currentWord, wpm)

      if (currentIndex === 0 && isInitialStart) {
        delay += 500
      }

      intervalRef.current = window.setTimeout(() => {
        setCurrentIndex(prev => {
          if (prev >= words.length - 1) {
            setIsPlaying(false)
            setIsInitialStart(false)
            return prev
          }
          return prev + 1
        })

        if (currentIndex === 0) {
          setIsInitialStart(false)
        }
      }, delay)
    }

    scheduleNextWord()

    return () => {
      if (intervalRef.current) {
        clearTimeout(intervalRef.current)
        intervalRef.current = null
      }
    }
  }, [isPlaying, wpm, words, currentIndex, screen, getWordDelay, isInitialStart])

  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if (screen === 'reading') {
        if (e.code === 'Space') {
          e.preventDefault()
          togglePlayPause()
        } else if (e.code === 'Escape') {
          stopReading()
        } else if (e.code === 'ArrowLeft') {
          e.preventDefault()
          skip('backward')
        } else if (e.code === 'ArrowRight') {
          e.preventDefault()
          skip('forward')
        } else if (e.code === 'ArrowUp') {
          e.preventDefault()
          adjustSpeed(50)
        } else if (e.code === 'ArrowDown') {
          e.preventDefault()
          adjustSpeed(-50)
        }
      }
    }

    window.addEventListener('keydown', handleKeyPress)
    return () => window.removeEventListener('keydown', handleKeyPress)
  }, [screen, togglePlayPause, skip, adjustSpeed, stopReading])

  const currentWord = words[currentIndex] || ''
  const { before, orp, after } = splitWord(currentWord)
  const progress = words.length > 0 ? ((currentIndex + 1) / words.length) * 100 : 0

  return (
    <div className="min-h-screen bg-background flex items-center justify-between p-3 sm:p-4 md:p-6 relative flex-col">
      <div className='fixed top-2 sm:top-4 right-2 sm:right-4 p-1 sm:p-2 flex gap-0.5 sm:gap-1'>
        <a
          href={`https://x.com/intent/tweet?text=${encodeURIComponent('Check out Speed Reader - Read faster without moving your eyes!\n')}&url=${encodeURIComponent(APP_URL)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="p-1.5 sm:p-2 rounded-lg hover:bg-secondary transition-colors"
          title="Share on X"
        >
          <Share className="w-4 h-4 sm:w-5 sm:h-5" />
        </a>
        <a
          href="https://github.com/michaelmass/speed-reader"
          target="_blank"
          rel="noopener noreferrer"
          className="p-1.5 sm:p-2 rounded-lg hover:bg-secondary transition-colors"
          title="View on GitHub"
        >
          <Github className="w-4 h-4 sm:w-5 sm:h-5" />
        </a>
        <button
          onClick={toggleTheme}
          className="p-1.5 sm:p-2 rounded-lg hover:bg-secondary transition-colors cursor-pointer"
          title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
        >
          {theme === 'light' ? (
            <Moon className="w-4 h-4 sm:w-5 sm:h-5" />
          ) : (
            <Sun className="w-4 h-4 sm:w-5 sm:h-5" />
          )}
        </button>
      </div>

      {screen === 'setup' ? (
        <div className="w-full max-w-2xl space-y-6 animate-in fade-in duration-300 mb-16 sm:mb-12">
          <div className="text-center space-y-2">
            <div className="flex items-center justify-center">
              <img src="/logo.svg" alt="Speed Reader Logo" className="w-16 h-16 sm:w-20 sm:h-20 md:w-24 md:h-24 animate-in fade-in slide-in-from-top-4 duration-500" />
            </div>
            <div className="flex items-center justify-center mb-2">
              <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold tracking-tight bg-linear-to-br from-foreground via-primary/90 to-blue-500/70 bg-clip-text text-transparent animate-in fade-in slide-in-from-top-4 duration-700">
                Speed Reader
              </h1>
            </div>
            <p className="text-muted-foreground text-base sm:text-lg animate-in fade-in slide-in-from-bottom-2 duration-700 delay-150">
              Read faster without moving your eyes
            </p>
          </div>

          <div className="space-y-4">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste your text here..."
              autoFocus
              className="w-full h-48 sm:h-56 md:h-64 p-4 sm:p-6 rounded-xl border-2 border-border/50 bg-card/50 backdrop-blur-sm resize-none focus:outline-none focus:border-primary/30 focus:ring-4 focus:ring-primary/10 focus:bg-card transition-all duration-200 placeholder:text-muted-foreground/40"
            />

            <div className="space-y-4 sm:space-y-6 p-4 sm:p-6 md:p-8 rounded-xl border-2 border-border/50 bg-card/50 backdrop-blur-sm">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-xs sm:text-sm font-medium text-muted-foreground">
                    Words Per Minute
                  </label>
                  <span className="text-2xl sm:text-3xl font-bold">{wpm}</span>
                </div>

                <input
                  type="range"
                  min="100"
                  max="1000"
                  step="10"
                  value={wpm}
                  onChange={(e) => setWpm(Number(e.target.value))}
                  className="w-full h-2.5 bg-secondary rounded-full appearance-none cursor-pointer accent-primary [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-foreground [&::-webkit-slider-thumb]:shadow-md [&::-webkit-slider-thumb]:transition-transform [&::-webkit-slider-thumb]:hover:scale-110"
                />

                <div className="flex gap-1.5 sm:gap-2 justify-center flex-wrap">
                  {[200, 300, 400, 500, 600, 800].map((speed) => (
                    <button
                      key={speed}
                      onClick={() => setWpm(speed)}
                      className={`px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium transition-all duration-200 ${
                        wpm === speed
                          ? 'bg-foreground text-background'
                          : 'bg-secondary hover:bg-secondary/80'
                      }`}
                    >
                      {speed}
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={startReading}
                disabled={!text.trim()}
                className="w-full py-3 sm:py-4 px-4 sm:px-6 bg-foreground text-background rounded-xl font-semibold hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition-opacity"
              >
                Start Reading
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div />
          <div className="w-full max-w-4xl space-y-4 sm:space-y-6 md:space-y-8 animate-in fade-in duration-300 mb-16 sm:mb-12">
            <button
              onClick={stopReading}
              className="fixed top-2 sm:top-4 left-2 sm:left-4 text-xs sm:text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              ← Back
            </button>

            <div className="flex items-center justify-center min-h-75 relative py-8 sm:py-12 md:py-16">
              <div className="absolute left-0 right-0 top-4 sm:top-8 h-0.5 sm:h-1 bg-border/40"></div>
              <div className="absolute left-0 right-0 bottom-4 sm:bottom-8 h-0.5 sm:h-1 bg-border/40"></div>

              <div className="absolute left-1/2 top-4 sm:top-8 w-0.5 sm:w-1 h-8 sm:h-12 bg-border/40 -translate-x-1/2"></div>
              <div className="absolute left-1/2 bottom-4 sm:bottom-8 w-0.5 sm:w-1 h-8 sm:h-12 bg-border/40 -translate-x-1/2"></div>

              <div className={`absolute bottom-6 sm:bottom-10 right-2 sm:right-4 text-xs text-muted-foreground/50 transition-opacity duration-300 ${isPlaying ? 'opacity-100' : 'opacity-0'}`}>
                <span>{wpm} wpm</span>
              </div>

              <div className="flex items-center text-3xl sm:text-4xl md:text-5xl lg:text-6xl xl:text-7xl font-serif font-medium tracking-wide select-none w-full max-w-4xl px-2 sm:px-4 md:px-8">
                <span className="text-right flex-1 text-foreground">{before}</span>
                <span className="text-red-600">{orp}</span>
                <span className="text-left flex-1 text-foreground">{after}</span>
              </div>
            </div>

            <div className={`transition-opacity duration-300 ${isPlaying ? 'opacity-0' : 'opacity-100'}`}>
              <div className="space-y-2">
                <div className="h-2 bg-secondary rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-100"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs sm:text-sm text-muted-foreground">
                  <span>
                    {currentIndex + 1} / {words.length} words
                  </span>
                  <span>{wpm} WPM</span>
                </div>
              </div>
            </div>

            <div className={`flex flex-wrap items-center justify-center gap-2 sm:gap-3 md:gap-4 transition-opacity duration-300 ${isPlaying ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
              <button
                onClick={() => skip('backward')}
                className="p-2 sm:p-3 rounded-full hover:bg-secondary transition-colors"
                title="Rewind 10 words (←)"
              >
                <SkipBack className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>

              <button
                onClick={togglePlayPause}
                className="p-3 sm:p-4 rounded-full bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
                title="Play/Pause (Space)"
              >
                {isPlaying ? (
                  <Pause className="w-6 h-6 sm:w-8 sm:h-8" fill="currentColor" />
                ) : (
                  <Play className="w-6 h-6 sm:w-8 sm:h-8" fill="currentColor" />
                )}
              </button>

              <button
                onClick={() => skip('forward')}
                className="p-2 sm:p-3 rounded-full hover:bg-secondary transition-colors"
                title="Forward 10 words (→)"
              >
                <SkipForward className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>

              <button
                onClick={stopReading}
                className="p-2 sm:p-3 rounded-full hover:bg-secondary transition-colors"
                title="Stop (Esc)"
              >
                <Square className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>

              <div className="flex items-center gap-1 sm:gap-2 ml-0 sm:ml-4 px-3 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-secondary">
                <button
                  onClick={() => adjustSpeed(-50)}
                  className="px-2 sm:px-3 py-1 hover:bg-background rounded transition-colors font-medium text-sm sm:text-base"
                  title="Decrease speed (↓)"
                >
                  −
                </button>
                <span className="w-12 sm:w-16 text-center font-medium text-sm sm:text-base">{wpm}</span>
                <button
                  onClick={() => adjustSpeed(50)}
                  className="px-2 sm:px-3 py-1 hover:bg-background rounded transition-colors font-medium text-sm sm:text-base"
                  title="Increase speed (↑)"
                >
                  +
                </button>
              </div>
            </div>

            <div className={`text-center text-xs sm:text-sm text-muted-foreground transition-opacity duration-300 ${isPlaying ? 'opacity-0' : 'opacity-100'}`}>
              <p className="hidden sm:block">Space: Play/Pause • ← →: Skip • ↑ ↓: Speed • Esc: Stop</p>
              <p className="sm:hidden">Space: Play/Pause</p>
            </div>
          </div>
        </>
      )}

      <div className="text-center text-xs sm:text-sm text-muted-foreground/60 px-4">
        <span className="inline-flex items-center gap-1">
          Made with <Sparkles className="w-3 h-3 sm:w-4 sm:h-4 text-purple-400" /> by{' '}
          <a
            href="https://michaelmasson.com"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-muted-foreground transition-colors underline decoration-dotted"
          >
            Michael Masson
          </a>
        </span>
      </div>
    </div>
  )
}

export default App
