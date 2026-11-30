"""Optional engineering chat. Garage detents and telemetry stay in the local rule engine."""

import json
import re
from urllib.error import HTTPError, URLError
from urllib.parse import quote, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

import streamlit as st


PROVIDERS = {
    "OpenAI": ("chat", "https://api.openai.com/v1/chat/completions"),
    "Anthropic Claude": ("anthropic", "https://api.anthropic.com/v1/messages"),
    "Google Gemini": ("gemini", "https://generativelanguage.googleapis.com/v1beta"),
    "Azure OpenAI": ("azure", ""),
    "DeepSeek": ("chat", "https://api.deepseek.com/chat/completions"),
    "通义千问 Qwen": ("chat", ""),
    "OpenRouter": ("chat", "https://openrouter.ai/api/v1/chat/completions"),
    "Ollama / 本机": ("chat", "http://127.0.0.1:11434/v1/chat/completions"),
    "自定义 OpenAI 兼容": ("chat", ""),
}
SYSTEM = ("你是 iRacing 调教工程师。用简短中文解释驾驶感受和试跑方法。"
          "资料中的调教值和遥测结果由本机工具提供。可引用这些值，但不要捏造数值、档位、规则、车检结果或圈速。"
          "区分驾驶感受、已记录的观测和待验证假设。")


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def coach_request(provider, model, endpoint, token, messages, system):
    protocol, default = PROVIDERS[provider]
    endpoint = (endpoint or default).strip().rstrip("/")
    try:
        parts = urlsplit(endpoint)
        _ = parts.port
    except ValueError:
        raise ValueError("接口地址无效。") from None
    loopback = parts.hostname in {"localhost", "127.0.0.1", "::1"}
    if (not parts.hostname or parts.username or parts.password or parts.query or parts.fragment
            or (parts.scheme != "https" and not (loopback and parts.scheme == "http"))
            or not re.fullmatch(r"[A-Za-z0-9_./:@-]{1,150}", model)):
        raise ValueError("检查模型名和接口地址。远程接口使用 HTTPS。")
    if not token and not loopback:
        raise ValueError("此接口需要 API 密钥。")
    if token and (not token.isascii() or any(ord(c) < 33 or ord(c) > 126 for c in token)):
        raise ValueError("API 密钥格式无效。")
    headers = {"Content-Type": "application/json"}
    if protocol == "anthropic":
        headers.update({"x-api-key": token, "anthropic-version": "2023-06-01"})
        data = {"model": model, "system": system, "messages": messages, "max_tokens": 700}
    elif protocol == "gemini":
        endpoint += "/models/" + quote(model, safe="") + ":generateContent"
        headers["x-goog-api-key"] = token
        data = {"systemInstruction": {"parts": [{"text": system}]},
                "contents": [{"role": "model" if item["role"] == "assistant" else "user",
                              "parts": [{"text": item["content"]}]} for item in messages],
                "generationConfig": {"maxOutputTokens": 900}}
    else:
        if not endpoint.endswith("/chat/completions"):
            suffix = "/openai/v1" if protocol == "azure" and not parts.path else ""
            endpoint += suffix + "/chat/completions"
        if token and protocol == "azure":
            headers["api-key"] = token
        elif token:
            headers["Authorization"] = "Bearer " + token
        budget_field = "max_completion_tokens" if provider in {"OpenAI", "Azure OpenAI"} else "max_tokens"
        data = {"model": model, "messages": [{"role": "system", "content": system}, *messages],
                budget_field: 900, "stream": False}
    return Request(endpoint, json.dumps(data, ensure_ascii=False).encode(), headers, method="POST"), protocol


def ask_coach(provider, model, endpoint, token, messages, context=""):
    system = SYSTEM + ("\n本机摘要：\n" + context if context else "")
    request, protocol = coach_request(provider, model, endpoint, token, messages, system)
    try:
        with build_opener(NoRedirect()).open(request, timeout=25) as response:
            reply = json.loads(response.read(256 * 1024))
        if protocol == "anthropic":
            answer = "\n".join(item["text"] for item in reply["content"] if item["type"] == "text")
        elif protocol == "gemini":
            answer = "\n".join(item["text"] for item in reply["candidates"][0]["content"]["parts"]
                               if "text" in item and not item.get("thought"))
        else:
            answer = reply["choices"][0]["message"]["content"]
        if not isinstance(answer, str) or not answer.strip():
            raise ValueError("empty model output")
        return answer.strip()[:6000]
    except HTTPError as exc:
        raise ValueError(f"接口返回 HTTP {exc.code}。请检查地址、模型或账户权限。") from None
    except (URLError, OSError, KeyError, IndexError, TypeError, ValueError):
        raise ValueError("未收到可读回复。请检查网络、接口格式和模型。") from None


def render_coach(scope, context):
    with st.expander("工程师问答（可选）"):
        st.caption("点击发送会把问题、最近对话和下方摘要送到你选择的接口。遥测原文件留在本机，API 密钥用作请求凭据。")
        config = st.session_state.get("garage_coach_settings")
        configure = config or (next(iter(PROVIDERS)), "", "", "")
        with st.form("garage-coach-config", clear_on_submit=False):
            provider = st.selectbox("模型接口", list(PROVIDERS), index=list(PROVIDERS).index(configure[0]))
            model = st.text_input("模型或部署名", value=configure[1], max_chars=150)
            endpoint = st.text_input("接口地址（使用默认接口时可留空）", value=configure[2], max_chars=500)
            token = st.text_input("API 密钥", value=configure[3], type="password", max_chars=1024)
            if st.form_submit_button("测试接口并应用"):
                try:
                    with st.spinner("连接模型接口…"):
                        ask_coach(provider, model.strip(), endpoint.strip(), token.strip(),
                                  [{"role":"user", "content":"请回复 OK。"}])
                    config = (provider, model.strip(), endpoint.strip(), token.strip())
                    st.session_state["garage_coach_settings"] = config
                    st.success("接口已连通。配置只在当前会话有效。")
                except ValueError as exc:
                    st.error(str(exc))
        if config is None:
            return
        st.caption(f"当前接口 · {config[0]} / {config[1]}")
        with st.expander("查看将附带的摘要"):
            st.text(context)
        key = "garage_coach_chat:" + scope
        history = st.session_state.get(key, [])
        with st.form(key, clear_on_submit=True):
            prompt = st.text_area("给工程师的问题", max_chars=1500, placeholder="例如：松开刹车时车尾滑，怎么设计下一轮对照？")
            if st.form_submit_button("发送到模型"):
                if not prompt.strip():
                    st.info("请先填写问题。")
                else:
                    messages = [*history[-6:], {"role":"user", "content":prompt.strip()}]
                    try:
                        with st.spinner("工程师正在回复…"):
                            answer = ask_coach(*config, messages, context)
                        history = [*messages, {"role":"assistant", "content":answer}]
                        st.session_state[key] = history
                    except ValueError as exc:
                        st.error(str(exc))
        for message in history:
            with st.chat_message(message["role"]):
                st.text(message["content"])
