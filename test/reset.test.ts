import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reset } from '../src/lib/commands/reset'

type Credential = { account: string; password: string }

/** Stands in for the system keychain. */
const keychain = vi.hoisted(() => ({
	deletePassword: vi.fn<(service: string, account: string) => Promise<boolean>>(),
	findCredentials: vi.fn<(service: string) => Promise<Credential[]>>(),
}))

const log = vi.hoisted(() => ({ debug: vi.fn(), info: vi.fn(), warn: vi.fn() }))

vi.mock('lognow', () => ({ log }))

vi.mock('@napi-rs/keyring', () => ({
	// eslint-disable-next-line ts/naming-convention
	AsyncEntry: class {
		private readonly account: string
		private readonly service: string

		constructor(service: string, account: string) {
			this.service = service
			this.account = account
		}

		async deletePassword(): Promise<boolean> {
			return keychain.deletePassword(this.service, this.account)
		}
	},
	findCredentialsAsync: keychain.findCredentials,
}))

vi.mock('../src/lib/service', () => ({ unregisterAll: vi.fn() }))

describe('reset', () => {
	beforeEach(() => {
		log.info.mockClear()
		log.warn.mockClear()
		keychain.deletePassword.mockReset().mockResolvedValue(true)
		keychain.findCredentials.mockReset().mockResolvedValue([])
	})

	// The library leaves unreadable credentials out of its search results, so an
	// empty result must not stop them from being deleted
	it('should delete every known credential even when the search finds none', async () => {
		await reset()

		expect(keychain.deletePassword.mock.calls).toEqual([
			['itson-cli', 'github-pat'],
			['itson-cli', 's3-access-key'],
			['itson-cli', 's3-secret-key'],
		])
		expect(log.info).toHaveBeenCalledWith('Cleared 3 credentials')
		expect(log.warn).not.toHaveBeenCalled()
	})

	it('should only count credentials that existed', async () => {
		keychain.deletePassword.mockResolvedValue(false).mockResolvedValueOnce(true)

		await reset()

		expect(log.info).toHaveBeenCalledWith('Cleared 1 credential')
	})

	it('should warn about credentials left in other keychains', async () => {
		keychain.findCredentials.mockResolvedValue([{ account: 's3-access-key', password: 'secret' }])

		await reset()

		// Searching first would report credentials that are about to be cleared
		expect(keychain.findCredentials).toHaveBeenCalledAfter(keychain.deletePassword)
		expect(keychain.findCredentials).toHaveBeenCalledWith('itson-cli')
		expect(log.warn).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('s3-access-key'))
	})

	it('should fail when the keychain refuses a deletion', async () => {
		const error = new Error('User interaction is not allowed.')
		keychain.deletePassword.mockRejectedValue(error)

		await expect(reset()).rejects.toThrow(error)
	})
})
