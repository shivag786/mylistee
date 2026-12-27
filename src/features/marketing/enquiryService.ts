/** "Call me back" messages from the public site → Admin → Enquiries (POST /enquiries). */
import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { apiClient } from '@/services/apiClient'
import { ApiError } from '@/types/api'

export interface EnquiryInput {
  name: string
  phone: string
  city?: string
  businessName?: string
  businessType?: string
  topic?: string
  message?: string
  /** Honeypot: hidden from people, bots fill it. */
  website?: string
}

export const enquiryService = {
  send: (input: EnquiryInput & { source: string }): Promise<null> => apiClient.post<null>('enquiries', input, { auth: false }),
}

export const isPhone = (value: string) => value.replace(/\D/g, '').length >= 10

/** Sends one enquiry and says how it went. */
export function useEnquiry() {
  const { pathname } = useLocation()
  const [sending, setSending] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function send(input: EnquiryInput) {
    if (input.name.trim().length < 2 || !isPhone(input.phone)) {
      setError('Please enter your name and a 10-digit mobile number.')
      return
    }
    setError(null)
    setSending(true)
    try {
      await enquiryService.send({ ...input, source: pathname })
      setDone(true)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send. Please try again or WhatsApp us.')
    } finally {
      setSending(false)
    }
  }

  return { send, sending, done, error, setError }
}
