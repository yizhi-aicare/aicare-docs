import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { defineConfig, type DefaultTheme } from "vitepress";

// 站点公开地址，带 base。挂上 docs.yizhi.chat 后与 base 一起改成 "https://docs.yizhi.chat/"。
// sitemap、canonical 与 llms.txt 里的链接都从这里拼。
const SITE_URL = "https://yizhi-aicare.github.io/aicare-docs/";
const SRC_DIR = resolve(__dirname, "..");

/** 读一篇 Markdown:拆出 frontmatter 与正文。只认本仓库在用的简单 key: value 行。 */
function readPage(relativePath: string): { fm: Record<string, string>; body: string } {
  const raw = readFileSync(join(SRC_DIR, relativePath), "utf8");
  const m = raw.match(/^---\n([\s\S]*?)\n---\n?/);
  const fm: Record<string, string> = {};
  for (const line of (m?.[1] ?? "").split("\n")) {
    const kv = line.match(/^([A-Za-z]+):\s*(.+)$/);
    if (kv) fm[kv[1]] = kv[2].trim().replace(/^["']|["']$/g, "");
  }
  return { fm, body: m ? raw.slice(m[0].length) : raw };
}

/** md 相对路径 → 站内路径(cleanUrls,不带尾斜杠):start/concepts.md → start/concepts,docs/index.md → docs,index.md → ""。 */
function pagePath(relativePath: string): string {
  return relativePath.replace(/(^|\/)index\.md$/, "").replace(/\.md$/, "");
}

// 旧站内文档地址的跳转桩页(frontmatter 带 redirectTo,见 REDIRECTS.md):不进 sitemap、不给 canonical、不进 llms.txt。
function listMarkdown(dir: string, prefix = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    if (e.name.startsWith(".") || e.name === "public") return [];
    if (e.isDirectory()) return listMarkdown(join(dir, e.name), `${prefix}${e.name}/`);
    return e.name.endsWith(".md") ? [`${prefix}${e.name}`] : [];
  });
}
const REDIRECT_PATHS = new Set(
  listMarkdown(SRC_DIR).filter(f => "redirectTo" in readPage(f).fm).map(pagePath)
);

