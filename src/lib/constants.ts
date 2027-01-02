export const KEYCHAIN_SERVICE = 'itson-cli'

/** Every account itson stores a credential for, all of which `reset` clears. */
export const KEYCHAIN_ACCOUNTS = {
	githubPat: 'github-pat',
	s3AccessKey: 's3-access-key',
	s3SecretKey: 's3-secret-key',
}

/**
 * Name of the internal task that runs itson itself at startup. Reserved, since
 * a user task with the same name would share its launchd label.
 */
export const ITSON_TASK_NAME = 'Itson'
