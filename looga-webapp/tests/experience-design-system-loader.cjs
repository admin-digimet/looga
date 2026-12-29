// Node 24-only test resolution for extensionless imports accepted by Next.
const { registerHooks } = require('node:module');
const { existsSync } = require('node:fs');
const { fileURLToPath } = require('node:url');
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !/\.[a-z]+$/i.test(specifier)) {
      const candidate = new URL(specifier + '.ts',context.parentURL);
      if (existsSync(fileURLToPath(candidate))) return next(candidate.href,context);
    }
    return next(specifier,context);
  }
});
