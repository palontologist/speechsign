export const SIGN_SPEAK_API_BASE = 'https://api.sign-speak.com/v1';

/**
 * Sign-Speak key from the environment.
 *
 * `SIGN_SPEAK_API_KEY` is the documented name; `IRIS` is accepted as a short
 * alias because that is how the key is saved in some local .env files.
 */
export function signSpeakApiKey(): string | undefined {
  return process.env.SIGN_SPEAK_API_KEY || process.env.IRIS || undefined;
}
