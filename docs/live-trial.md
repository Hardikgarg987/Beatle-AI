# Invite-only trial

Production starts in demo mode. Keep NEXT_PUBLIC_BEATLE_LIVE unset while provisioning. The public site can replay examples without contacting any provider.

## Limits

Each invitation allows one start, even on cancellation or upstream failure. The trial sends one question of up to 300 characters to Groq. It does not forward previous messages or allow provider switching. The direct answer and five roles share six attempts, one revision round and a three-minute deadline.

The PostgreSQL admission function serializes reservations. It allows five starts per rolling 24 hours, two per visitor digest and one start per 250 seconds globally. This leaves time for the previous run and its last provider window to expire. Busy requests receive a retry time and can return to the demo. There is no background queue. An ambiguous timeout can consume a code even when the response is lost.

The provider client reserves input bytes plus template overhead and output allowances before each call. It reconciles reported token totals, pauses at 7,400 estimated tokens over 61 seconds and caps each debate at 20,000 estimated tokens. Provider quotas and billing are external. Use a dedicated free-only Groq account with paid billing disabled. The app cannot verify the plan.

## Operator setup

1. Use a dedicated Supabase project. Review and apply [trial.sql](../backend/db/trial.sql) as its owner. The browser roles cannot execute the function. Store the project origin and a server-only service key in BEATLE_QUOTA_URL and BEATLE_QUOTA_KEY on the backend. Keep BEATLE_PERSIST=false. Do not enable conversation storage for the trial.
2. Set BEATLE_PROVIDERS=groq and supply GROQ_KEY_1. Use one worker. The hosted Space requires trial access automatically. For a standalone trial set BEATLE_TRIAL=true on the backend and NEXT_PUBLIC_BEATLE_TRIAL=true for frontend development. Without these options loopback development retains provider selection, history and two rounds.
3. Set a matching random BEATLE_PROXY_TOKEN of at least 32 characters on both servers. Configure BEATLE_BACKEND_URL and the private Space read credential only on the Next.js server. Use the trusted Vercel visitor header. Other hosting configurations share a single visitor allowance until configured.
4. Generate each code privately using Python secrets.token_urlsafe(32). Give only the raw code to its recipient through a private channel. Configure BEATLE_INVITE_HASHES on the backend with the comma-separated lowercase SHA-256 hex digests of the UTF-8 codes. Never commit codes or secrets. Removing a digest revokes the corresponding unused invite. Redeemed digests stay spent. Disable the legacy synthetic check while invitations are installed.
5. Verify a private preview with one synthetic invitation before opening access. Check actual provider tokens, response quality, cancellation, restart behavior and replay denial. The frontend needs NEXT_PUBLIC_BEATLE_LIVE=true at build time only for that preview. Never promote that preview automatically.
6. To pause immediately, clear the invite allowlist on the backend. Rebuild the frontend with live mode off. Remove credentials when retiring the trial.

## Data handling

The reservation table holds a redeemed invitation digest, a visitor digest and a timestamp. Visitor digests are cleared at the next admission check after 24 hours. Redeemed digests and timestamps persist to prevent replay. No question or answer is sent to this table. Groq processes the question and generated content under its own data policies.

## Tests

Run python -m unittest test_limits test_privacy test_trial from backend. The [CI database test](../.github/test-quota.sql) targets a disposable PostgreSQL database only. It checks permissions, reuse, cooldown and rolling windows.
