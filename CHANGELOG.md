# Changelog

All notable changes to Second Spin are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html) (`MAJOR.MINOR.PATCH`). Releases are cut automatically on `main` from Conventional Commits (or by hand with `npm run release:patch|minor|major`), and each release adds its dated section below.

## [Unreleased]

## [1.2.1] — 2027-01-01

- Add MIT license

## [1.2.0] — 2026-12-27

- Document automatic releases and the GitHub Pages demo
- Auto-release main after green CI and deploy Pages
- Infer SemVer bumps from Conventional Commits
- Add browser-only demo market for static builds

## [1.1.0] — 2026-12-27

- Add SemVer release tooling, footer version pill, GitHub Actions CI and branching/versioning docs

## [1.0.0] — 2026-12-27

### Added

- 3D showroom ring built with React Three Fiber: every active find stands on a coloured plinth with a hand-modelled memento and a collectible card painted from its photo. Flip with the arrows or keyboard, click a plinth to bring it forward, filter by category and open the detail drawer.
- Browse view with free-text search (title, description, location, seller), category chips, condition filter, price/newest sorting and footer shortcuts to pre-filtered categories.
- Sell a find flow: auth gate, validated listing form, 1–5 photo uploads with drag-and-drop and cover selection, and a sticky live 3D stall preview that updates as you type.
- My stall account area with My listings (mark sold, relist, remove with confirmation) and Purchases tabs; order-backed sales are locked for the buyer's records.
- Persistent bag with live-market reconciliation and simulated demo checkout (no payment provider, no card details, no charge).
- Express 5 + `node:sqlite` API with scrypt password hashing, digest-stored session tokens, magic-byte image validation and ownership checks.
- Nine seeded finds with hand-drawn illustrations, a demo account (`demo@secondspin.app`) and responsive, accessible sunlit-gallery styling (Fraunces + Manrope).
