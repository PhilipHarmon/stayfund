import '@testing-library/jest-dom/vitest'
import { transferableAbortController } from 'node:util'

// React Router passes this signal to Node's Request, which rejects jsdom signals.
const native = transferableAbortController()
globalThis.AbortController = native.constructor
globalThis.AbortSignal = native.signal.constructor
