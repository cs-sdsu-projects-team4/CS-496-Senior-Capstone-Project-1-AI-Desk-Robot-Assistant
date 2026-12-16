# Commit and demo preparation

This directory is the Git working copy. The project owner reviews, commits and pushes changes. Credit the people who actually contributed to each commit; GitHub co-author trailers are not an invitation or a substitute for repository access.

Before sharing the demo, test wake-name recognition, interruption, voice playback and mobile layout on the actual devices and in the intended room. Name recognition and general web search are experimental, and the current local speech recognizer is English-only. Review the Georgian text with a fluent speaker. The local model can make mistakes, and the search service can be unavailable.

Keep API keys, conversation archives, local databases, models, virtual environments, recordings and personal files out of Git. Review the staged changes before committing. The local archive is intentionally separate from the code; clearing browser context does not delete the archive.

## Hosting plan for later

The existing server is a local prototype, not an account-based public service. Do not expose it to the internet as-is: its localhost binding and shared access token do not provide individual accounts, authorization or protection against abuse. A private GitHub repository also does not make a deployed website private.

A reasonable next step is a small hosted web service plus managed authentication and persistent storage, with one explicitly designated administrator and individual accounts for team members. Agree on what conversation history is private or shared before implementing that feature. Store provider keys as server-side secrets, use HTTPS, restrict access and set rate and spending limits. Cloud-hosted local-model or speech services need their own compatible runtime, memory and disk; a model running on the robot is not automatically available to the hosted server. Plan an authenticated robot-to-server connection separately.

Render has a free web-service tier that sleeps after inactivity and loses local files on restart or deployment, so SQLite there is not durable storage. Its free Postgres has a limited lifetime. Supabase can provide authentication and a database, but check its current free-tier limits and email delivery restrictions before choosing it. Hosting will also require binding to the provider's assigned port and network interface after authentication and security are implemented. Free tiers and quotas can change; verify current terms before setup.

References: https://render.com/docs/free, https://render.com/docs/web-services, https://supabase.com/docs/guides/auth/auth-smtp
