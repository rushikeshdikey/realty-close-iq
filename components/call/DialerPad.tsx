'use client'

import { useState } from 'react'
import { Phone, Delete, Plus } from 'lucide-react'

interface DialerPadProps {
  onCall: (phoneNumber: string) => Promise<void>
  onCancel?: () => void
}

export function DialerPad({ onCall, onCancel }: DialerPadProps) {
  const [phoneNumber, setPhoneNumber] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  const handleDigit = (digit: string) => {
    if (phoneNumber.length < 15) {
      setPhoneNumber(phoneNumber + digit)
    }
  }

  const handleBackspace = () => {
    setPhoneNumber(phoneNumber.slice(0, -1))
  }

  const handleClear = () => {
    setPhoneNumber('')
  }

  const handleCall = async () => {
    if (!phoneNumber.trim()) {
      setError('Please enter a phone number')
      return
    }

    try {
      setIsLoading(true)
      setError('')
      await onCall(phoneNumber)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Error initiating call'
      setError(message)
      setIsLoading(false)
    }
  }

  const digits = [
    [{ label: '1', value: '1' }, { label: '2', value: '2', letters: 'ABC' }, { label: '3', value: '3', letters: 'DEF' }],
    [{ label: '4', value: '4', letters: 'GHI' }, { label: '5', value: '5', letters: 'JKL' }, { label: '6', value: '6', letters: 'MNO' }],
    [{ label: '7', value: '7', letters: 'PQRS' }, { label: '8', value: '8', letters: 'TUV' }, { label: '9', value: '9', letters: 'WXYZ' }],
    [{ label: '*', value: '*' }, { label: '0', value: '0' }, { label: '#', value: '#' }],
  ]

  return (
    <div className="w-full max-w-sm mx-auto bg-white rounded-lg border border-gray-200 p-6 shadow-sm">
      {/* Display */}
      <div className="mb-6">
        <input
          type="tel"
          value={phoneNumber}
          readOnly
          placeholder="Enter phone number"
          className="w-full text-2xl font-mono font-bold text-center text-gray-900 px-4 py-3 bg-gray-50 border border-gray-200 rounded-lg"
        />
        {error && <p className="text-sm text-red-600 mt-2">{error}</p>}
      </div>

      {/* Keypad */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        {digits.map((row, i) => (
          <div key={i} className="contents">
            {row.map((digit) => (
              <button
                key={digit.value}
                onClick={() => handleDigit(digit.value)}
                disabled={isLoading}
                className="flex flex-col items-center justify-center py-4 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors disabled:opacity-50"
              >
                <span className="text-xl font-semibold text-gray-900">{digit.label}</span>
                {digit.letters && <span className="text-xs text-gray-500 mt-1">{digit.letters}</span>}
              </button>
            ))}
          </div>
        ))}
      </div>

      {/* Control Buttons */}
      <div className="flex gap-2 mb-6">
        <button
          onClick={handleBackspace}
          disabled={isLoading || phoneNumber.length === 0}
          title="Delete"
          className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-700 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Delete className="w-5 h-5" />
        </button>
        <button
          onClick={handleClear}
          disabled={isLoading || phoneNumber.length === 0}
          className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-700 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm"
        >
          Clear
        </button>
      </div>

      {/* Call Button */}
      <div className="flex gap-2">
        <button
          onClick={handleCall}
          disabled={isLoading || !phoneNumber.trim()}
          className="flex-1 flex items-center justify-center gap-2 py-3 px-4 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Phone className="w-5 h-5" />
          {isLoading ? 'Calling...' : 'Call'}
        </button>
        {onCancel && (
          <button
            onClick={onCancel}
            disabled={isLoading}
            className="flex-1 py-3 px-4 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded-lg transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  )
}
