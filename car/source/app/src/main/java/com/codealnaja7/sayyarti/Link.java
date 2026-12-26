package com.codealnaja7.sayyarti;

import java.io.Closeable;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** The line to the reader: sends one command and gives back what the reader says up to its ">" sign. No Android classes here, so it is tested on a computer. */
final class Link implements Closeable {
    private final InputStream in;
    private final OutputStream out;
    private final Closeable line;

    Link(InputStream in, OutputStream out, Closeable line) { this.in = in; this.out = out; this.line = line; }

    synchronized String ask(String command, int ms) throws IOException {
        if (!Guard.allowed(command)) throw new IOException("blocked");
        while (in.available() > 0 && in.read() >= 0) { /* what is left of an older answer */ }
        out.write((command + "\r").getBytes(StandardCharsets.US_ASCII));
        out.flush();
        StringBuilder text = new StringBuilder();
        if (listen(text, Math.max(200, Math.min(ms, 40000)))) return text.toString();
        out.write(' ');                                     // too late: one key press stops the reader, so its late answer is not taken for the next one
        out.flush();
        listen(new StringBuilder(), 400);
        if (text.length() == 0) throw new IOException("silent");
        return text.toString();
    }

    private boolean listen(StringBuilder text, int ms) throws IOException {
        long end = System.nanoTime() + ms * 1_000_000L;
        while (System.nanoTime() < end) {
            if (in.available() <= 0) { try { Thread.sleep(3); } catch (InterruptedException e) { throw new IOException("stopped"); } continue; }
            int c = in.read();
            if (c < 0) throw new IOException("closed");
            if (c == '>') return true;
            if (c > 0 && c < 128 && text.length() < 20000) text.append((char) c);
        }
        return false;
    }

    @Override public void close() { try { line.close(); } catch (IOException e) { /* already gone */ } }
}
