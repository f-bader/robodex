/**
 * Re-export types from @simplewebauthn/server that aren't in the package's
 * exports map. With moduleResolution: "node16", we can't access the internal
 * script/types path directly, so we extract the types from the function
 * signatures instead.
 */
import {
  verifyRegistrationResponse,
  verifyAuthenticationResponse,
} from '@simplewebauthn/server';

type VerifyRegistrationOpts = Parameters<typeof verifyRegistrationResponse>[0];
type VerifyAuthenticationOpts = Parameters<typeof verifyAuthenticationResponse>[0];

export type RegistrationResponseJSON = VerifyRegistrationOpts['response'];
export type AuthenticationResponseJSON = VerifyAuthenticationOpts['response'];
