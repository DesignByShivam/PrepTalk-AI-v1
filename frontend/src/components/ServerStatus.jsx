import React, { useEffect, useState } from 'react'

const SHOW_AFTER_MS = 1500 // An awake server answers sooner, so the message would only flash

/** Explains the wait while the free backend wakes up */
const ServerStatus = () => {
    const [isWaiting, setIsWaiting] = useState(false)
    const [isVisible, setIsVisible] = useState(false)

    useEffect(() => {
        const update = (event) => setIsWaiting(event.detail)
        window.addEventListener('server-waiting', update)
        return () => window.removeEventListener('server-waiting', update)
    }, [])

    useEffect(() => {
        if (!isWaiting) return setIsVisible(false)
        const timer = setTimeout(() => setIsVisible(true), SHOW_AFTER_MS)
        return () => clearTimeout(timer)
    }, [isWaiting])

    if (!isVisible) return null

    return (
        <div role="status" className="fixed bottom-6 inset-x-4 z-50 mx-auto max-w-md flex items-center gap-4 rounded-2xl bg-[#111218] text-white px-6 py-4 shadow-2xl">
            <span className="size-5 shrink-0 rounded-full border-2 border-white/30 border-t-white animate-spin"></span>
            <p className="text-sm leading-relaxed">
                <span className="font-bold">Waking up the server.</span> This can take about a minute. Please keep this page open, and it will continue by itself.
            </p>
        </div>
    )
}

export default ServerStatus
