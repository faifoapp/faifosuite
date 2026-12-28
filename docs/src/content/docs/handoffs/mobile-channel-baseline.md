---
title: Mobile Channel API baseline
description: Contract boundaries for a native staff client built on the Channel API.
pagefind: false
---

# Mobile Channel API baseline

Baseline ID: `mobile-channel-wave-0-2026-08-27`.

KetJS owns the public Channel API and identity presentation primitives. It does not own the contract an
application assembles from its own deployments. The application generates that artifact, and the native
client pins and consumes it.

| Change | Owner |
| --- | --- |
| Staff identity, presentation, CSRF, OpenAPI primitives | KetJS |
| Opaque staff sessions, identity provider exchange, deployment composition | The application |
| PKCE, secure storage, Swift/Kotlin generation and adapters | The native client |

Public framework changes land first, the application then publishes a provenance-bearing contract, and the
native client pins that artifact last. Application route source must not be copied into KetJS to make
generation easier.

This baseline is an audit anchor, not the target contract: success responses need strong types before Swift
or Kotlin can be generated safely. KetJS's public staff document remains the framework reference.
