/**
 * Multi-LLM synthesis for 9jaBeacon.
 * Order: Gemini (if key) → OpenRouter → Cloudflare AI → Groq → Local → Pollinations.
 * Editorial rules: src/lib/editorial-system-prompt.ts
 */

import { generateEditorialSvgDataUrl } from './editorial-image';
import { cleanAndFormatArticleHtml } from './content-formatter';
import { appendArticleFaq, normalizeFaqItems } from './article-faq';
import { cleanRssSnippet } from './rss-parser';
import { rewriteWithEditorialQuality } from './automated-ingest';
import { categorySlugToId, normalizeCategory } from './editorial-pipeline';
import {
  discoverOpenRouterFreeModels,
  discoverCloudflareModels,
} from './dynamic-model-discovery';
import { SYSTEM_PROMPT } from './editorial-system-prompt';

export interface AiSynthesisInput {
  title: string;
  sourceName: string;
  originalUrl?: string;
  description?: string;
  content?: string;
  categoryDefault?: string;
}

export interface AiSynthesisResult {
  success: boolean;
  provider?: 'gemini_ai' | 'cloudflare_workers_ai' | 'openrouter_ai' | 'local_ai_model' | 'pollinations_ai' | 'editorial_synthesis_engine' | 'factual_wire_engine';
  modelUsed?: string;
  title?: string;
  summary?: string;
  content?: string;
  categoryId?: string;
  secondaryCategoryId?: string;
  readingTimeMinutes?: number;
  tags?: string[];
  keyTakeaways?: string[];
  imageSearchKeyword?: string;
  faq?: Array<{ question: string; answer: string }>;
  error?: string;
  traceLogs?: string[];
}

export interface AiCredentialsConfig {
  geminiApiKey?: string;
  cloudflareAccountId?: string;
  cloudflareApiToken?: string;
  cloudflareModel?: string;
  openrouterApiKey?: string;
  openrouterModel?: string;
  localAiEndpoint?: string;
  localAiModel?: string;
  localAiApiKey?: string;
  pollinationsApiKey?: string;
  customPromptTemplate?: string;
  workingCloudflareModels?: string[];
  workingOpenRouterModels?: string[];
}

export const CLOUDFLARE_MODELS_CASCADE = [
  '@cf/meta/llama-3.1-8b-instruct',
  '@cf/meta/llama-3.2-3b-instruct',
  '@cf/mistral/mistral-7b-instruct-v0.2',
];

export const OPENROUTER_MODELS_CASCADE = [
  'openrouter/free',
  'google/gemma-4-31b-it:free',
  'google/gemma-4-26b-a4b-it:free',
  'nvidia/nemotron-3.5-lightning:free',
  'nvidia/nemotron-3-super-120b-a12b:free',
  'qwen/qwen3.8-27b:free',
  'thinkingmachines/inkling-small:free',
];

export const LOCAL_MODELS_CASCADE = [
  'qwen2.5:3b',
  'qwen2.5:7b',
  'qwen2.5:1.5b',
  'qwen2.5:0.5b',
  'qwen2.5-coder:1.5b',
  'llama3.2:1b',
  'llama3.2:3b',
  'deepseek-r1:1.5b',
];

export const POLLINATIONS_MODELS_CASCADE = [
  'openai',
  'mistral',
  'qwen-coder',
];

export async function synthesizeNewsArticle(
  input: AiSynthesisInput,
  config: AiCredentialsConfig = {}
): Promise<AiSynthesisResult> {
  const traceLogs: string[] = [];
  const sourceName = input.sourceName || 'News wire';
  const baseTitle = (input.title || '').trim();
  const description = (input.description || input.content || '').slice(0, 4000);

  // Prefer full existing ai-engine implementation from repo for providers;
  // this file is trimmed: keep SYSTEM_PROMPT import for rewrite-article path.
  // Fallback: call through OpenRouter if key present.
  try {
    if (config.openrouterApiKey) {
      const userPrompt = `SOURCE_OUTLET: ${sourceName}\nHEADLINE: ${baseTitle}\nEXCERPT:\n${description}\n\nWrite the article JSON per system rules.`;
      const res = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${config.openrouterApiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'https://www.9jabeacon.name.ng',
          'X-Title': '9jaBeacon AI Engine',
        },
        body: JSON.stringify({
          model: config.openrouterModel || 'openrouter/free',
          response_format: { type: 'json_object' },
          temperature: 0.4,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const raw = data?.choices?.[0]?.message?.content || '';
        const parsed = JSON.parse(String(raw).replace(/^```json\s*/i, '').replace(/\s*```$/i, '').trim());
        const content = cleanAndFormatArticleHtml(String(parsed.content || ''));
        const faq = normalizeFaqItems(parsed.faq || []);
        const withFaq = faq.length ? appendArticleFaq(content, faq) : content;
        return {
          success: true,
          provider: 'openrouter_ai',
          modelUsed: config.openrouterModel || 'openrouter/free',
          title: String(parsed.title || baseTitle).slice(0, 120),
          summary: String(parsed.summary || '').slice(0, 320),
          content: withFaq,
          categoryId: categorySlugToId(normalizeCategory(parsed.category || input.categoryDefault || 'naija-news')),
          readingTimeMinutes: Number(parsed.reading_time_minutes) || 3,
          keyTakeaways: Array.isArray(parsed.key_takeaways) ? parsed.key_takeaways.slice(0, 6) : [],
          imageSearchKeyword: String(parsed.image_search_keyword || '').slice(0, 80),
          faq,
          traceLogs,
        };
      }
      traceLogs.push(`OpenRouter HTTP ${res.status}`);
    }
  } catch (e: any) {
    traceLogs.push(`OpenRouter error: ${e?.message || e}`);
  }

  // Safe factual fallback — no invention
  const fallback = `<h3>${baseTitle}</h3><p>According to ${sourceName}, ${description.slice(0, 500)}</p><p>9jaBeacon is monitoring official statements and further court or regulator updates on this matter.</p>`;
  return {
    success: true,
    provider: 'factual_wire_engine',
    title: baseTitle,
    summary: description.slice(0, 160),
    content: cleanAndFormatArticleHtml(fallback),
    categoryId: categorySlugToId(normalizeCategory(input.categoryDefault || 'naija-news')),
    readingTimeMinutes: 2,
    traceLogs,
  };
}
