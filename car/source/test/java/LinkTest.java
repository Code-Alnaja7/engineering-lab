package com.codealnaja7.sayyarti;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.PrintStream;
import java.net.HttpURLConnection;
import java.net.Socket;
import java.nio.charset.StandardCharsets;

/** Runs the app's own Link, Guard and Ask on a computer. Lines in: "command milliseconds". Lines out: the answer, with line ends written as \r. */
public final class LinkTest {
    public static void main(String[] a) throws Exception {
        PrintStream out = new PrintStream(System.out, true, "UTF-8");
        if (a[0].equals("guard")) {
            for (String c : new String[]{"04", "08", "0801", "10", "1101", "14FFFFFF", "2E", "2F", "3101FF00", "ATSH7E0", "ATMA", "ATPP", "ATWS", "0902", "03\r04", "03\n", "AT SP0\r04", "", "0104 ", "01041", "at z", null}) if (Guard.allowed(c)) throw new Exception("let through: " + c);
            for (String c : new String[]{"ATZ", "ATE0", "ATH1", "ATSP0", "ATRV", "0100", "010C", "03", "07", "0A", "020C00"}) if (!Guard.allowed(c)) throw new Exception("stopped: " + c);
            for (String h : new String[]{"8.8.8.8", "example.com", "172.32.0.1", "192.168.0.256", "192.168.0", "10.0.0.1.5", "127.0.0.1", "192.168.0.10 ", "::1", "", null}) if (Guard.address(h) != null) throw new Exception("address let through: " + h);
            for (String h : new String[]{"192.168.0.10", "10.0.2.2", "172.16.5.1"}) if (Guard.address(h) == null) throw new Exception("address stopped: " + h);
            for (String k : new String[]{"short", "a key with spaces in it 12345", "line\nbreak-000000000000000000", ""}) if (Ask.goodKey(k)) throw new Exception("key let through");
            try { Ask.address("gemini", "chat", "../../evil?x="); throw new Exception("model let through"); } catch (IllegalArgumentException e) { /* right */ }
            try { Ask.address("other", "chat", "m"); throw new Exception("company let through"); } catch (IllegalArgumentException e) { /* right */ }
            out.println("guard: all checks passed"); return;
        }
        if (a[0].equals("ask")) { Ask.Answer r = Ask.send(u -> (HttpURLConnection) u.openConnection(), a[1], a[2], a[3], a[4], a[5]); out.println(r.status + " " + r.body.replace("\n", " ")); return; }
        Socket s = new Socket("127.0.0.1", Integer.parseInt(a[0])); s.setTcpNoDelay(true); Link l = new Link(s.getInputStream(), s.getOutputStream(), s);
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in, StandardCharsets.UTF_8));
        for (String line; (line = in.readLine()) != null; ) { String[] p = line.split(" "); try { out.println("+" + l.ask(p[0], Integer.parseInt(p[1])).replace("\r", "\\r")); } catch (Exception e) { out.println("-" + e.getMessage()); } }
        l.close();
    }
}
