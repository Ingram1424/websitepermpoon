/** AI crawlers / training scrapers, matched against the User-Agent. robots.txt asks them to stay away; proxy.ts enforces it. */
export const AI_BOTS = [
  "GPTBot", "ChatGPT-User", "OAI-SearchBot", "ClaudeBot", "Claude-Web", "Claude-User", "Claude-SearchBot", "anthropic-ai",
  "CCBot", "PerplexityBot", "Perplexity-User", "Bytespider", "Amazonbot", "cohere-ai", "cohere-training-data-crawler", "Diffbot",
  "FacebookBot", "meta-externalagent", "meta-externalfetcher", "ImagesiftBot", "omgili", "Timpibot", "YouBot", "DuckAssistBot",
  "MistralAI-User", "AI2Bot", "Ai2Bot-Dolma", "PetalBot", "Applebot-Extended", "Google-Extended", "GoogleOther", "Scrapy",
] as const;

const UA = new RegExp(AI_BOTS.map((b) => b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "i");
export const isAiBot = (userAgent: string | null | undefined) => !!userAgent && UA.test(userAgent);

/** Paths only vulnerability scanners ask for (this site has none of them). */
const SCANNER = /(^|\/)\.(env|git|svn|hg|aws|ssh|htaccess|htpasswd|ds_store)(\/|$|\.)|\/wp-(admin|login|content|includes|json)|xmlrpc\.php|phpmyadmin|adminer|\.(php|asp|aspx|jsp|cgi|sql|bak|old|swp|tar|tgz|zip|7z|rar)$|\/cgi-bin\/|\/vendor\/|\/actuator|\/server-status|\/(config|credentials|secrets)\.(json|ya?ml|ini)$|\/etc\/passwd|\.\.\//i;
export const isScannerPath = (pathname: string) => SCANNER.test(pathname);
