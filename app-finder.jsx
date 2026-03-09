import { useState, useRef, useEffect } from "react";

const SUGGESTIONS = [
  "我想管理我的每日待办事项，并且能同步到手机",
  "我需要一个免费的图片压缩工具",
  "我想录制屏幕并标注重点内容",
  "帮我找一个开源的密码管理器",
  "我需要一个本地运行的AI聊天工具",
];

const SYSTEM_PROMPT = `你是一个专业的软件推荐助手。用户会用自然语言描述他们的需求，你需要：

1. 理解用户的真实需求
2. 推荐 4-6 个最适合的工具/应用（优先推荐开源、免费或有免费套餐的）
3. 每个推荐必须包含：
   - name: 工具名称
   - description: 一句话描述这个工具做什么
   - why: 为什么适合用户的需求（1-2句）
   - platform: 支持平台（如 Web / Windows / Mac / Linux / iOS / Android）
   - pricing: 价格（Free / 开源 / Freemium / 付费）
   - github: GitHub 链接（如果是开源项目，必须提供真实链接，格式: https://github.com/owner/repo）
   - website: 官网链接（真实链接）
   - tags: 2-3 个标签数组

请严格以 JSON 格式返回，不要有任何额外文字：
{
  "summary": "对用户需求的理解（1句话）",
  "keywords": ["搜索关键词1", "搜索关键词2", "搜索关键词3"],
  "results": [
    {
      "name": "...",
      "description": "...",
      "why": "...",
      "platform": "...",
      "pricing": "...",
      "github": "...",
      "website": "...",
      "tags": ["...", "..."]
    }
  ]
}

只返回真实存在的软件，不要虚构。github 字段如果没有则填 null。`;

const MODELS = ["claude-haiku-4-5-20251001", "claude-sonnet-4-20250514"];

async function callAPI(model, searchQuery) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model,
      max_tokens: 1500,
      system: SYSTEM_PROMPT,
      messages: [{ role: "user", content: searchQuery }],
    }),
  });
  const data = await response.json();
  if (!response.ok) {
    const msg = data?.error?.message || `HTTP ${response.status}`;
    const err = new Error(msg);
    err.overloaded = msg.toLowerCase().includes("overload");
    throw err;
  }
  return data;
}

