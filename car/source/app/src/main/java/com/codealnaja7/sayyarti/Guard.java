package com.codealnaja7.sayyarti;

import java.util.regex.Pattern;

/** The only things this app can say to a car. Every one of them reads; none of them erases, changes or moves anything. obd.js holds the same list. */
final class Guard {
    private static final Pattern READ = Pattern.compile("AT(Z|E0|L0|S0|H1|SP0|DPN|RV|AT1)|01[0-9A-F]{2}|02[0-9A-F]{2}00|03|07|0A");
    /** A reader lives on its own small network, so only private addresses are accepted. */
    private static final Pattern LOCAL = Pattern.compile("(10|192\\.168|172\\.(1[6-9]|2[0-9]|3[01]))(\\.[0-9]{1,3}){2,3}");

    private Guard() { }

    static boolean allowed(String command) { return command != null && READ.matcher(command).matches(); }

    /** The four numbers of a private address, or null. */
    static byte[] address(String host) {
        if (host == null || !LOCAL.matcher(host).matches()) return null;
        String[] p = host.split("\\."); if (p.length != 4) return null;
        byte[] b = new byte[4];
        for (int i = 0; i < 4; i++) { int n = Integer.parseInt(p[i]); if (n > 255) return null; b[i] = (byte) n; }
        return b;
    }
}
