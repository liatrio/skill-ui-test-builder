# Capstone Problem Statement

**Problem:** Web apps — especially POCs graduating to production — often lack UI test coverage. The flows themselves are often undocumented or tribal knowledge, making it unclear where testing should even begin. Writing Playwright tests requires understanding every user flow, which demands manual effort proportional to app complexity.

**Solution:** An agentic pipeline that bootstraps a Playwright test suite by (1) extracting user flows from existing documentation, (2) discovering additional flows by exploring the live app via browser automation and analyzing the codebase, (3) running a targeted interview to resolve gaps and capture runtime context (auth, env, edge cases). The output is a structured Flow Map that drives generation and execution of a working Playwright test suite.

**Value:** Reduces the time to establish baseline UI test coverage from days to hours — making it feasible for any team to test apps they've inherited, built rapidly, or never had time to test properly.