export default function AppFinder() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState("搜索中...");
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const textareaRef = useRef(null);
  const resultsRef = useRef(null);

  useEffect(() => {
    if (result && resultsRef.current) {
      resultsRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [result]);

  const handleSearch = async (q) => {
    const searchQuery = q || query;
    if (!searchQuery.trim()) return;

    setLoading(true);
    setError(null);
    setResult(null);
    setLoadingMsg("搜索中...");

    let lastError = null;
    let succeeded = false;

    outer: for (let mi = 0; mi < MODELS.length; mi++) {
      const model = MODELS[mi];
      if (mi > 0) setLoadingMsg("切换备用模型重试...");

      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          if (attempt > 0) {
            setLoadingMsg(`正在重试 (${attempt}/2)...`);
            await new Promise(r => setTimeout(r, 2000 * attempt));
          }

          const data = await callAPI(model, searchQuery);
          const text = data.content?.map((c) => c.text || "").join("") || "";
          const clean = text.replace(/```json\n?|```/g, "").trim();
          const parsed = JSON.parse(clean);
          setResult(parsed);
          succeeded = true;
          break outer;
        } catch (err) {
          lastError = err.message;
          if (!err.overloaded) break;
        }
      }
    }

    if (!succeeded) setError("服务繁忙，请稍后再试。");
    setLoading(false);
  };

  const pricingColor = (p) => {
    if (!p) return "#888";
    if (p.includes("Free") || p.includes("开源")) return "#22c55e";
    if (p.includes("Freemium")) return "#f59e0b";
    return "#ef4444";
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "#0a0a0f",
      color: "#e8e4dc",
      fontFamily: "'DM Sans', 'Noto Sans SC', sans-serif",
      padding: "0",
      overflowX: "hidden",
    }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600&family=DM+Mono&family=Noto+Sans+SC:wght@300;400;500&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        .glow-line {
          position: absolute; width: 600px; height: 1px;
          background: linear-gradient(90deg, transparent, rgba(139,92,246,0.6), rgba(59,130,246,0.4), transparent);
          top: 0; left: 50%; transform: translateX(-50%);
        }
        textarea:focus { outline: none; }
        .search-box {
          background: rgba(255,255,255,0.03);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 16px; transition: all 0.3s ease;
        }
        .search-box:focus-within {
          border-color: rgba(139,92,246,0.5);
          background: rgba(139,92,246,0.04);
          box-shadow: 0 0 0 1px rgba(139,92,246,0.2), 0 8px 32px rgba(139,92,246,0.08);
        }
        .btn-search {
          background: linear-gradient(135deg, #7c3aed, #4f46e5);
          border: none; color: white; cursor: pointer;
          transition: all 0.2s; font-family: inherit;
        }
        .btn-search:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 8px 24px rgba(124,58,237,0.4);
        }
        .btn-search:disabled { opacity: 0.5; cursor: not-allowed; }
        .suggestion-pill {
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 20px; padding: 6px 14px; font-size: 12px;
          color: #999; cursor: pointer; transition: all 0.2s;
          white-space: nowrap; font-family: inherit;
        }
        .suggestion-pill:hover {
          background: rgba(139,92,246,0.1);
          border-color: rgba(139,92,246,0.3); color: #c4b5fd;
        }
        .card {
          background: rgba(255,255,255,0.03);
          border: 1px solid rgba(255,255,255,0.07);
          border-radius: 16px; padding: 24px;
          transition: all 0.25s ease; position: relative; overflow: hidden;
        }
        .card::before {
          content: ''; position: absolute; top: 0; left: 0; right: 0; height: 1px;
          background: linear-gradient(90deg, transparent, rgba(139,92,246,0.3), transparent);
          opacity: 0; transition: opacity 0.25s;
        }
        .card:hover {
          border-color: rgba(139,92,246,0.25);
          background: rgba(139,92,246,0.04);
          transform: translateY(-2px);
          box-shadow: 0 16px 40px rgba(0,0,0,0.3);
        }
        .card:hover::before { opacity: 1; }
        .link-btn {
          display: inline-flex; align-items: center; gap: 5px;
          padding: 6px 12px; border-radius: 8px; font-size: 12px;
          font-family: inherit; cursor: pointer; text-decoration: none;
          transition: all 0.2s; font-weight: 500;
        }
        .link-github {
          background: rgba(255,255,255,0.05);
          border: 1px solid rgba(255,255,255,0.1); color: #ccc;
        }
        .link-github:hover { background: rgba(255,255,255,0.1); color: white; }
        .link-website {
          background: rgba(139,92,246,0.1);
          border: 1px solid rgba(139,92,246,0.25); color: #c4b5fd;
        }
        .link-website:hover { background: rgba(139,92,246,0.2); color: white; }
        .spinner {
          width: 16px; height: 16px;
          border: 2px solid rgba(255,255,255,0.2);
          border-top-color: white; border-radius: 50%;
          animation: spin 0.7s linear infinite; display: inline-block;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        .fade-in { animation: fadeIn 0.5s ease forwards; }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(16px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .keyword-tag {
          display: inline-block;
          background: rgba(59,130,246,0.1); border: 1px solid rgba(59,130,246,0.2);
          color: #93c5fd; padding: 3px 10px; border-radius: 12px;
          font-size: 12px; font-family: 'DM Mono', monospace;
        }
        .noise-overlay {
          position: fixed; inset: 0; pointer-events: none; opacity: 0.025;
          background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
          background-size: 150px; z-index: 999;
        }
      `}</style>

      <div className="noise-overlay" />
      <div style={{
        position: "fixed", inset: 0, pointerEvents: "none",
        background: "radial-gradient(ellipse 80% 50% at 50% -10%, rgba(139,92,246,0.12) 0%, transparent 60%), radial-gradient(ellipse 60% 40% at 80% 80%, rgba(59,130,246,0.06) 0%, transparent 50%)",
        zIndex: 0,
      }} />

      <div style={{ position: "relative", zIndex: 1 }}>
        {/* Header */}
        <div style={{ textAlign: "center", padding: "72px 24px 48px", position: "relative" }}>
          <div className="glow-line" />
          <div style={{
            display: "inline-flex", alignItems: "center", gap: "8px",
            background: "rgba(139,92,246,0.08)", border: "1px solid rgba(139,92,246,0.2)",
            borderRadius: "20px", padding: "6px 14px", marginBottom: "28px",
          }}>
            <span style={{ fontSize: "11px", color: "#a78bfa", letterSpacing: "0.08em", fontWeight: 500 }}>AI POWERED</span>
          </div>
          <h1 style={{ fontSize: "clamp(36px, 6vw, 64px)", fontWeight: 300, letterSpacing: "-0.02em", lineHeight: 1.1, marginBottom: "16px" }}>
            描述你的需求
            <br />
            <span style={{ background: "linear-gradient(135deg, #a78bfa 0%, #60a5fa 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", fontWeight: 600 }}>
              AI 帮你找工具
            </span>
          </h1>
          <p style={{ color: "#666", fontSize: "16px", maxWidth: "440px", margin: "0 auto", lineHeight: 1.6 }}>
            不知道搜什么关键词？用自然语言说出你的需求，让 AI 为你推荐最合适的应用。
          </p>
        </div>

        {/* Search */}
        <div style={{ maxWidth: "720px", margin: "0 auto", padding: "0 24px" }}>
          <div className="search-box" style={{ padding: "20px" }}>
            <textarea
              ref={textareaRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSearch(); }
              }}
              placeholder="例如：我需要一个能离线使用的笔记软件，支持 Markdown，最好开源免费..."
              style={{
                width: "100%", minHeight: "100px", resize: "none",
                background: "transparent", border: "none",
                color: "#e8e4dc", fontSize: "15px", lineHeight: 1.7,
                fontFamily: "inherit", fontWeight: 300,
              }}
            />
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "12px" }}>
              <span style={{ fontSize: "12px", color: "#444" }}>Enter 发送 · Shift+Enter 换行</span>
              <button
                className="btn-search"
                onClick={() => handleSearch()}
                disabled={loading || !query.trim()}
                style={{ padding: "10px 24px", borderRadius: "10px", fontSize: "14px", fontWeight: 500, display: "flex", alignItems: "center", gap: "8px" }}
              >
                {loading ? <span className="spinner" /> : "🔍"}
                {loading ? loadingMsg : "查找应用"}
              </button>
            </div>
          </div>

          <div style={{ marginTop: "16px", display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {SUGGESTIONS.map((s, i) => (
              <button key={i} className="suggestion-pill" onClick={() => { setQuery(s); handleSearch(s); }}>
                {s.length > 22 ? s.slice(0, 22) + "..." : s}
              </button>
            ))}
          </div>
        </div>

        {/* Results */}
        {(result || error) && (
          <div ref={resultsRef} style={{ maxWidth: "720px", margin: "48px auto 80px", padding: "0 24px" }}>
            {error && (
              <div style={{
                background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.2)",
                borderRadius: "12px", padding: "16px 20px", color: "#fca5a5", fontSize: "14px",
                display: "flex", alignItems: "center", justifyContent: "space-between",
              }}>
                <span>{error}</span>
                <button onClick={() => handleSearch()} style={{
                  background: "rgba(239,68,68,0.15)", border: "1px solid rgba(239,68,68,0.3)",
                  color: "#fca5a5", padding: "4px 12px", borderRadius: "6px", cursor: "pointer",
                  fontSize: "12px", fontFamily: "inherit",
                }}>重试</button>
              </div>
            )}

            {result && (
              <div className="fade-in">
                <div style={{
                  background: "rgba(139,92,246,0.06)", border: "1px solid rgba(139,92,246,0.15)",
                  borderRadius: "12px", padding: "16px 20px", marginBottom: "12px",
                }}>
                  <div style={{ fontSize: "12px", color: "#7c3aed", marginBottom: "6px", fontWeight: 500, letterSpacing: "0.06em" }}>需求理解</div>
                  <div style={{ color: "#d4c7f9", fontSize: "14px", lineHeight: 1.6 }}>{result.summary}</div>
                </div>

                {result.keywords?.length > 0 && (
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginBottom: "28px" }}>
                    <span style={{ fontSize: "12px", color: "#555", alignSelf: "center" }}>搜索关键词：</span>
                    {result.keywords.map((k, i) => <span key={i} className="keyword-tag">{k}</span>)}
                  </div>
                )}

                <div style={{ display: "grid", gap: "16px" }}>
                  {result.results?.map((app, i) => (
                    <div key={i} className="card">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "10px" }}>
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "4px" }}>
                            <h3 style={{ fontSize: "17px", fontWeight: 600, color: "#f0ece6" }}>{app.name}</h3>
                            <span style={{
                              fontSize: "11px", fontWeight: 500, padding: "2px 8px", borderRadius: "6px",
                              background: `${pricingColor(app.pricing)}18`,
                              color: pricingColor(app.pricing),
                              border: `1px solid ${pricingColor(app.pricing)}33`,
                            }}>{app.pricing || "Unknown"}</span>
                          </div>
                          <p style={{ fontSize: "13px", color: "#888", lineHeight: 1.5 }}>{app.description}</p>
                        </div>
                        <span style={{ fontSize: "11px", color: "#444", whiteSpace: "nowrap", marginLeft: "16px", marginTop: "2px" }}>{app.platform}</span>
                      </div>

                      <p style={{ fontSize: "13.5px", color: "#bbb", lineHeight: 1.7, marginBottom: "14px", borderLeft: "2px solid rgba(139,92,246,0.3)", paddingLeft: "12px" }}>
                        {app.why}
                      </p>

                      {app.tags?.length > 0 && (
                        <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "14px" }}>
                          {app.tags.map((t, j) => (
                            <span key={j} style={{
                              fontSize: "11px", padding: "2px 8px", borderRadius: "6px",
                              background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)", color: "#666",
                            }}>#{t}</span>
                          ))}
                        </div>
                      )}

                      <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                        {app.github && (
                          <a href={app.github} target="_blank" rel="noopener noreferrer" className="link-btn link-github">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor">
                              <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z"/>
                            </svg>
                            GitHub
                          </a>
                        )}
                        {app.website && (
                          <a href={app.website} target="_blank" rel="noopener noreferrer" className="link-btn link-website">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/>
                              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
                            </svg>
                            官网
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {!result && !loading && !error && (
          <div style={{ textAlign: "center", padding: "60px 24px", color: "#333" }}>
            <div style={{ fontSize: "48px", marginBottom: "16px", opacity: 0.3 }}>⌖</div>
            <p style={{ fontSize: "13px", letterSpacing: "0.08em" }}>输入你的需求开始搜索</p>
          </div>
        )}
      </div>
    </div>
  );
}
