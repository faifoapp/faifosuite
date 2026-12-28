---
title: Publishing packages
description: Locate the authoritative release process for KetJS and FaifoSuite.
---

KetJS framework packages are released from
[ketvietlab/ketjs](https://github.com/ketvietlab/ketjs).
Use that repository's release tooling and current publishing documentation.

This workspace publishes the FaifoSuite packages, including the design system
and Spec. Its authoritative process is
[FaifoSuite RELEASING.md](https://github.com/faifoapp/faifosuite/blob/develop/RELEASING.md).
Development happens in that repository; its `UPSTREAM.json` records where the
first import came from.

The branch flow remains `integration` → `develop` → `master`. Local checks
are scoped to changed behavior and the active deployment; promotion and release
own the broad verification gate.
