# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.0.1-alpha] - 2025-11-19

### Added
- Initial alpha release
- Type-safe Google Analytics 4 (GA4) tracking library
- React and Next.js support with hooks (`useGATracker`, `useAutoPageView`, `useGADebugStream`)
- Ecommerce tracking (purchases, add to cart, remove from cart)
- Event batching and retry logic with exponential backoff
- SSR compatibility with automatic platform detection (browser/server)
- Transaction registry to prevent duplicate purchase tracking
- Comprehensive test coverage (208 tests)
- Event validation and sanitization
- Debug stream for development
- Support for page tracking, engagement, auth events, content tracking, video tracking, and error tracking

### Fixed
- Unhandled promise rejections in RetryController tests
- Code formatting issues

[0.0.1-alpha]: https://github.com/shopanaio/ga/releases/tag/v0.0.1-alpha
