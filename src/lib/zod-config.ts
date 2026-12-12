import { z } from "zod";

// Zod v4 probes `Function("")` on first parse to decide whether to JIT-compile validators. Our CSP has no
// 'unsafe-eval', so the probe is blocked and the browser files a CSP issue (harmless, but noisy and it costs
// the Lighthouse best-practices score). Jitless mode skips the probe; parsing is unchanged.
z.config({ jitless: true });
