/**
 * End-to-end keychain tests using `@napi-rs/keyring`.
 *
 * These tests exercise the real macOS Keychain Services API to verify that
 * credential storage works as it would in production.
 *
 * On CI (GitHub Actions macOS runners), a temporary keychain is created and
 * configured before these tests run. See the CI workflow for setup details.
 *
 * These tests use a unique service name to avoid interfering with any real
 * itson credentials on developer machines.
 *
 * On non-macOS platforms, the entire test suite is skipped.
 */

import { AsyncEntry, findCredentialsAsync } from '@napi-rs/keyring'
import { afterAll, describe, expect, it } from 'vitest'

const TEST_SERVICE = `itson-cli-test-${Date.now()}`

// Skip on non-macOS platforms, which don't have the macOS Keychain
const describeOnMac = process.platform === 'darwin' ? describe : describe.skip

describeOnMac('Keychain Integration (macOS)', () => {
	// Clean up any leftover test credentials
	afterAll(async () => {
		const credentials = await findCredentialsAsync(TEST_SERVICE)
		for (const cred of credentials) {
			await new AsyncEntry(TEST_SERVICE, cred.account).deletePassword()
		}
	})

	describe('setPassword / getPassword', () => {
		it('should store and retrieve a password', async () => {
			await new AsyncEntry(TEST_SERVICE, 'test-account').setPassword('test-secret-value')

			const result = await new AsyncEntry(TEST_SERVICE, 'test-account').getPassword()
			expect(result).toBe('test-secret-value')
		})

		it('should return null for a non-existent account', async () => {
			const result = await new AsyncEntry(TEST_SERVICE, 'non-existent-account').getPassword()
			expect(result).toBeNull()
		})

		it('should overwrite existing password', async () => {
			await new AsyncEntry(TEST_SERVICE, 'overwrite-test').setPassword('original-value')
			await new AsyncEntry(TEST_SERVICE, 'overwrite-test').setPassword('updated-value')

			const result = await new AsyncEntry(TEST_SERVICE, 'overwrite-test').getPassword()
			expect(result).toBe('updated-value')
		})

		it('should handle special characters in passwords', async () => {
			const specialPassword = 'p@$$w0rd!#%^&*()_+-=[]{}|;:,.<>?/~`'
			await new AsyncEntry(TEST_SERVICE, 'special-chars').setPassword(specialPassword)

			const result = await new AsyncEntry(TEST_SERVICE, 'special-chars').getPassword()
			expect(result).toBe(specialPassword)
		})

		it('should handle unicode in passwords', async () => {
			const unicodePassword = '密码测试 パスワード 🔐🔑'
			await new AsyncEntry(TEST_SERVICE, 'unicode-test').setPassword(unicodePassword)

			const result = await new AsyncEntry(TEST_SERVICE, 'unicode-test').getPassword()
			expect(result).toBe(unicodePassword)
		})

		it('should handle long passwords', async () => {
			const longPassword = 'a'.repeat(10_000)
			await new AsyncEntry(TEST_SERVICE, 'long-password').setPassword(longPassword)

			const result = await new AsyncEntry(TEST_SERVICE, 'long-password').getPassword()
			expect(result).toBe(longPassword)
		})

		it('should handle very short password', async () => {
			await new AsyncEntry(TEST_SERVICE, 'short-password').setPassword('x')

			const result = await new AsyncEntry(TEST_SERVICE, 'short-password').getPassword()
			expect(result).toBe('x')
		})
	})

	describe('deletePassword', () => {
		it('should delete an existing password and return true', async () => {
			await new AsyncEntry(TEST_SERVICE, 'to-delete').setPassword('delete-me')

			const deleted = await new AsyncEntry(TEST_SERVICE, 'to-delete').deletePassword()
			expect(deleted).toBe(true)

			const result = await new AsyncEntry(TEST_SERVICE, 'to-delete').getPassword()
			expect(result).toBeNull()
		})

		it('should return false when deleting a non-existent password', async () => {
			const deleted = await new AsyncEntry(TEST_SERVICE, 'never-existed').deletePassword()
			expect(deleted).toBe(false)
		})
	})

	describe('findCredentials', () => {
		const findService = `${TEST_SERVICE}-find`

		afterAll(async () => {
			const credentials = await findCredentialsAsync(findService)
			for (const cred of credentials) {
				await new AsyncEntry(findService, cred.account).deletePassword()
			}
		})

		it('should return empty array when no credentials exist', async () => {
			const emptyService = `${TEST_SERVICE}-empty-${Date.now()}`
			const credentials = await findCredentialsAsync(emptyService)
			expect(credentials).toEqual([])
		})

		it('should find all credentials for a service', async () => {
			await new AsyncEntry(findService, 'account-1').setPassword('secret-1')
			await new AsyncEntry(findService, 'account-2').setPassword('secret-2')
			await new AsyncEntry(findService, 'account-3').setPassword('secret-3')

			const credentials = await findCredentialsAsync(findService)

			expect(credentials).toHaveLength(3)

			const accounts = credentials.map((c) => c.account).toSorted()
			expect(accounts).toEqual(['account-1', 'account-2', 'account-3'])

			// Verify passwords are included
			const cred1 = credentials.find((c) => c.account === 'account-1')
			expect(cred1?.password).toBe('secret-1')
		})

		it('should reflect deletions in findCredentials', async () => {
			await new AsyncEntry(findService, 'account-2').deletePassword()

			const credentials = await findCredentialsAsync(findService)
			expect(credentials).toHaveLength(2)

			const accounts = credentials.map((c) => c.account).toSorted()
			expect(accounts).toEqual(['account-1', 'account-3'])
		})
	})

	describe('Production-like credential workflow', () => {
		const workflowService = `${TEST_SERVICE}-workflow`

		afterAll(async () => {
			const credentials = await findCredentialsAsync(workflowService)
			for (const cred of credentials) {
				await new AsyncEntry(workflowService, cred.account).deletePassword()
			}
		})

		it('should simulate the GitHub PAT storage workflow', async () => {
			const account = 'github-pat'
			const pat = 'github_pat_test_1234567890abcdef'

			// Initially no PAT stored
			const initial = await new AsyncEntry(workflowService, account).getPassword()
			expect(initial).toBeNull()

			// Store PAT (simulates first-run prompt)
			await new AsyncEntry(workflowService, account).setPassword(pat)

			// Retrieve PAT (simulates subsequent runs)
			const stored = await new AsyncEntry(workflowService, account).getPassword()
			expect(stored).toBe(pat)
		})

		it('should simulate the S3 credentials workflow', async () => {
			const accessKeyAccount = 's3-access-key'
			const secretKeyAccount = 's3-secret-key'
			const accessKey = 'AKIAIOSFODNN7EXAMPLE'
			const secretKey = 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY'

			// Store both credentials
			await new AsyncEntry(workflowService, accessKeyAccount).setPassword(accessKey)
			await new AsyncEntry(workflowService, secretKeyAccount).setPassword(secretKey)

			// Retrieve both
			const storedAccess = await new AsyncEntry(workflowService, accessKeyAccount).getPassword()
			const storedSecret = await new AsyncEntry(workflowService, secretKeyAccount).getPassword()
			expect(storedAccess).toBe(accessKey)
			expect(storedSecret).toBe(secretKey)
		})

		it('should simulate the reset command (clear all credentials)', async () => {
			// Find all credentials
			const credentials = await findCredentialsAsync(workflowService)
			expect(credentials.length).toBeGreaterThan(0)

			// Delete each one (mirrors reset.ts clearCredentials logic)
			for (const credential of credentials) {
				await new AsyncEntry(workflowService, credential.account).deletePassword()
			}

			// Verify all cleared
			const remaining = await findCredentialsAsync(workflowService)
			expect(remaining).toHaveLength(0)
		})
	})

	describe('Concurrent access', () => {
		const concurrentService = `${TEST_SERVICE}-concurrent`

		afterAll(async () => {
			const credentials = await findCredentialsAsync(concurrentService)
			for (const cred of credentials) {
				await new AsyncEntry(concurrentService, cred.account).deletePassword()
			}
		})

		it('should handle concurrent writes to different accounts', async () => {
			const writes = Array.from({ length: 10 }, async (_, i) =>
				new AsyncEntry(concurrentService, `concurrent-${i}`).setPassword(`value-${i}`),
			)

			await Promise.all(writes)

			// Verify all were written
			const credentials = await findCredentialsAsync(concurrentService)
			expect(credentials).toHaveLength(10)
		})

		it('should handle concurrent reads', async () => {
			const reads = Array.from({ length: 10 }, async (_, i) =>
				new AsyncEntry(concurrentService, `concurrent-${i}`).getPassword(),
			)

			const results = await Promise.all(reads)

			for (let i = 0; i < 10; i++) {
				expect(results[i]).toBe(`value-${i}`)
			}
		})
	})
})