/** 正文第一段纯文本，作为没写 description 的页面的 meta description。 */
function firstParagraph(body: string): string {
  for (const block of body.split(/\n\s*\n/)) {
    const text = block
      .replace(/<[^>]+>/g, "")
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/[*_`>]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!text || /^(#|:::|\||-{3})/.test(block.trim())) continue;
    return text.length > 120 ? `${text.slice(0, 119)}…` : text;
  }
  return "";
}

const sidebar: DefaultTheme.SidebarItem[] = [
  {
    text: "开始使用",
    items: [
      { text: "基本概念", link: "/start/concepts" },
      { text: "注册账号", link: "/start/register" },
      { text: "下载安装客户端", link: "/start/download" },
      { text: "套餐与开通", link: "/start/plan" }
    ]
  },
  {
    text: "桌面客户端",
    items: [
      { text: "客户端总览", link: "/client/overview" },
      { text: "登录客户端", link: "/client/login" },
      { text: "接入店铺和客服账号", link: "/client/shops" },
      { text: "支持的平台", link: "/client/platforms" },
      { text: "通知设置", link: "/client/notify" },
      { text: "错误报告", link: "/client/report" }
    ]
  },
  {
    text: "网页工作台",
    items: [
      { text: "工作台总览", link: "/workspace/overview" },
      { text: "管理 AI 方案", link: "/workspace/solutions" },
      { text: "管理知识库", link: "/workspace/knowledge" },
      { text: "查看账单", link: "/workspace/billing" },
      { text: "聊天记录与数据", link: "/workspace/records" }
    ]
  },
  {
    text: "AI 方案",
    items: [
      { text: "方案编辑器", link: "/solution/editor" },
      { text: "AI 设置与智能程度", link: "/solution/agents" },
      { text: "关键词回复", link: "/solution/keywords" },
      { text: "通用配置", link: "/solution/general" },
      { text: "转人工设置", link: "/solution/transfer" },
      { text: "对话测试", link: "/solution/test" },
      { text: "查询表与登记表", link: "/solution/tables" },
      { text: "情景与触发规则", link: "/solution/triggers" }
    ]
  },
  {
    text: "知识库",
    items: [
      { text: "知识库是什么", link: "/knowledge/basics" },
      { text: "录入问答和文档", link: "/knowledge/qa-and-files" },
      { text: "商品学习", link: "/knowledge/product-learn" },
      { text: "AI 如何使用知识库", link: "/knowledge/retrieval" }
    ]
  },
  {
    text: "点数与账单",
    items: [
      { text: "点数怎么计算", link: "/billing/points" },
      { text: "兑换码", link: "/billing/redeem" },
      { text: "购买套餐和加油包", link: "/billing/purchase" }
    ]
  },
  {
    text: "常见问题",
    items: [
      { text: "回答不准怎么办", link: "/faq/accuracy" },
      { text: "平台支持问题", link: "/faq/platforms" },
      { text: "效果与使用建议", link: "/faq/effect" },
      { text: "转接不能用", link: "/faq/transfer" },
      { text: "遇到故障怎么反馈", link: "/faq/report" }
    ]
  }
];

export default defineConfig({
  lang: "zh-Hans",
  title: "熠智 AI 帮助中心",
  description: "熠智 AI 电商客服的使用文档：安装、接入店铺、配置 AI 方案、知识库与账单。",
  // Project Pages serve the site at /aicare-docs/. Switch to "/" when
  // docs.yizhi.chat is attached as a custom domain, then rebuild.
  base: "/aicare-docs/",
  cleanUrls: true,
  lastUpdated: true,

  head: [
    ["meta", { name: "theme-color", content: "#5b3fd4" }]
  ],

  sitemap: {
    hostname: SITE_URL,
    transformItems: items => items.filter(item => !REDIRECT_PATHS.has(item.url.replace(/\/$/, "")))
  },

  // 每页独立的 description(没写就取正文第一段)和 canonical,避免所有页面共用站点描述。
  transformPageData(pageData) {
    const path = pagePath(pageData.relativePath);
    if (REDIRECT_PATHS.has(path)) return;
    if (!pageData.frontmatter.description) {
      const description = firstParagraph(readPage(pageData.relativePath).body.replace(/^#\s.*$/m, ""));
      if (description) pageData.description = description;
    }
    pageData.frontmatter.head ??= [];
    pageData.frontmatter.head.push(["link", { rel: "canonical", href: SITE_URL + path }]);
  },

  // 给 AI 搜索与问答引擎的入口:llms.txt(目录)与 llms-full.txt(全文)。顺序与侧边栏一致。
  buildEnd(siteConfig) {
    const intro = "熠智 AI 是一款电商客服助手，在商家电脑上运行，接管淘宝/天猫（千牛）、拼多多、京东、抖音、快手等平台的日常咨询：AI 按商家配置的方案和知识库回复顾客，复杂问题转人工。本站是它的使用文档。";
    const index = [`# 熠智 AI 帮助中心`, "", `> ${intro}`, "", `官网：https://www.yizhi.chat/`, ""];
    const full = [`# 熠智 AI 帮助中心（全文）`, "", `> ${intro}`, ""];
    for (const group of sidebar) {
      index.push(`## ${group.text}`, "");
      for (const item of group.items ?? []) {
        if (!item.link) continue;
        const rel = `${item.link.replace(/^\//, "")}.md`;
        const { fm, body } = readPage(rel);
        const url = SITE_URL + item.link.replace(/^\//, "");
        const summary = fm.description || firstParagraph(body.replace(/^#\s.*$/m, ""));
        index.push(`- [${item.text}](${url})${summary ? `: ${summary}` : ""}`);
        full.push("---", "", `来源：${url}`, "", body.trim(), "");
      }
      index.push("");
    }
    writeFileSync(join(siteConfig.outDir, "llms.txt"), index.join("\n"), "utf8");
    writeFileSync(join(siteConfig.outDir, "llms-full.txt"), full.join("\n"), "utf8");
  },

  themeConfig: {
    siteTitle: "熠智 AI 帮助中心",

    nav: [
      { text: "开始使用", link: "/start/concepts" },
      { text: "使用手册", link: "/client/overview" },
      { text: "常见问题", link: "/faq/accuracy" },
      { text: "官网", link: "https://www.yizhi.chat/" }
    ],

    sidebar,

    search: {
      provider: "local",
      options: {
        miniSearch: {
          options: {
            // CJK-aware tokenizer: MiniSearch's default splits on
            // space/punctuation, so a Chinese phrase like 转人工 becomes one
            // opaque token and queries never match. Split CJK runs into
            // unigrams + bigrams; keep latin/digit words as-is. The same
            // function is used at index-build time (node) and query time
            // (browser). VitePress serializes it with Function#toString and
            // revives it via new Function, so it must be fully
            // self-contained — no references to outer variables.
            tokenize: (text: string) => {
              const tokens: string[] = [];
              const seen = new Set<string>();
              const push = (token: string) => {
                if (token && !seen.has(token)) {
                  seen.add(token);
                  tokens.push(token);
                }
              };
              const pattern =
                /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]+|[0-9A-Za-z_$][0-9A-Za-z_$.\-]*/gu;
              for (const match of text.matchAll(pattern)) {
                const segment = match[0];
                if (/^[0-9A-Za-z_$]/.test(segment)) {
                  push(segment);
                  continue;
                }
                for (let i = 0; i < segment.length; i++) {
                  push(segment[i]);
                  if (i + 1 < segment.length) push(segment.slice(i, i + 2));
                }
              }
              return tokens;
            }
          }
        },
        translations: {
          button: {
            buttonText: "搜索文档",
            buttonAriaLabel: "搜索文档"
          },
          modal: {
            noResultsText: "没有找到相关内容",
            resetButtonTitle: "清除搜索条件",
            footer: {
              selectText: "选择",
              navigateText: "切换",
              closeText: "关闭"
            }
          }
        }
      }
    },

    outline: {
      level: [2, 3],
      label: "本页内容"
    },

    docFooter: {
      prev: "上一篇",
      next: "下一篇"
    },

    lastUpdated: {
      text: "最后更新",
      // zh-Hans medium date style renders as 2026年8月28日 (date only, no time)
      formatOptions: { dateStyle: "medium", forceLocale: true }
    },
    returnToTopLabel: "回到顶部",
    sidebarMenuLabel: "目录",
    darkModeSwitchLabel: "深色模式",

    footer: {
      message: "熠智 AI · 电商客服助手",
      copyright: "© 熠智 AI · yizhi.chat"
    }
  }
});
