import { AsyncEntry, findCredentialsAsync } from '@napi-rs/keyring'
import { log } from 'lognow'
import plur from 'plur'
import { KEYCHAIN_ACCOUNTS, KEYCHAIN_SERVICE } from '../../lib/constants.js'
import { unregisterAll } from '../service'

async function clearCredentials() {
	log.info('Clearing credentials...')
	let clearedCount = 0

	// Goes by known accounts because findCredentialsAsync silently omits any
	// credential whose secret it isn't allowed to read
	for (const account of Object.values(KEYCHAIN_ACCOUNTS)) {
		log.debug(`Deleting credential for ${account}`)
		if (await new AsyncEntry(KEYCHAIN_SERVICE, account).deletePassword()) {
			clearedCount++
		}
	}

	// Deletion only covers the default keychain, while this searches all of them
	const remaining = await findCredentialsAsync(KEYCHAIN_SERVICE)
	for (const { account } of remaining) {
		log.warn(
			`Credential for ${account} isn't in the default keychain. Delete it manually in Keychain Access.`,
		)
	}

	log.info(`Cleared ${clearedCount} ${plur('credential', clearedCount)}`)
}

/**
 * Clear any credentials stored in the system keychain, and remove any
 * registered services
 */
export async function reset() {
	log.info('Resetting itson')
	await unregisterAll()
	await clearCredentials()
}
