import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.request import Request

import pytest

from endurance.ui_coach import NoRedirect, ask_coach, coach_request


def test_provider_payloads_keep_auth_in_headers_and_format_context():
    messages = [{"role": "user", "content": "如何验证入弯变化？"}]
    for provider in ("OpenAI", "Anthropic Claude", "Google Gemini", "Ollama / 本机"):
        key = "" if provider.startswith("Ollama") else "example-secret"
        request, protocol = coach_request(provider, "model", "", key, messages, "观察优先")
        assert request.get_method() == "POST"
        assert "example-secret" not in request.full_url
        assert "example-secret" not in json.dumps(json.loads(request.data))
        assert "观察优先" in request.data.decode()
        if protocol == "gemini":
            assert request.full_url.endswith("/models/model:generateContent")
    request, _ = coach_request("Azure OpenAI", "deployment", "https://example.org", "key", messages, "system")
    assert request.full_url == "https://example.org/openai/v1/chat/completions"
    assert request.get_header("Api-key") == "key"


def test_coach_requires_encrypted_remote_endpoint_and_refuses_redirect():
    with pytest.raises(ValueError, match="HTTPS"):
        coach_request("自定义 OpenAI 兼容", "model", "http://example.org/v1", "key", [], "")
    with pytest.raises(ValueError, match="接口地址"):
        coach_request("自定义 OpenAI 兼容", "model", "https://example.org/v1?key=old", "key", [], "")
    assert NoRedirect().redirect_request(Request("https://example.org"), None, 307, "", {}, "https://other.org") is None


def test_coach_completes_an_explicit_local_request():
    received = {}

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            received["path"] = self.path
            received["body"] = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            self.send_response(200)
            self.end_headers()
            self.wfile.write(json.dumps({"choices": [{"message": {"content": "先在同一个弯对照。"}}]}).encode())

        def log_message(self, *_):
            pass

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            answer = ask_coach("Ollama / 本机", "example-model", f"http://127.0.0.1:{server.server_port}/v1", "",
                               [{"role": "user", "content": "怎么试跑？"}], "仅有一次试跑")
        finally:
            server.shutdown()
            thread.join()
    assert answer == "先在同一个弯对照。"
    assert received["path"] == "/v1/chat/completions"
    assert "仅有一次试跑" in received["body"]["messages"][0]["content"]
