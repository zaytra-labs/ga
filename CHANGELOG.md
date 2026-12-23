# Changelog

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

[0.0.1-alpha]: https://github.com/zaytra-labs/ga/releases/tag/v0.0.1-alpha
