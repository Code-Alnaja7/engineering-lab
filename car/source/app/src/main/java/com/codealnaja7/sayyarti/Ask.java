package com.codealnaja7.sayyarti;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** Sends one question to OpenAI, Anthropic or Google with the user's own key. Only these three addresses exist here, and the key travels in a header, never in an address. */
final class Ask {
    interface Opener { HttpURLConnection open(URL url) throws IOException; }

    static final class Answer { final int status; final String body; Answer(int status, String body) { this.status = status; this.body = body; } }

    private static final int MOST = 3_000_000;

    private Ask() { }

    static String address(String who, String what, String model) {
        boolean list = "models".equals(what);
        if (!list && !"chat".equals(what)) throw new IllegalArgumentException("what");
        switch (who) {
            case "claude": return "https://api.anthropic.com/v1/" + (list ? "models?limit=100" : "messages");
            case "chatgpt": return "https://api.openai.com/v1/" + (list ? "models" : "responses");
            case "gemini":
                if (list) return "https://generativelanguage.googleapis.com/v1beta/models?pageSize=200";
                if (!model.matches("[A-Za-z0-9._-]{1,80}")) throw new IllegalArgumentException("model");
                return "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent";
            default: throw new IllegalArgumentException("who");
        }
    }

    /** The page where each company hands out keys. */
    static String keyPage(String who) {
        switch (who) {
            case "claude": return "https://platform.claude.com/keys/api-keys";
            case "chatgpt": return "https://platform.openai.com/api-keys";
            case "gemini": return "https://aistudio.google.com/api-keys";
            default: throw new IllegalArgumentException("who");
        }
    }

    static boolean goodKey(String key) { return key != null && key.matches("[\\x21-\\x7E]{20,400}"); }

    static Answer send(Opener opener, String who, String what, String model, String body, String key) throws IOException {
        String address = address(who, what, model);
        if (!goodKey(key)) return new Answer(401, "");
        HttpURLConnection c = opener.open(new URL(address));
        try {
            c.setInstanceFollowRedirects(false);            // a key never follows a redirect to somewhere else
            c.setUseCaches(false);
            c.setConnectTimeout(15000);
            c.setReadTimeout(180000);                       // the models think before they answer
            c.setRequestProperty("Accept", "application/json");
            if (who.equals("claude")) { c.setRequestProperty("x-api-key", key); c.setRequestProperty("anthropic-version", "2026-10-21"); }
            else if (who.equals("chatgpt")) c.setRequestProperty("Authorization", "Bearer " + key);
            else c.setRequestProperty("x-goog-api-key", key);
            if (what.equals("chat")) {
                byte[] b = body.getBytes(StandardCharsets.UTF_8);
                c.setRequestMethod("POST");
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                try (OutputStream o = c.getOutputStream()) { o.write(b); }
            }
            int status = c.getResponseCode();
            InputStream in = status < 400 ? c.getInputStream() : c.getErrorStream();
            return new Answer(status, in == null ? "" : read(in));
        } finally { c.disconnect(); }
    }

    private static String read(InputStream in) throws IOException {
        try (InputStream i = in) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[16384];
            for (int n; (n = i.read(b)) >= 0; ) { o.write(b, 0, n); if (o.size() > MOST) throw new IOException("too long"); }
            return new String(o.toByteArray(), StandardCharsets.UTF_8);
        }
    }
}
