# POLARIS multi-user rollout

This feature uses the Analyzer account API from 2.59.3-r1. The Web artifact and both proxy modules, `ops/p900-proxy.mjs` and `ops/p900-session.mjs`, must be deployed together.

Set `P900_MULTI_USER_AUTH=1` on the p900 proxy after the Analyzer account API has passed the lab checks and a usable administrator account has been provisioned through Analyzer. Leaving the switch unset preserves the previous access mode. In multi-user mode the p900 gateway uses the account session and ignores shared operator credentials. The Analyzer upstream must remain private to the deployment.

For HTTPS terminated in front of p900, set `P900_TRUSTED_PROXY_IP` to the actual address of the immediate TLS proxy, for example `127.0.0.1` on a loopback Caddy deployment. That proxy sets `X-Forwarded-Proto` and appends the client peer address to `X-Forwarded-For`. p900 uses forwarded metadata only from that peer. HTTPS uses a Secure cookie. Direct HTTP uses HttpOnly and SameSite=Strict with no Secure flag, as specified for the lab. For client-address throttling, Analyzer independently trusts the p900 gateway only if `OIRAN_TRUSTED_PROXY_ADDR` is configured there.

Every protected request checks the session against Analyzer. The gateway passes the token as a server-side bearer, derives the CSRF proof, and keeps protected responses out of browser caches. Tests must cover viewer access, account changes, administrator-only APIs, revocation and both HTTP and HTTPS cookie behavior.

Account sessions and browser preferences scope are enabled by this lot. Server dashboard, KPI and saved-query ownership remains role-based until the separate `owner_user_id` change. Existing browser-local queries stay in their legacy storage namespace. Users in multi-user mode get an account-specific namespace.

If this release must be rolled back, restore the prior Web and proxy files and the previous access setting as one operation, then verify the effective access policy.
