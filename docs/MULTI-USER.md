# POLARIS authentication rollout

Deploy the Web artifact and both proxy modules, `ops/p900-proxy.mjs` and `ops/p900-session.mjs`, together. Activate `P900_MULTI_USER_AUTH=1` after the Analyzer account API has passed the lab checks and a usable administrator account has been provisioned through Analyzer. Leaving it unset preserves the previous access mode. The Analyzer upstream must remain private to the deployment.

For HTTPS terminated in front of p900, set `P900_HTTPS_ORIGIN` to the canonical public HTTPS origin and `P900_TRUSTED_PROXY_IP` to the immediate TLS proxy address. That proxy sets `X-Forwarded-Proto` and appends the client peer address to `X-Forwarded-For`. p900 trusts these headers only from that peer. The gateway redirects HTTP navigation to HTTPS and rejects HTTP authentication submissions. Leave `P900_ALLOW_INSECURE_AUTH` unset in production. Setting it to `1` is intended only for isolated development with test credentials. For client-address throttling, Analyzer independently trusts the p900 gateway only when `OIRAN_TRUSTED_PROXY_ADDR` is configured there.

The analyzer-backed cookie is HttpOnly, SameSite=Strict, and Secure over HTTPS. Sign-in rotates the session. The gateway keeps a server-side inactivity clock, validates each protected request with Analyzer, derives the CSRF proof, and sends protected responses with `Cache-Control: no-store`. Sign-out revokes the Analyzer session and closes any streams known to the gateway. A proxy restart requires a new sign-in.

The session policy is controlled by proxy environment variables in seconds.

| Variable | Default | Scope |
| --- | ---: | --- |
| `P900_SESSION_IDLE_SECONDS` | 1800 | Maximum time without interactive user activity. Background polling does not extend it. |
| `P900_SESSION_MAX_SECONDS` | 43200 | Standard absolute maximum. The browser receives a session cookie. |
| `P900_REMEMBER_MAX_SECONDS` | 604800 | Remembered absolute maximum. The browser receives a persistent cookie. |

The effective absolute duration is the earlier of the gateway policy and the expiry issued by Analyzer. Analyzer 2.59.3 caps sessions at 12 hours. A seven-day remembered session requires a corresponding Analyzer contract.

The enterprise sign-in control is disabled. The gateway acknowledges `/api/v1/auth/sso` as unavailable. Future OIDC or SAML exchanges belong to the server and can issue the same Analyzer-backed session after identity and role verification. No password recovery route is configured.

Server dashboard, KPI and saved-query ownership remains role-based until the separate `owner_user_id` change. Existing browser-local queries stay in their legacy storage namespace. Users in multi-user mode get an account-specific namespace.

If this release must be rolled back, restore the prior Web and proxy files and the previous access setting as one operation, then verify the effective access policy.
