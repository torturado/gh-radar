# Rate Limits

gh-radar uses GitHub REST APIs through a central governor. The governor limits concurrency, spaces request starts, observes `retry-after`, and records API usage in SQLite.

Unauthenticated requests are supported for public repositories, but GitHub's anonymous limit is small. A read-only `GITHUB_TOKEN` is recommended.
