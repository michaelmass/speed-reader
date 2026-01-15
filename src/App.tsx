import { useState, useEffect, useCallback, useRef } from 'react'
import { Play, Pause, Square, SkipBack, SkipForward, Moon, Sun } from 'lucide-react'
import './App.css'

// Calculate Optimal Recognition Point (ORP) for a word
function calculateORP(word: string): number {
  const length = word.length
  if (length <= 2) return 0
  if (length <= 5) return 1
  if (length <= 9) return 2
  if (length <= 13) return 3
  return 4
}

// Split word into three parts: before ORP, ORP character, after ORP
function splitWord(word: string): { before: string; orp: string; after: string } {
  const orpIndex = calculateORP(word)
  return {
    before: word.slice(0, orpIndex),
    orp: word[orpIndex] || '',
    after: word.slice(orpIndex + 1),
  }
}

function App() {
  const [screen, setScreen] = useState<'setup' | 'reading'>('setup')
  const [text, setText] = useState('')
  const [wpm, setWpm] = useState(300)
  const [words, setWords] = useState<string[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isInitialStart, setIsInitialStart] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('theme')
    return (saved as 'light' | 'dark') || 'light'
  })
  const intervalRef = useRef<number | null>(null)

  // Apply theme to document
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
    localStorage.setItem('theme', theme)
  }, [theme])

  // Toggle theme
  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light')
  }

  // Parse text into words, remove punctuation, and convert to lowercase
  const parseText = (inputText: string) => {
    return inputText
      .trim()
      .split(/\s+/)
      .flatMap(word => word.split('-')) // Split hyphenated words
      .map(word => word.replace(/[.,!?;:'"]/g, '').toLowerCase()) // Remove punctuation and lowercase
      .filter(word => /[a-z0-9]/.test(word)) // Keep words that contain at least one letter or number
  }

  // Start reading
  const startReading = () => {
    const parsedWords = parseText(text)
    if (parsedWords.length === 0) return

    setWords(parsedWords)
    setCurrentIndex(0)
    setScreen('reading')
    setIsPlaying(true)
    setIsInitialStart(true) // Mark this as initial start for delay
  }

  // Toggle play/pause
  const togglePlayPause = useCallback(() => {
    setIsPlaying(prev => {
      // If we're about to play and we're at the end, restart from beginning
      if (!prev && currentIndex >= words.length - 1) {
        setCurrentIndex(0)
      }
      // If pausing, clear initial start flag
      if (prev) {
        setIsInitialStart(false)
      }
      return !prev
    })
  }, [currentIndex, words.length])

  // Stop and return to setup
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

  // Skip forward/backward
  const skip = useCallback((direction: 'forward' | 'backward') => {
    setCurrentIndex(prev => {
      const newIndex = direction === 'forward' ? prev + 10 : prev - 10
      return Math.max(0, Math.min(newIndex, words.length - 1))
    })
  }, [words.length])

  // Adjust speed
  const adjustSpeed = useCallback((amount: number) => {
    setWpm(prev => Math.max(100, Math.min(1000, prev + amount)))
  }, [])

  // Calculate display time for a word based on its length
  const getWordDelay = useCallback((word: string, baseWpm: number) => {
    const baseTime = 60000 / baseWpm // Base milliseconds per word
    const wordLength = word.length

    // Adjust time based on word length
    // Short words (1-3 chars): 0.8x speed
    // Medium words (4-8 chars): 1.0x speed
    // Long words (9-13 chars): 1.2x speed
    // Very long words (14+ chars): 1.4x speed
    let multiplier = 1.0
    if (wordLength <= 3) {
      multiplier = 0.8
    } else if (wordLength >= 14) {
      multiplier = 1.6
    } else if (wordLength >= 9) {
      multiplier = 1.2
    }

    return baseTime * multiplier
  }, [])

  // Playback engine with dynamic timing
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

      // Add extra delay only on initial "Start Reading" button press
      if (currentIndex === 0 && isInitialStart) {
        delay += 500 // Add 0.5 seconds for the first word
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
        // Clear the initial start flag after first word advances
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

  // Keyboard shortcuts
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
    <div className="min-h-screen bg-background flex items-center justify-center p-4 relative">
      {/* Theme Toggle */}
      <button
        onClick={toggleTheme}
        className="fixed top-4 right-4 p-2 rounded-lg hover:bg-secondary transition-colors"
        title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
      >
        {theme === 'light' ? (
          <Moon className="w-5 h-5" />
        ) : (
          <Sun className="w-5 h-5" />
        )}
      </button>

      {screen === 'setup' ? (
        <div className="w-full max-w-2xl space-y-6 animate-in fade-in duration-300">
          <div className="text-center space-y-2">
            <h1 className="text-5xl font-bold tracking-tight">Speed Reader</h1>
            <p className="text-muted-foreground text-lg">
              Read faster without moving your eyes
            </p>
          </div>

          <div className="space-y-4">
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Paste your text here..."
              className="w-full h-64 p-4 rounded-lg border bg-background resize-none focus:outline-none focus:ring-2 focus:ring-ring"
            />

            <div className="space-y-4 p-6 rounded-lg border bg-card">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-medium">
                    Words Per Minute
                  </label>
                  <span className="text-2xl font-bold">{wpm}</span>
                </div>

                <input
                  type="range"
                  min="100"
                  max="1000"
                  step="10"
                  value={wpm}
                  onChange={(e) => setWpm(Number(e.target.value))}
                  className="w-full h-2 bg-secondary rounded-lg appearance-none cursor-pointer accent-primary"
                />

                <div className="flex gap-2 justify-center">
                  {[200, 300, 400, 500, 600, 800].map((speed) => (
                    <button
                      key={speed}
                      onClick={() => setWpm(speed)}
                      className={`px-3 py-1 rounded text-sm font-medium transition-colors ${
                        wpm === speed
                          ? 'bg-primary text-primary-foreground'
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
                className="w-full py-3 px-6 bg-primary text-primary-foreground rounded-lg font-medium hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
              >
                Start Reading
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="w-full max-w-4xl space-y-8 animate-in fade-in duration-300">
          {/* Back button */}
          <button
            onClick={stopReading}
            className="fixed top-4 left-4 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            ← Back
          </button>

          {/* Word Display */}
          <div className="flex items-center justify-center min-h-75 relative py-16">
            {/* Horizontal guide lines - top */}
            <div className="absolute left-0 right-0 top-8 h-1 bg-border/40"></div>
            {/* Horizontal guide lines - bottom */}
            <div className="absolute left-0 right-0 bottom-8 h-1 bg-border/40"></div>

            {/* Vertical guide line aligned with ORP - top segment */}
            <div className="absolute left-1/2 top-8 w-1 h-12 bg-border/40 -translate-x-1/2"></div>
            {/* Vertical guide line aligned with ORP - bottom segment */}
            <div className="absolute left-1/2 bottom-8 w-1 h-12 bg-border/40 -translate-x-1/2"></div>

            {/* WPM indicator during playback */}
            <div className={`absolute bottom-10 right-4 text-xs text-muted-foreground/50 transition-opacity duration-300 ${isPlaying ? 'opacity-100' : 'opacity-0'}`}>
              <span>{wpm} wpm</span>
            </div>

            <div className="flex items-center text-7xl font-serif font-medium tracking-wide select-none w-full max-w-4xl px-8">
              <span className="text-right flex-1 text-foreground">{before}</span>
              <span className="text-red-600">{orp}</span>
              <span className="text-left flex-1 text-foreground">{after}</span>
            </div>
          </div>

          {/* Progress Bar */}
          <div className={`transition-opacity duration-300 ${isPlaying ? 'opacity-0' : 'opacity-100'}`}>
            <div className="space-y-2">
              <div className="h-2 bg-secondary rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-100"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>
                  {currentIndex + 1} / {words.length} words
                </span>
                <span>{wpm} WPM</span>
              </div>
            </div>
          </div>

          {/* Controls */}
          <div className={`flex items-center justify-center gap-4 transition-opacity duration-300 ${isPlaying ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
            <button
              onClick={() => skip('backward')}
              className="p-3 rounded-full hover:bg-secondary transition-colors"
              title="Rewind 10 words (←)"
            >
              <SkipBack className="w-6 h-6" />
            </button>

            <button
              onClick={togglePlayPause}
              className="p-4 rounded-full bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
              title="Play/Pause (Space)"
            >
              {isPlaying ? (
                <Pause className="w-8 h-8" fill="currentColor" />
              ) : (
                <Play className="w-8 h-8" fill="currentColor" />
              )}
            </button>

            <button
              onClick={() => skip('forward')}
              className="p-3 rounded-full hover:bg-secondary transition-colors"
              title="Forward 10 words (→)"
            >
              <SkipForward className="w-6 h-6" />
            </button>

            <button
              onClick={stopReading}
              className="p-3 rounded-full hover:bg-secondary transition-colors"
              title="Stop (Esc)"
            >
              <Square className="w-6 h-6" />
            </button>

            <div className="flex items-center gap-2 ml-4 px-4 py-2 rounded-lg bg-secondary">
              <button
                onClick={() => adjustSpeed(-50)}
                className="px-3 py-1 hover:bg-background rounded transition-colors font-medium"
                title="Decrease speed (↓)"
              >
                −
              </button>
              <span className="w-16 text-center font-medium">{wpm}</span>
              <button
                onClick={() => adjustSpeed(50)}
                className="px-3 py-1 hover:bg-background rounded transition-colors font-medium"
                title="Increase speed (↑)"
              >
                +
              </button>
            </div>
          </div>

          {/* Keyboard shortcuts hint */}
          <div className={`text-center text-sm text-muted-foreground transition-opacity duration-300 ${isPlaying ? 'opacity-0' : 'opacity-100'}`}>
            <p>Space: Play/Pause • ← →: Skip • ↑ ↓: Speed • Esc: Stop</p>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
