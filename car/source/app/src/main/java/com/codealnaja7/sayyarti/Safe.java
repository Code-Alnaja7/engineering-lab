package com.codealnaja7.sayyarti;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import org.json.JSONObject;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Keeps the AI keys, locked with a master key that never leaves this phone's Android Keystore. */
final class Safe {
    private static final String STORE = "AndroidKeyStore", NAME = "ai-keys", HOW = "AES/GCM/NoPadding";
    static final String[] WHO = {"chatgpt", "claude", "gemini"};
    private final SharedPreferences saved;

    Safe(Context c) { saved = c.getSharedPreferences("safe", Context.MODE_PRIVATE); }

    private static SecretKey master() throws Exception {
        KeyStore k = KeyStore.getInstance(STORE);
        k.load(null);
        if (!k.containsAlias(NAME)) {
            KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, STORE);
            g.init(new KeyGenParameterSpec.Builder(NAME, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
            g.generateKey();
        }
        return (SecretKey) k.getKey(NAME, null);
    }

    void put(String who, String key) throws Exception {
        Ask.keyPage(who);                                   // refuses an unknown name
        if (key.isEmpty()) { saved.edit().remove(who).commit(); return; }
        if (!Ask.goodKey(key)) throw new IllegalArgumentException("key");
        Cipher c = Cipher.getInstance(HOW);
        c.init(Cipher.ENCRYPT_MODE, master());
        byte[] text = c.doFinal(key.getBytes(StandardCharsets.UTF_8));
        saved.edit().putString(who, Base64.encodeToString(c.getIV(), Base64.NO_WRAP) + ":" + Base64.encodeToString(text, Base64.NO_WRAP)).commit();
    }

    String get(String who) {
        try {
            String[] p = saved.getString(who, "").split(":");
            if (p.length != 2) return "";
            Cipher c = Cipher.getInstance(HOW);
            c.init(Cipher.DECRYPT_MODE, master(), new GCMParameterSpec(128, Base64.decode(p[0], Base64.NO_WRAP)));
            return new String(c.doFinal(Base64.decode(p[1], Base64.NO_WRAP)), StandardCharsets.UTF_8);
        } catch (Exception e) { return ""; }                // a key that cannot be opened any more counts as no key
    }

    /** Which keys are there, with their last four letters only: this is all the screens ever see. */
    String state() {
        JSONObject o = new JSONObject();
        for (String w : WHO) { String k = get(w); if (k.length() > 4) try { o.put(w, "••••" + k.substring(k.length() - 4)); } catch (Exception e) { /* cannot happen with plain text */ } }
        return o.toString();
    }
}
